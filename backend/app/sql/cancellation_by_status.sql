-- ============================================================================
-- Order status mix for the selected window
-- ============================================================================
-- Makes the denominator behind the cancellation rate explicit.
-- ============================================================================

WITH order_scope AS (
    SELECT o.status, o.total_amount
    FROM orders o
    WHERE o.placed_at >= (%(start)s::date::timestamp AT TIME ZONE 'UTC')
      AND o.placed_at <  (((%(end)s::date + 1)::timestamp) AT TIME ZONE 'UTC')
      AND (
          %(category_id)s::int IS NULL
          OR EXISTS (
              SELECT 1
              FROM order_items oi
              JOIN products p ON p.id = oi.product_id
              WHERE oi.order_id = o.id
                AND p.category_id = %(category_id)s::int
          )
      )
)
SELECT
    status,
    COUNT(*)                                                              AS order_count,
    ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 2)                    AS share_pct,
    ROUND(SUM(total_amount), 2)                                           AS order_value
FROM order_scope
GROUP BY status
ORDER BY CASE status
    WHEN 'completed' THEN 1
    WHEN 'shipped'   THEN 2
    WHEN 'pending'   THEN 3
    WHEN 'cancelled' THEN 4
    WHEN 'refunded'  THEN 5
END;
