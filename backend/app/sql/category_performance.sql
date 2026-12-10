-- ============================================================================
-- Category-wise revenue with share of total and category AOV
-- ============================================================================
-- Filters : start date, end date
-- Uses    : GROUP BY + HAVING, window SUM for percent-of-total, RANK, CTEs.
-- ============================================================================

WITH category_rollup AS (
    SELECT
        c.id,
        c.name,
        c.slug,
        SUM(oi.quantity)                    AS units_sold,
        SUM(oi.line_total)                  AS revenue,
        COUNT(DISTINCT o.id)                AS order_count,
        COUNT(DISTINCT p.id)                AS products_sold
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p     ON p.id = oi.product_id
    JOIN categories c   ON c.id = p.category_id
    WHERE o.status = 'completed'
      AND o.placed_at >= (%(start)s::date::timestamp AT TIME ZONE 'UTC')
      AND o.placed_at <  (((%(end)s::date + 1)::timestamp) AT TIME ZONE 'UTC')
      AND (%(category_id)s::int IS NULL OR p.category_id = %(category_id)s::int)
    GROUP BY c.id, c.name, c.slug
    HAVING SUM(oi.line_total) > 0
)
SELECT
    RANK() OVER (ORDER BY revenue DESC)                              AS revenue_rank,
    id                                                               AS category_id,
    name                                                             AS category,
    slug,
    ROUND(revenue, 2)                                                AS revenue,
    ROUND(100.0 * revenue / SUM(revenue) OVER (), 2)                 AS revenue_share_pct,
    units_sold,
    order_count,
    products_sold,
    ROUND(revenue / NULLIF(order_count, 0), 2)                       AS category_aov,
    ROUND(revenue / NULLIF(units_sold, 0), 2)                        AS avg_unit_revenue
FROM category_rollup
ORDER BY revenue DESC;
