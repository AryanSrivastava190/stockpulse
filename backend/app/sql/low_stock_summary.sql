-- ============================================================================
-- Inventory health summary for the alert card badges
-- ============================================================================
-- Same status definitions as low_stock_alerts.sql so the badge totals always
-- reconcile with the table. Counts and values are aggregated in PostgreSQL.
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
        p.category_id,
        p.cost_price,
        i.stock_on_hand,
        i.reorder_level,
        COALESCE(rs.units_30d, 0) AS units_30d
    FROM inventory i
    JOIN products p ON p.id = i.product_id
    LEFT JOIN recent_sales rs ON rs.product_id = i.product_id
    WHERE p.is_active
      AND (%(category_id)s::int IS NULL OR p.category_id = %(category_id)s::int)
)
SELECT
    COUNT(*)                                                              AS active_products,
    COUNT(*) FILTER (WHERE stock_on_hand = 0)                             AS out_of_stock,
    COUNT(*) FILTER (
        WHERE stock_on_hand > 0 AND stock_on_hand <= reorder_level * 0.5
    )                                                                     AS critical,
    COUNT(*) FILTER (
        WHERE stock_on_hand > 0 AND stock_on_hand <= reorder_level
          AND stock_on_hand > reorder_level * 0.5
    )                                                                     AS low_stock,
    COUNT(*) FILTER (WHERE stock_on_hand > reorder_level)                 AS healthy,
    COUNT(*) FILTER (WHERE stock_on_hand <= reorder_level)                AS total_alerts,
    ROUND(SUM(stock_on_hand * cost_price), 2)                             AS inventory_value_at_cost,
    ROUND(SUM(stock_on_hand * cost_price)
        FILTER (WHERE stock_on_hand <= reorder_level), 2)                 AS at_risk_value_at_cost,
    SUM(GREATEST(reorder_level * 2 - stock_on_hand, 0))                    AS units_to_reorder
FROM stock;
