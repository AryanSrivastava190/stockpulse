# Schema & seed design

PostgreSQL 14+ · six normalized tables · one current inventory snapshot per SKU.

```
┌────────────┐        ┌────────────┐        ┌──────────────┐
│ categories │ 1───*  │  products  │ 1───*  │ order_items  │
└────────────┘        └─────┬──────┘        └──────┬───────┘
                            │ 1                    │ *
                            │                      │
                            │ 1                    │ 1
                      ┌─────┴──────┐        ┌──────┴──────┐        ┌───────────┐
                      │ inventory  │        │   orders    │ *────1 │ customers │
                      └────────────┘        └─────────────┘        └───────────┘
```

## Tables

### `categories`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `SMALLINT` identity PK | |
| `name` | `VARCHAR(80)` unique | Display name |
| `slug` | `VARCHAR(80)` unique | Stable key |
| `description` | `TEXT` | |
| `created_at` | `TIMESTAMPTZ` | |

Eight categories: Electronics, Fashion, Home & Kitchen, Sports & Outdoors,
Beauty & Personal Care, Books & Stationery, Toys & Games, Grocery & Gourmet.

### `products`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `INTEGER` identity PK | |
| `sku` | `VARCHAR(24)` unique | |
| `name` | `VARCHAR(160)` | |
| `category_id` | `SMALLINT` FK → categories | `ON DELETE RESTRICT` |
| `unit_price` | `NUMERIC(10,2)` | `> 0` |
| `cost_price` | `NUMERIC(10,2)` | `> 0`, `<= unit_price` |
| `is_active` | `BOOLEAN` | Indexed via partial category index |
| `created_at` | `TIMESTAMPTZ` | |

### `customers`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `INTEGER` identity PK | |
| `email` | `VARCHAR(255)` | Regex format + lowercase enforced, unique lower index |
| `first_name`, `last_name` | `VARCHAR(80)` | |
| `city`, `country` | `VARCHAR(80)` | |
| `created_at` | `TIMESTAMPTZ` | Used for acquisition cohorts |
| `marketing_opt_in` | `BOOLEAN` | |

### `orders`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `INTEGER` identity PK | |
| `order_number` | `VARCHAR(24)` unique | |
| `customer_id` | `INTEGER` FK → customers | `ON DELETE RESTRICT` |
| `status` | `VARCHAR(16)` | `completed`, `shipped`, `pending`, `cancelled`, `refunded` |
| `placed_at` | `TIMESTAMPTZ` | All analytics windows key off this |
| `cancelled_at` | `TIMESTAMPTZ` | Nullable; constrained by status |
| `cancellation_reason` | `VARCHAR(60)` | Nullable; constrained by status |
| `payment_method` | `VARCHAR(24)` | `card`, `paypal`, `bank_transfer`, `wallet`, `gift_card` |
| `sales_channel` | `VARCHAR(16)` | `web`, `mobile_app`, `marketplace` |
| `subtotal` | `NUMERIC(12,2)` | `>= 0` |
| `shipping_fee` | `NUMERIC(10,2)` | `>= 0` |
| `discount_amount` | `NUMERIC(10,2)` | `>= 0` |
| `total_amount` | `NUMERIC(12,2)` | `= subtotal + shipping_fee − discount_amount` |

Order-level discount/shipping affect `total_amount`, but **revenue analytics use
merchandise line revenue**, not order totals. This avoids inflating revenue with
shipping.

Lifecycle constraints:

- `status IN ('completed','shipped','pending','cancelled','refunded')`
- Failed orders (`cancelled`, `refunded`) must have `cancelled_at` and
  `cancellation_reason`.
- Non-failed orders must have both fields `NULL`.
- `cancelled_at >= placed_at`.

### `order_items`

| Column | Type | Notes |
| --- | --- | --- |
| `id` | `INTEGER` identity PK | |
| `order_id` | `INTEGER` FK → orders | `ON DELETE CASCADE` |
| `product_id` | `INTEGER` FK → products | `ON DELETE RESTRICT` |
| `quantity` | `SMALLINT` | 1–50 |
| `unit_price` | `NUMERIC(10,2)` | Snapshot of price at purchase, `> 0` |
| `discount_amount` | `NUMERIC(10,2)` | `<= quantity * unit_price` |
| `line_total` | `NUMERIC(12,2)` **generated stored** | `round(quantity * unit_price − discount_amount, 2)` |

`line_total` is the single source of truth for merchandise revenue. One product
may appear at most once per order.

### `inventory`

| Column | Type | Notes |
| --- | --- | --- |
| `product_id` | `INTEGER` PK/FK → products | One current snapshot row per SKU |
| `stock_on_hand` | `INTEGER` | `>= 0` |
| `reorder_level` | `INTEGER` | `>= 0` |
| `warehouse_code` | `VARCHAR(12)` | |
| `last_restocked_at` | `TIMESTAMPTZ` | |
| `updated_at` | `TIMESTAMPTZ` | |

Status grading is a SQL CASE, not a stored column:

- `out_of_stock`: `stock_on_hand = 0`
- `critical`: `0 < stock_on_hand <= reorder_level * 0.5`
- `low`: `reorder_level * 0.5 < stock_on_hand <= reorder_level`
- `healthy`: above reorder level

## Index strategy

Defined in `sql/02_indexes.sql`:

| Index | Purpose |
| --- | --- |
| `ux_customers_email_lower` | Case-insensitive uniqueness + point lookups |
| `ix_orders_placed_at` | Broad date-window scans and metadata bounds |
| `ix_orders_status_placed` | Status + date analytics with covering columns |
| `ix_orders_customer_completed` | Partial index for customer history/retention |
| `ix_orders_cancellations` | Partial index for the sparse failed-order slice |
| `ix_order_items_product` | Product rollups with covering aggregates |
| `ix_products_category_active` | Category performance over active catalog |
| `ix_inventory_stock_level` | Low-stock scan |
| `ix_customers_created_at` | Acquisition/signup cohorts |

The dataset is small (5,000 orders), so PostgreSQL correctly chooses sequential
scans for some broad aggregations. The indexes are shaped for the production
access paths and demonstrated where selectivity matters (for example, the
cancellation partial index). See [performance.md](performance.md).

## Seed generation

`scripts/generate_seed.py` generates SQL with a fixed random seed. It models:

- eight categories with price bands and 16 SKUs each;
- 650 customers with signup tenures, geography and email normalization;
- purchase plans split into dormant, one-time and repeat behaviours, with order
  counts capped by the time available between signup and the data end date;
- seasonality, category mix, growth and a deliberately declining SKU set;
- order statuses, cancellation reasons and refunds consistent with the schema;
- an inventory snapshot whose levels reflect trailing unit velocity, producing a
  mix of out-of-stock, critical, low and healthy SKUs.

Output is `sql/03_seed.sql` (about 1.2 MB), loaded by `scripts/seed_database.py`.
The data window is 2024-12-01 through 2026-12-09. Exact expected counts and
aggregates are asserted by `sql/04_validation.sql`.

## Timezone and filter semantics

- Filters are inclusive ISO dates (`start`, `end`).
- SQL converts boundaries to UTC explicitly:
  `start::date::timestamp AT TIME ZONE 'UTC'`,
  `((end + 1)::date)::timestamp AT TIME ZONE 'UTC'`.
- This avoids dependence on the server session timezone (important with embedded
  PostgreSQL distributions that reject `SET TIME ZONE 'UTC'`).
- Monthly buckets use `date_trunc('month', placed_at AT TIME ZONE 'UTC')`.
- `meta.default_end` is the latest order date; `meta.default_start` is a trailing
  twelve-month window, clamped to the dataset start.
