-- ============================================================================
-- Order cancellation / refund summary, with prior-period comparison
-- ============================================================================
-- Cancellation rate = cancelled orders / all placed orders in the window.
-- Lost revenue is merchandise revenue on failed (cancelled + refunded) orders.
-- Category filter matches orders containing at least one category item.
-- ============================================================================

WITH input AS (
    SELECT %(start)s::date AS start_date, %(end)s::date AS end_date
),
bounds AS (
    SELECT
        i.start_date,
        i.end_date,
        (i.end_date - i.start_date + 1)                                  AS range_days,
        (i.start_date::timestamp AT TIME ZONE 'UTC')                     AS current_start_ts,
        (((i.end_date + 1)::timestamp) AT TIME ZONE 'UTC')              AS current_end_ts,
        (((i.start_date - (i.end_date - i.start_date + 1))::timestamp)
            AT TIME ZONE 'UTC')                                         AS previous_start_ts
    FROM input i
),
order_scope AS (
    SELECT
        o.id,
        o.status,
        o.total_amount,
        (o.placed_at >= b.current_start_ts) AS is_current
    FROM orders o
    CROSS JOIN bounds b
    WHERE o.placed_at >= b.previous_start_ts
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
current_stats AS (
    SELECT
        COUNT(*)                                                          AS total_orders,
        COUNT(*) FILTER (WHERE status = 'cancelled')                      AS cancelled_orders,
        COUNT(*) FILTER (WHERE status = 'refunded')                       AS refunded_orders,
        COUNT(*) FILTER (WHERE status IN ('cancelled', 'refunded'))       AS failed_orders,
        COALESCE(SUM(total_amount)
            FILTER (WHERE status IN ('cancelled', 'refunded')), 0)        AS failed_order_value,
        ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'cancelled')
            / NULLIF(COUNT(*), 0), 2)                                     AS cancellation_rate_pct,
        ROUND(100.0 * COUNT(*) FILTER (WHERE status IN ('cancelled', 'refunded'))
            / NULLIF(COUNT(*), 0), 2)                                     AS failure_rate_pct
    FROM order_scope
    WHERE is_current
),
previous_stats AS (
    SELECT
        COUNT(*)                                                          AS previous_total_orders,
        COUNT(*) FILTER (WHERE status = 'cancelled')                      AS previous_cancelled_orders,
        COUNT(*) FILTER (WHERE status = 'refunded')                       AS previous_refunded_orders,
        ROUND(100.0 * COUNT(*) FILTER (WHERE status = 'cancelled')
            / NULLIF(COUNT(*), 0), 2)                                     AS previous_cancellation_rate_pct
    FROM order_scope
    WHERE NOT is_current
),
lost_revenue AS (
    SELECT
        COALESCE(SUM(oi.line_total), 0)                                   AS lost_item_revenue
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p     ON p.id = oi.product_id
    CROSS JOIN bounds b
    WHERE o.status IN ('cancelled', 'refunded')
      AND o.placed_at >= b.current_start_ts
      AND o.placed_at <  b.current_end_ts
      AND (%(category_id)s::int IS NULL OR p.category_id = %(category_id)s::int)
)
SELECT
    cs.total_orders,
    cs.cancelled_orders,
    cs.refunded_orders,
    cs.failed_orders,
    cs.cancellation_rate_pct,
    ps.previous_cancellation_rate_pct,
    ROUND(cs.cancellation_rate_pct - ps.previous_cancellation_rate_pct, 2) AS cancellation_rate_change_pp,
    cs.failure_rate_pct,
    ROUND(cs.failed_order_value, 2)                                       AS failed_order_value,
    ROUND(lr.lost_item_revenue, 2)                                        AS lost_item_revenue,
    ROUND(100.0 * cs.failed_orders / NULLIF(cs.total_orders, 0), 2)       AS failed_order_rate_pct,
    ps.previous_cancelled_orders,
    ps.previous_refunded_orders
FROM current_stats cs
CROSS JOIN previous_stats ps
CROSS JOIN lost_revenue lr;
