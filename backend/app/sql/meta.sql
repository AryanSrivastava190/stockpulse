-- ============================================================================
-- Filter metadata: categories, data window, defaults and dataset totals
-- ============================================================================

WITH order_bounds AS (
    SELECT
        MIN(placed_at)::date AS min_order_date,
        MAX(placed_at)::date AS max_order_date,
        MAX(placed_at)       AS data_updated_at,
        COUNT(*)             AS total_orders
    FROM orders
)
SELECT
    (
        SELECT COALESCE(
            json_agg(
                json_build_object('id', c.id, 'name', c.name, 'slug', c.slug)
                ORDER BY c.name
            ),
            '[]'::json
        )
        FROM categories c
    )                                                                     AS categories,
    ob.min_order_date,
    ob.max_order_date,
    ob.max_order_date                                                     AS default_end,
    GREATEST(
        ob.min_order_date,
        (ob.max_order_date - INTERVAL '12 months' + INTERVAL '1 day')::date
    )                                                                     AS default_start,
    ob.data_updated_at,
    ob.total_orders,
    (SELECT COUNT(*) FROM customers)                                      AS total_customers,
    (SELECT COUNT(*) FROM products WHERE is_active)                       AS total_products,
    (
        SELECT ROUND(SUM(oi.line_total), 2)
        FROM order_items oi
        JOIN orders o ON o.id = oi.order_id
        WHERE o.status = 'completed'
    )                                                                     AS lifetime_revenue,
    now()                                                                 AS server_time
FROM order_bounds ob;
