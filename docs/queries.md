# Analytics query design

Fifteen canonical SQL files power nine analytics endpoints plus the metadata
endpoint. No metric is computed in JavaScript or Python. This document explains the definitions, the main SQL
patterns, and the edge cases each query handles.

All queries live in `backend/app/sql/` and receive exactly three shared
parameters (`start`, `end`, `category_id`), plus `limit` where relevant.
Boundaries are inclusive dates converted explicitly to UTC timestamps:

```sql
o.placed_at >= (%(start)s::date::timestamp AT TIME ZONE 'UTC')
o.placed_at <  (((%(end)s::date + 1)::timestamp) AT TIME ZONE 'UTC')
```

## Endpoint → SQL map

| Endpoint | SQL files |
| --- | --- |
| `GET /api/meta` | `meta.sql` |
| `GET /api/analytics/kpis` | `kpis.sql` |
| `GET /api/analytics/revenue-trend` | `revenue_trend.sql` |
| `GET /api/analytics/top-products` | `top_products.sql` |
| `GET /api/analytics/category-performance` | `category_performance.sql` |
| `GET /api/analytics/low-stock` | `low_stock_alerts.sql`, `low_stock_summary.sql` |
| `GET /api/analytics/customers/top` | `customer_lifetime_value.sql` |
| `GET /api/analytics/customers/repeat` | `repeat_customers_summary.sql`, `repeat_customers_monthly.sql` |
| `GET /api/analytics/cancellations` | `cancellation_summary.sql`, `cancellation_by_status.sql`, `cancellation_reasons.sql`, `cancellation_monthly.sql` |
| `GET /api/analytics/declining-products` | `declining_products.sql` |

## Metric definitions

| Metric | Definition | Denominator |
| --- | --- | --- |
| Revenue | `SUM(order_items.line_total)` of completed orders | n/a |
| Orders | all orders placed in the window | n/a |
| Completed orders | distinct orders with `status = 'completed'` | n/a |
| AOV | revenue ÷ completed orders | completed orders |
| Units sold | `SUM(quantity)` on completed lines | n/a |
| Active customers | distinct customers with ≥1 completed order | n/a |
| Repeat rate | customers with ≥2 completed orders ÷ active customers | active customers |
| Repeat revenue share | revenue from repeat customers ÷ total revenue | revenue |
| Cancellation rate | cancelled orders ÷ all orders | all statuses |
| Failure rate | (cancelled + refunded) ÷ all orders | all statuses |
| Revenue share | category/product revenue ÷ visible total | filtered revenue |
| New customer month | month equals first-ever completed purchase month | n/a |
| Days of cover | stock on hand ÷ trailing 30-day daily velocity | 30-day units |
| Declining SKU | current 30-day units < previous 30-day units, previous ≥ 5 | n/a |

An important distinction: **shipping fees and order-level discounts are excluded
from revenue.** Analytics use merchandise `line_total` (quantity × unit price −
line discount). Order `total_amount` is only used to quantify failed order value.

## The 15 queries

### 1. `kpis.sql` — headline cards with prior period

The query builds one `bounds` CTE that computes the current start/end and the
contiguous prior window of the same length. Two scopes are scanned once each:

- `revenue_scope`: completed order lines from previous start through current end,
  with a boolean `is_current`. It feeds revenue, units, completed orders and
  active customers.
- `order_scope`: all orders in the same span, constrained by category via
  `EXISTS`. It feeds total orders and cancellation/refund counts.

`FILTER` aggregates are split by `is_current`, and a final `CROSS JOIN` derives
percent changes. Division is always guarded with `NULLIF(..., 0)`. Category
filtering uses a line join for revenue and `EXISTS` for order counts, so an order
with multiple categories is neither duplicated nor dropped.

### 2. `revenue_trend.sql` — monthly trend, LAG and running totals

A `generate_series` month grid starts **one month before** the selected start.
SQL scans that extra month for a real `LAG(revenue)` baseline, but
`visible_months` removes it from the response. Missing months are preserved by a
`LEFT JOIN` and rendered as zero.

- `LAG(...) OVER (ORDER BY month_start)` → `growth_pct`
- `SUM(revenue) OVER (... ROWS UNBOUNDED PRECEDING)` → `cumulative_revenue`
- `COUNT(DISTINCT o.id)` and `active_customers` provide KPI sparkline series.
- `avg_order_value` is computed per month inside SQL.
- `is_partial` is true when the selected end date is before the last day of its
  month; the UI labels the point "MTD" / "Partial month".

The trend scans from the month before `start`, so trend revenue may include one
hidden month; displayed months start at `start_month`. Buckets are calendar
months: when `start` is mid-month, the first visible bucket includes the days
between the start of that month and `start`. Summing visible buckets equals KPI
revenue when the selected range starts on the first of a month.

### 3. `top_products.sql` — ranked assortment

Completed lines are grouped by product and category, then two `RANK()` windows
rank products by units and revenue. `SUM(revenue) OVER ()` derives revenue share
without a second aggregation. `HAVING SUM(quantity) > 0` removes empty groups.
The `limit` parameter is applied after ranking.

### 4. `category_performance.sql` — share and category AOV

One grouped CTE rolls up units, revenue, distinct orders and distinct products
sold. `RANK()` and `SUM(...) OVER ()` compute rank and share; AOV divides revenue
by the number of orders containing that category. When a category filter is
active, share is relative to the filtered total and the list contains the one
selected category.

### 5. `low_stock_alerts.sql` — inventory risk

Trailing 30-day velocity is joined to the inventory snapshot. Status is a `CASE`:

- `out_of_stock`: 0 units
- `critical`: ≤ 50% of reorder level
- `low`: ≤ reorder level
- `healthy`: above reorder level

Days of cover divides stock by daily velocity and is `NULL` for zero velocity.
`GREATEST(reorder_level * 2 - stock_on_hand, 0)` suggests a refill quantity.
Results are filtered to at-or-below-reorder rows and ordered by severity, cover
and stock. `low_stock_summary.sql` repeats the same definitions so badges always
reconcile with the table.

### 6. `customer_lifetime_value.sql` — value leaderboard

Two CTEs are joined:

- `period_revenue`: per-customer orders/value inside the selected window;
- `lifetime`: per-customer orders/value through the selected **end date**.

Segment rules are evaluated in order:

| Segment | Rule |
| --- | --- |
| VIP | lifetime orders ≥ 10 **and** lifetime value ≥ $5,000 |
| Loyal | lifetime orders ≥ 4 **or** lifetime value ≥ $2,500 |
| Repeat | lifetime orders ≥ 2 |
| One-time | otherwise |

A category filter applies to both period and lifetime value, so segments reflect
the selected category rather than all-time cross-category spend. `RANK()` orders
by period value.

### 7. `repeat_customers_summary.sql` — retention

Completed lines are grouped per customer inside the window. A repeat customer is
one with `COUNT(DISTINCT order_id) > 1`; one-timers have exactly one. The summary
returns active/repeat/one-time counts, repeat rate, total/repeat revenue, repeat
revenue share and average orders per customer. All percentages use `NULLIF`.

### 8. `repeat_customers_monthly.sql` — acquisition vs retention

`first_purchase` finds each customer's first completed purchase up to the window
end (respecting the category filter). A line is `new` if its month equals that
first-purchase month, otherwise `returning`. The month grid is generated from the
selected start month, so months without activity render zeros. `FILTER` pivots
revenue and distinct orders into new vs returning columns.

Caveat: "new" means new within the category view when a category filter is
active, not necessarily first-ever store-wide purchase.

### 9–12. Cancellation suite

`cancellation_summary.sql`:

- `order_scope` covers current + previous period; category filtering uses
  `EXISTS` so order counts are not multiplied by line joins.
- Current and previous `FILTER` aggregates compute counts and rates.
- `lost_revenue` separately sums failed order **line revenue**, filtered by line
  category, to avoid mixing order totals with merchandise revenue.
- Returns counts, cancellation/failure rates, percentage-point change, failed
  order value and lost item revenue.

`cancellation_by_status.sql` exposes the denominator: every status with count,
share (`SUM(COUNT(*)) OVER ()`) and order value.

`cancellation_reasons.sql` joins failed order headers to category-filtered line
revenue per failed order, then groups by reason. This keeps reason counts based
on order headers while lost revenue respects the category filter. Top 8 reasons
are returned.

`cancellation_monthly.sql` generates a month grid, reuses the order-level
category predicate, and computes monthly cancellation and failure rates.

### 13. `declining_products.sql` — trailing vs prior 30 days

Anchored to the selected **end date**:

- previous window: `end - 59` through `end - 29`
- current window: `end - 29` through `end + 1` (exclusive)

`FILTER (WHERE placed_at >= current_start_ts)` splits units and revenue in one
scan. Products need at least 5 previous units to suppress small-sample noise, and
must have `current_units < previous_units`. `CASE` grades risk:

| Level | Change |
| --- | --- |
| severe | ≤ −75% |
| high | ≤ −40% |
| watch | above −40% |

The start date does not change this 60-day comparison; the filters still send it
for API consistency.

### 14. `meta.sql`

One round trip returns categories as ordered JSON, min/max order dates, a
trailing 12-month default start clamped by data availability, latest order date,
dataset totals, lifetime completed revenue and server time. The frontend uses it
to initialize dates, category options and data freshness labels.

## Validation and reconciliation

`sql/04_validation.sql` runs 29 `SELECT` assertions; every row returns `PASS`.
Coverage:

- row counts, status domains and order/status consistency;
- email, SKU and category integrity, duplicate line prevention;
- order total arithmetic, line total arithmetic and margin checks;
- non-negative inventory, alert counts and customer distribution;
- revenue, unit and AOV tie-outs;
- data-window boundaries.

Key full-range reconciliation values used by tests and docs:

| Check | Expected |
| --- | ---: |
| Completed line revenue | $1,196,634.61 |
| Completed order totals | $1,202,309.87 |
| Completed units | 17,194 |
| Completed orders | 4,566 |
| AOV | $262.08 |
| Orders | 5,000 |
| Customers with completed orders | 552 |
| Repeat customers | 358 |
| Low-stock alerts | 28 |

## Failure modes handled in SQL

- **No rows / empty periods:** `COALESCE`, `LEFT JOIN` against generated grids,
  and `NULLIF` for percentages; the UI renders `—` rather than `NaN`.
- **Category filters:** line-level metrics join to `products`; order-level
  metrics use `EXISTS`; customer/category lifetime metrics filter both paths.
- **Partial months:** `is_partial` prevents month-to-date dips being read as a
  crash.
- **Order lifecycle:** schema constraints guarantee failed orders have a reason
  and timestamp, so reason/audit queries do not need runtime repair.
- **Timezone:** explicit UTC conversion everywhere; no reliance on session
  timezone.
- **Empty denominators:** every percentage and average divides via `NULLIF`.
