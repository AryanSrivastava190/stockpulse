-- ============================================================================
-- StockPulse - data quality & reconciliation validation suite
-- ============================================================================
-- Run after 01_schema.sql, 02_indexes.sql and 03_seed.sql:
--   psql "$DATABASE_URL" -f sql/04_validation.sql
--
-- Every row reports an independently observed value, the expected value for
-- the deterministic seed, and a PASS/FAIL verdict. Any FAIL indicates corrupt
-- or stale data. COUNT checks are exact because the seed is reproducible.
-- ============================================================================

SET statement_timeout = '30s';

WITH metrics AS (
    SELECT
        (SELECT count(*) FROM categories)                                   AS categories,
        (SELECT count(*) FROM products)                                     AS products,
        (SELECT count(*) FROM customers)                                    AS customers,
        (SELECT count(*) FROM orders)                                       AS orders,
        (SELECT count(*) FROM order_items)                                  AS order_items,
        (SELECT count(*) FROM inventory)                                    AS inventory_rows,
        (SELECT count(*) FROM orders WHERE status = 'completed')            AS completed_orders,
        (SELECT count(*) FROM orders WHERE status IN ('cancelled', 'refunded'))
                                                                            AS failed_orders,
        (SELECT count(*) FROM customers
            WHERE email <> lower(email))                                    AS mixed_case_emails,
        (SELECT count(*) - count(DISTINCT lower(email)) FROM customers)     AS duplicate_emails,
        (SELECT count(*) FROM orders o
            WHERE NOT EXISTS (SELECT 1 FROM order_items oi WHERE oi.order_id = o.id))
                                                                            AS orders_without_items,
        (SELECT count(*) FROM order_items oi
            WHERE NOT EXISTS (SELECT 1 FROM orders o WHERE o.id = oi.order_id))
                                                                            AS orphan_items,
        (SELECT count(*) FROM orders
            WHERE total_amount <> subtotal + shipping_fee - discount_amount)
                                                                            AS bad_order_math,
        (SELECT count(*) FROM orders
            WHERE status IN ('cancelled', 'refunded')
              AND (cancelled_at IS NULL OR cancellation_reason IS NULL))
                                                                            AS bad_cancelled_fields,
        (SELECT count(*) FROM orders
            WHERE status NOT IN ('cancelled', 'refunded')
              AND (cancelled_at IS NOT NULL OR cancellation_reason IS NOT NULL))
                                                                            AS stale_cancel_fields,
        (SELECT count(*) FROM order_items
            WHERE line_total <> round(quantity * unit_price - discount_amount, 2))
                                                                            AS bad_line_totals,
        (SELECT count(*) FROM inventory WHERE stock_on_hand < 0)            AS negative_stock,
        (SELECT count(*) FROM inventory i
            JOIN products p ON p.id = i.product_id
            WHERE p.is_active AND i.stock_on_hand <= i.reorder_level)       AS low_stock_alerts,
        (SELECT count(*) FROM products p
            WHERE p.cost_price > p.unit_price)                              AS bad_margins,
        (SELECT count(*) FROM (
            SELECT c.id
            FROM customers c
            JOIN orders o ON o.customer_id = c.id AND o.status = 'completed'
            GROUP BY c.id
            HAVING count(*) >= 2
        ) repeat_buyers)                                                    AS repeat_customers,
        (SELECT count(*) FROM (
            SELECT c.id
            FROM customers c
            LEFT JOIN orders o ON o.customer_id = c.id AND o.status = 'completed'
            GROUP BY c.id
            HAVING count(o.id) > 0
        ) active)                                                           AS customers_with_orders,
        (SELECT round(sum(oi.line_total), 2)
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.id
            WHERE o.status = 'completed')                                   AS completed_revenue,
        (SELECT sum(oi.quantity)
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.id
            WHERE o.status = 'completed')                                   AS completed_units,
        (SELECT round(sum(o.total_amount), 2) FROM orders o WHERE o.status = 'completed')
                                                                            AS completed_order_totals,
        (SELECT round(sum(oi.line_total) / count(DISTINCT o.id), 2)
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.id
            WHERE o.status = 'completed')                                   AS completed_aov,
        (SELECT count(*) FROM (
            SELECT o.id
            FROM orders o
            JOIN order_items oi ON oi.order_id = o.id
            GROUP BY o.id
            HAVING count(DISTINCT oi.product_id) <> count(*)
        ) duplicate_products)                                               AS duplicate_line_products,
        (SELECT min(placed_at AT TIME ZONE 'UTC')::date FROM orders)        AS min_order_date,
        (SELECT max(placed_at AT TIME ZONE 'UTC')::date FROM orders)        AS max_order_date,
        (SELECT count(DISTINCT status) FROM orders)                         AS distinct_statuses
)
SELECT check_name, observed, expected, verdict
FROM (
    SELECT 1 AS ordinal, 'row count - categories' AS check_name,
           categories::text AS observed, '8' AS expected,
           CASE WHEN categories = 8 THEN 'PASS' ELSE 'FAIL' END AS verdict FROM metrics
    UNION ALL
    SELECT 2, 'row count - products', products::text, '128',
           CASE WHEN products = 128 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 3, 'row count - customers', customers::text, '650',
           CASE WHEN customers = 650 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 4, 'row count - orders', orders::text, '5000',
           CASE WHEN orders = 5000 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 5, 'row count - order items', order_items::text, '12063',
           CASE WHEN order_items = 12063 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 6, 'row count - inventory', inventory_rows::text, '128',
           CASE WHEN inventory_rows = 128 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 7, 'orders by status - completed', completed_orders::text, '4566',
           CASE WHEN completed_orders = 4566 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 8, 'orders by status - cancelled + refunded', failed_orders::text, '332',
           CASE WHEN failed_orders = 332 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 9, 'orders by status - all five represented', distinct_statuses::text, '5',
           CASE WHEN distinct_statuses = 5 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 10, 'email format - duplicate lowercase addresses', duplicate_emails::text, '0',
           CASE WHEN duplicate_emails = 0 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 11, 'email format - mixed-case addresses', mixed_case_emails::text, '0',
           CASE WHEN mixed_case_emails = 0 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 12, 'referential integrity - orders without items', orders_without_items::text, '0',
           CASE WHEN orders_without_items = 0 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 13, 'referential integrity - orphan order items', orphan_items::text, '0',
           CASE WHEN orphan_items = 0 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 14, 'integrity - duplicate products on an order', duplicate_line_products::text, '0',
           CASE WHEN duplicate_line_products = 0 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 15, 'math - total = subtotal + shipping - discount violations', bad_order_math::text, '0',
           CASE WHEN bad_order_math = 0 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 16, 'math - line_total recomputation violations', bad_line_totals::text, '0',
           CASE WHEN bad_line_totals = 0 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 17, 'cancellations - failed orders missing audit fields', bad_cancelled_fields::text, '0',
           CASE WHEN bad_cancelled_fields = 0 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 18, 'cancellations - non-failed orders with stale fields', stale_cancel_fields::text, '0',
           CASE WHEN stale_cancel_fields = 0 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 19, 'catalog - cost above selling price', bad_margins::text, '0',
           CASE WHEN bad_margins = 0 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 20, 'inventory - negative stock', negative_stock::text, '0',
           CASE WHEN negative_stock = 0 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 21, 'inventory - alert rows at/below reorder level', low_stock_alerts::text, '28',
           CASE WHEN low_stock_alerts = 28 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 22, 'customers - with at least one completed order', customers_with_orders::text, '552',
           CASE WHEN customers_with_orders = 552 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 23, 'customers - repeat buyers (2+ completed orders)', repeat_customers::text, '358',
           CASE WHEN repeat_customers = 358 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 24, 'revenue - completed merchandise revenue', completed_revenue::text, '1196634.61',
           CASE WHEN completed_revenue = 1196634.61 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 25, 'revenue - completed units', completed_units::text, '17194',
           CASE WHEN completed_units = 17194 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 26, 'revenue - completed order totals (incl. shipping/discount)', completed_order_totals::text, '1202309.87',
           CASE WHEN completed_order_totals = 1202309.87 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 27, 'revenue - average order value', completed_aov::text, '262.08',
           CASE WHEN completed_aov = 262.08 THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 28, 'dates - minimum UTC order date', min_order_date::text, '2024-12-01',
           CASE WHEN min_order_date = DATE '2024-12-01' THEN 'PASS' ELSE 'FAIL' END FROM metrics
    UNION ALL
    SELECT 29, 'dates - maximum UTC order date', max_order_date::text, '2026-12-09',
           CASE WHEN max_order_date = DATE '2026-12-09' THEN 'PASS' ELSE 'FAIL' END FROM metrics
) checks
ORDER BY (verdict = 'FAIL') DESC, ordinal;

-- Expectation: every row returns PASS. Any FAIL means the seed was altered
-- or the validation was run against stale data.
