-- ============================================================================
-- Top-selling products (ranked by units, with a revenue rank for context)
-- ============================================================================
-- Filters : start date, end date, optional category, limit
-- Uses    : JOINs across orders/items/products/categories, GROUP BY, HAVING,
--           RANK() window functions and a final LIMIT.
-- ============================================================================

WITH product_sales AS (
    SELECT
        p.id,
        p.sku,
        p.name,
        c.name                                 AS category,
        SUM(oi.quantity)                       AS units_sold,
        SUM(oi.line_total)                     AS revenue,
        COUNT(DISTINCT o.id)                   AS order_count,
        ROUND(SUM(oi.line_total) / NULLIF(SUM(oi.quantity), 0), 2) AS avg_unit_revenue
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p     ON p.id = oi.product_id
    JOIN categories c   ON c.id = p.category_id
    WHERE o.status = 'completed'
      AND o.placed_at >= (%(start)s::date::timestamp AT TIME ZONE 'UTC')
      AND o.placed_at <  (((%(end)s::date + 1)::timestamp) AT TIME ZONE 'UTC')
      AND (%(category_id)s::int IS NULL OR p.category_id = %(category_id)s::int)
    GROUP BY p.id, p.sku, p.name, c.name
    HAVING SUM(oi.quantity) > 0
),
ranked AS (
    SELECT
        ps.*,
        RANK() OVER (ORDER BY units_sold DESC, revenue DESC)   AS sales_rank,
        RANK() OVER (ORDER BY revenue DESC, units_sold DESC)   AS revenue_rank,
        ROUND(100.0 * revenue / SUM(revenue) OVER (), 2)       AS revenue_share_pct
    FROM product_sales ps
)
SELECT
    sales_rank,
    revenue_rank,
    id AS product_id,
    sku,
    name,
    category,
    units_sold,
    ROUND(revenue, 2) AS revenue,
    order_count,
    avg_unit_revenue,
    revenue_share_pct
FROM ranked
ORDER BY sales_rank, revenue DESC
LIMIT %(limit)s;
