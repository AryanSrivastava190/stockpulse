-- ============================================================================
-- Inventory alerts: products at or below their reorder level
-- ============================================================================
-- Filters : end date (velocity window is the trailing 30 days), category,
--           alert limit
-- Uses    : LEFT JOIN, CTEs, CASE status grading, FILTER-free aggregates,
--           NULLIF days-of-cover math, GREATEST reorder suggestion.
-- ============================================================================

WITH recent_sales AS (
    SELECT
        oi.product_id,
        SUM(oi.quantity) AS units_30d
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    WHERE o.status = 'completed'
      AND o.placed_at >= (((%(end)s::date - 29)::timestamp) AT TIME ZONE 'UTC')
      AND o.placed_at <  (((%(end)s::date + 1)::timestamp) AT TIME ZONE 'UTC')
    GROUP BY oi.product_id
),
stock AS (
    SELECT
        p.id,
        p.sku,
        p.name,
        p.category_id,
        c.name                              AS category,
        i.stock_on_hand,
        i.reorder_level,
        i.warehouse_code,
        i.last_restocked_at,
        COALESCE(rs.units_30d, 0)           AS units_30d,
        CASE
            WHEN i.stock_on_hand = 0 THEN 'out_of_stock'
            WHEN i.stock_on_hand <= i.reorder_level * 0.5 THEN 'critical'
            WHEN i.stock_on_hand <= i.reorder_level THEN 'low'
            ELSE 'healthy'
        END                                 AS stock_status,
        CASE
            WHEN COALESCE(rs.units_30d, 0) > 0
            THEN ROUND(i.stock_on_hand::numeric / (rs.units_30d / 30.0), 1)
        END                                 AS days_of_cover,
        ROUND(i.stock_on_hand * p.cost_price, 2)          AS stock_value_at_cost,
        GREATEST(i.reorder_level * 2 - i.stock_on_hand, 0) AS suggested_reorder_qty
    FROM inventory i
    JOIN products p   ON p.id = i.product_id
    JOIN categories c ON c.id = p.category_id
    LEFT JOIN recent_sales rs ON rs.product_id = i.product_id
    WHERE p.is_active
      AND (%(category_id)s::int IS NULL OR p.category_id = %(category_id)s::int)
)
SELECT
    id AS product_id,
    sku,
    name,
    category,
    stock_on_hand,
    reorder_level,
    warehouse_code,
    units_30d,
    stock_status,
    days_of_cover,
    stock_value_at_cost,
    suggested_reorder_qty,
    last_restocked_at
FROM stock
WHERE stock_on_hand <= reorder_level
ORDER BY
    CASE stock_status
        WHEN 'out_of_stock' THEN 0
        WHEN 'critical' THEN 1
        ELSE 2
    END,
    days_of_cover ASC NULLS LAST,
    stock_on_hand ASC
LIMIT %(limit)s;
