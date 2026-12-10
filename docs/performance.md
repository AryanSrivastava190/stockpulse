# Performance notes

Measured locally on the seeded dataset. These are engineering measurements, not
benchmark claims against production hardware.

## Environment

| Item | Value |
| --- | --- |
| OS | Windows (win32) |
| PostgreSQL | 16, embedded `pgserver`, localhost |
| Python | 3.11.9, psycopg 3, FastAPI/Uvicorn |
| Dataset | 5,000 orders, 12,063 items, 650 customers, 128 products |
| Filter window | 2025-12-10 → 2026-12-09 (default trailing year) |
| API | `127.0.0.1:8000`, local machine |
| Measured | 2026-12-11 |
| Measurement | 2 warmups + median of 11 SQL runs / 9 HTTP requests |

SQL timings are direct database execution plus row fetch on one warm connection.
HTTP timings use Python `urllib` **without keep-alive**, so each request includes
TCP connection setup; this is a conservative end-to-end figure. A browser reuses
connections and typically sees lower latency after the first request. No
concurrency or load test was performed.

## SQL medians

| Query | Median (ms) |
| --- | ---: |
| `kpis.sql` | 23.80 |
| `revenue_trend.sql` | 14.01 |
| `top_products.sql` | 13.89 |
| `category_performance.sql` | 11.04 |
| `low_stock_alerts.sql` | 2.70 |
| `low_stock_summary.sql` | 0.50 |
| `customer_lifetime_value.sql` | 16.17 |
| `repeat_customers_summary.sql` | 7.35 |
| `repeat_customers_monthly.sql` | 21.34 |
| `cancellation_summary.sql` | 4.50 |
| `cancellation_by_status.sql` | 1.49 |
| `cancellation_reasons.sql` | 2.49 |
| `cancellation_monthly.sql` | 1.40 |
| `declining_products.sql` | 3.21 |
| `meta.sql` | 3.84 |

Every database-heavy query stays under ~25 ms on this dataset. The KPI query is
the most expensive because it scans completed line items for both the current and
the full previous year, then joins customers and products; the monthly repeat
query and the trend/CLV queries are next.

## HTTP medians

| Endpoint | Median (ms) |
| --- | ---: |
| `/api/health` | 14.68 |
| `/api/meta` | 30.31 |
| `/api/analytics/kpis` | 60.18 |
| `/api/analytics/revenue-trend` | 70.75 |
| `/api/analytics/top-products` | 45.30 |
| `/api/analytics/low-stock` | 28.13 |
| `/api/analytics/customers/top` | 54.24 |
| `/api/analytics/customers/repeat` | 70.99 |
| `/api/analytics/cancellations` | 38.86 |

The dashboard loads its independent sections in parallel. On this machine all
eleven requests complete quickly enough that the skeleton is only briefly
visible; HTTP overhead — connection setup, FastAPI/Pydantic validation, JSON
serialization — is a meaningful share of each endpoint's time at this data size.

## Query plans observed

**KPI query (19–24 ms).** The plan scans the placed-at index across the current
and previous year, applies `status = 'completed'` to revenue lines, looks up item
lines by the unique per-order product index, and seq-scans the 128-row products
table while building a small hash. The planner correctly avoids the narrow
cancellation index for the broad all-order count. Shared buffer hits dominate;
there is no disk I/O after warmup.

**Windowed queries (`revenue_trend`, `declining_products`,
`repeat_customers_monthly`).** These use date-bounded index scans plus
`generate_series` month grids and `FILTER` aggregation. Sorting and hashing are
small (hundreds to a few thousand rows), keeping allocations modest.

**Cancellation queries (1–5 ms).** The failure slice is sparse, so the planner
uses the partial `ix_orders_cancellations` index for failed orders while the
order-status denominator uses the placed-at index. Status mix is a tiny grouped
aggregate over the window. In the `EXPLAIN ANALYZE` for `cancellation_summary`,
the failure branch reads roughly 212 failed orders and 489 failed lines for this
window, versus ~5,000 orders overall.

**Inventory (0.5–3 ms).** Inventory has only 128 rows. The summary and alert
queries scan it directly, join recent sales, and grade status in SQL. Indexes
matter more at catalog scale than at this size.

## Why some broad scans are intentional

The dataset is deliberately small. PostgreSQL may choose sequential scans for
128-product or 650-customer tables because they are cheaper than index access.
The schema still defines production-shaped indexes:

- `ix_orders_placed_at` — metadata bounds and broad windows;
- `ix_orders_status_placed` — completed-order scans with covering columns;
- `ix_orders_customer_completed` — partial index for repeat/CLV history;
- `ix_orders_cancellations` — sparse failed-order slice;
- `ix_order_items_product` — product aggregation with covering values;
- `ix_products_category_active` — active catalog by category;
- `ix_inventory_stock_level` — alerts;
- `ix_customers_created_at` — acquisition cohorts.

Index definitions and rationale: `sql/02_indexes.sql` and
[schema.md](schema.md).

## Scaling guidance

If the store grows from thousands to millions of orders:

1. **Pre-aggregate** daily order/line metrics into a rollup table or materialized
   view; the dashboard's month-level queries do not need raw order scans.
2. **Partition `orders` by month** on `placed_at` and keep local date indexes;
   then window scans prune partitions instead of reading the full history range.
3. **Add covering indexes** tailored to measured plans, e.g. date-leading
   indexes including status and customer for KPI scans; verify with
   `EXPLAIN (ANALYZE, BUFFERS)` rather than guessing.
4. **Cache metadata** (`meta.sql`) at process/CDN level with explicit
   invalidation after loads; it changes only when data changes.
5. **Budget and monitor** with `pg_stat_statements`, log slow statements, and
   keep the current 20-second per-statement timeout as a hard backstop.
6. **Load test concurrency** with a pool sized to the database plan; the current
   pool allows up to 5 connections with a 10-second acquisition timeout.

## Reproduce

Start the API and database, then run each SQL file with the shared parameters
using psycopg. For example:

```python
import time
from pathlib import Path
import psycopg

sql = Path("backend/app/sql/kpis.sql").read_text(encoding="utf-8")
params = {"start": "2025-12-10", "end": "2026-12-09", "category_id": None}
with psycopg.connect("postgresql://postgres:@127.0.0.1:63898/stockpulse") as conn:
    conn.execute(sql, params).fetchall()          # warmup
    t0 = time.perf_counter()
    conn.execute(sql, params).fetchall()
    print(f"{(time.perf_counter() - t0) * 1000:.2f} ms")
```

For HTTP:

```powershell
Measure-Command {
  Invoke-RestMethod "http://127.0.0.1:8000/api/analytics/kpis?start=2025-12-10&end=2026-12-09"
} | Select-Object TotalMilliseconds
```

For plans:

```sql
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
-- paste the query, replacing named parameters with literal dates
```

Absolute timings will vary by hardware, PostgreSQL version, cache state and
concurrent activity. Relative cost and plan shape are the useful signals.
