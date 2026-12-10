-- ============================================================================
-- Dashboard KPIs: total revenue, orders, AOV, active customers + previous period
-- ============================================================================
-- Filters : start date, end date (inclusive), optional category
-- Revenue : SUM(order_items.line_total) for revenue-recognized (completed)
--           orders only. Orders KPI counts every placed order in the window.
-- Uses    : CTEs, JOINs, FILTER aggregates, CASE-free NULLIF math, EXISTS.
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
revenue_scope AS (
    SELECT
        o.id,
        o.customer_id,
        o.placed_at,
        oi.quantity,
        oi.line_total,
        (o.placed_at >= b.current_start_ts) AS is_current
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p     ON p.id = oi.product_id
    CROSS JOIN bounds b
    WHERE o.status = 'completed'
      AND o.placed_at >= b.previous_start_ts
      AND o.placed_at <  b.current_end_ts
      AND (%(category_id)s::int IS NULL OR p.category_id = %(category_id)s::int)
),
order_scope AS (
    SELECT
        o.id,
        o.status,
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
current_revenue AS (
    SELECT
        COALESCE(SUM(line_total), 0)         AS revenue,
        COALESCE(SUM(quantity), 0)           AS units_sold,
        COUNT(DISTINCT id)                   AS completed_orders,
        COUNT(DISTINCT customer_id)          AS active_customers
    FROM revenue_scope
    WHERE is_current
),
previous_revenue AS (
    SELECT
        COALESCE(SUM(line_total), 0)         AS revenue,
        COALESCE(SUM(quantity), 0)           AS units_sold,
        COUNT(DISTINCT id)                   AS completed_orders,
        COUNT(DISTINCT customer_id)          AS active_customers
    FROM revenue_scope
    WHERE NOT is_current
),
current_orders AS (
    SELECT
        COUNT(*)                                                   AS total_orders,
        COUNT(*) FILTER (WHERE status = 'cancelled')               AS cancelled_orders,
        COUNT(*) FILTER (WHERE status = 'refunded')                AS refunded_orders
    FROM order_scope
    WHERE is_current
),
previous_orders AS (
    SELECT
        COUNT(*)                                                   AS total_orders,
        COUNT(*) FILTER (WHERE status = 'cancelled')               AS cancelled_orders,
        COUNT(*) FILTER (WHERE status = 'refunded')                AS refunded_orders
    FROM order_scope
    WHERE NOT is_current
)
SELECT
    ROUND(cr.revenue, 2)                                                  AS revenue,
    ROUND(pr.revenue, 2)                                                  AS previous_revenue,
    ROUND(100.0 * (cr.revenue - pr.revenue) / NULLIF(pr.revenue, 0), 1)   AS revenue_change_pct,

    co.total_orders,
    po.total_orders                                                       AS previous_total_orders,
    ROUND(100.0 * (co.total_orders - po.total_orders)
        / NULLIF(po.total_orders, 0), 1)                                  AS total_orders_change_pct,

    ROUND(cr.revenue / NULLIF(cr.completed_orders, 0), 2)                 AS avg_order_value,
    ROUND(pr.revenue / NULLIF(pr.completed_orders, 0), 2)                 AS previous_avg_order_value,
    ROUND(
        100.0 * (
            (cr.revenue / NULLIF(cr.completed_orders, 0)) -
            (pr.revenue / NULLIF(pr.completed_orders, 0))
        ) / NULLIF(pr.revenue / NULLIF(pr.completed_orders, 0), 0),
        1
    )                                                                     AS avg_order_value_change_pct,

    cr.active_customers,
    pr.active_customers                                                   AS previous_active_customers,
    ROUND(100.0 * (cr.active_customers - pr.active_customers)
        / NULLIF(pr.active_customers, 0), 1)                              AS active_customers_change_pct,

    cr.completed_orders,
    co.cancelled_orders,
    co.refunded_orders,
    ROUND(100.0 * co.cancelled_orders / NULLIF(co.total_orders, 0), 2)    AS cancellation_rate_pct,
    ROUND(100.0 * po.cancelled_orders / NULLIF(po.total_orders, 0), 2)    AS previous_cancellation_rate_pct,
    ROUND(
        (100.0 * co.cancelled_orders / NULLIF(co.total_orders, 0)) -
        (100.0 * po.cancelled_orders / NULLIF(po.total_orders, 0)),
        2
    )                                                                     AS cancellation_rate_change_pp,

    cr.units_sold,
    ROUND(cr.units_sold::numeric / NULLIF(cr.completed_orders, 0), 2)     AS units_per_order,
    ROUND(cr.revenue / NULLIF(cr.units_sold, 0), 2)                       AS revenue_per_unit
FROM current_revenue cr
CROSS JOIN previous_revenue pr
CROSS JOIN current_orders co
CROSS JOIN previous_orders po;
