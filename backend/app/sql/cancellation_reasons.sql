-- ============================================================================
-- Cancellation / refund reasons with lost merchandise revenue
-- ============================================================================
-- Two CTE paths are joined: failed order headers and category-filtered line
-- revenue, so category filters do not distort the reason counts.
-- ============================================================================

WITH failed_orders AS (
    SELECT
        o.id,
        o.cancellation_reason AS reason,
        o.status
    FROM orders o
    WHERE o.status IN ('cancelled', 'refunded')
      AND o.placed_at >= (%(start)s::date::timestamp AT TIME ZONE 'UTC')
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
),
failed_revenue AS (
    SELECT
        o.id,
        SUM(oi.line_total) AS lost_revenue
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p     ON p.id = oi.product_id
    WHERE o.status IN ('cancelled', 'refunded')
      AND o.placed_at >= (%(start)s::date::timestamp AT TIME ZONE 'UTC')
      AND o.placed_at <  (((%(end)s::date + 1)::timestamp) AT TIME ZONE 'UTC')
      AND (%(category_id)s::int IS NULL OR p.category_id = %(category_id)s::int)
    GROUP BY o.id
),
reason_rollup AS (
    SELECT
        f.reason,
        COUNT(*)                                  AS incidents,
        ROUND(SUM(fr.lost_revenue), 2)             AS lost_revenue,
        ROUND(100.0 * COUNT(*) / SUM(COUNT(*)) OVER (), 1) AS share_pct
    FROM failed_orders f
    JOIN failed_revenue fr ON fr.id = f.id
    GROUP BY f.reason
)
SELECT *
FROM reason_rollup
ORDER BY incidents DESC, lost_revenue DESC
LIMIT 8;
