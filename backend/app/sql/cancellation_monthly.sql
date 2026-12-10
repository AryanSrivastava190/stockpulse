-- ============================================================================
-- Monthly cancellation rate for the operations trend
-- ============================================================================
-- Uses a generated month grid so months without orders still render a zero rate.
-- ============================================================================

WITH bounds AS (
    SELECT
        date_trunc('month', %(start)s::date)::date                        AS start_month,
        ((%(start)s::date::timestamp) AT TIME ZONE 'UTC')                 AS current_start_ts,
        (((%(end)s::date + 1)::timestamp) AT TIME ZONE 'UTC')             AS current_end_ts
),
month_grid AS (
    SELECT generate_series(
        b.start_month,
        date_trunc('month', %(end)s::date)::date,
        INTERVAL '1 month'
    )::date AS month_start
    FROM bounds b
),
scope AS (
    SELECT
        date_trunc('month', o.placed_at AT TIME ZONE 'UTC')::date AS month_start,
        o.status
    FROM orders o
    CROSS JOIN bounds b
    WHERE o.placed_at >= b.current_start_ts
      AND o.placed_at <  b.current_end_ts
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
monthly AS (
    SELECT
        month_start,
        COUNT(*)                                                          AS total_orders,
        COUNT(*) FILTER (WHERE status = 'cancelled')                      AS cancelled_orders,
        COUNT(*) FILTER (WHERE status = 'refunded')                       AS refunded_orders
    FROM scope
    GROUP BY month_start
)
SELECT
    g.month_start,
    to_char(g.month_start, 'Mon YYYY')                                    AS month_label,
    COALESCE(m.total_orders, 0)                                           AS total_orders,
    COALESCE(m.cancelled_orders, 0)                                       AS cancelled_orders,
    COALESCE(m.refunded_orders, 0)                                        AS refunded_orders,
    ROUND(100.0 * COALESCE(m.cancelled_orders, 0)
        / NULLIF(m.total_orders, 0), 2)                                   AS cancellation_rate_pct,
    ROUND(100.0 * (COALESCE(m.cancelled_orders, 0) + COALESCE(m.refunded_orders, 0))
        / NULLIF(m.total_orders, 0), 2)                                   AS failed_rate_pct
FROM month_grid g
LEFT JOIN monthly m ON m.month_start = g.month_start
ORDER BY g.month_start;
