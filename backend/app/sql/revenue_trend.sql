-- ============================================================================
-- Monthly revenue trend + month-over-month growth + running revenue
-- ============================================================================
-- Filters  : start date, end date, optional category
-- Window   : LAG(revenue) provides growth_pct; SUM(revenue) OVER (... ROWS
--            UNBOUNDED PRECEDING) provides the cumulative running revenue.
-- Note     : the prior month is scanned for a real LAG baseline but is not
--            displayed, so the first visible month still has true MoM growth.
-- ============================================================================

WITH input AS (
    SELECT %(start)s::date AS start_date, %(end)s::date AS end_date
),
bounds AS (
    SELECT
        i.start_date,
        i.end_date,
        date_trunc('month', i.start_date)::date                          AS start_month,
        (i.start_date::timestamp AT TIME ZONE 'UTC')                     AS current_start_ts,
        (((i.end_date + 1)::timestamp) AT TIME ZONE 'UTC')              AS current_end_ts,
        ((date_trunc('month', i.start_date) - INTERVAL '1 month')
            ::timestamp AT TIME ZONE 'UTC')                             AS scan_start_ts
    FROM input i
),
month_grid AS (
    SELECT generate_series(
        b.start_month - INTERVAL '1 month',
        date_trunc('month', b.end_date),
        INTERVAL '1 month'
    )::date AS month_start
    FROM bounds b
),
monthly_sales AS (
    SELECT
        date_trunc('month', o.placed_at AT TIME ZONE 'UTC')::date AS month_start,
        SUM(oi.line_total)                                          AS revenue,
        SUM(oi.quantity)                                            AS units_sold,
        COUNT(DISTINCT o.id)                                        AS orders,
        COUNT(DISTINCT o.customer_id)                               AS active_customers
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p     ON p.id = oi.product_id
    CROSS JOIN bounds b
    WHERE o.status = 'completed'
      AND o.placed_at >= b.scan_start_ts
      AND o.placed_at <  b.current_end_ts
      AND (%(category_id)s::int IS NULL OR p.category_id = %(category_id)s::int)
    GROUP BY 1
),
joined AS (
    SELECT
        g.month_start,
        COALESCE(ms.revenue, 0)::numeric(14, 2) AS revenue,
        COALESCE(ms.units_sold, 0)              AS units_sold,
        COALESCE(ms.orders, 0)                  AS orders,
        COALESCE(ms.active_customers, 0)        AS active_customers,
        ROUND(COALESCE(ms.revenue, 0) / NULLIF(COALESCE(ms.orders, 0), 0), 2) AS avg_order_value,
        LAG(COALESCE(ms.revenue, 0)) OVER (ORDER BY g.month_start) AS previous_month_revenue
    FROM month_grid g
    LEFT JOIN monthly_sales ms ON ms.month_start = g.month_start
),
with_growth AS (
    SELECT
        month_start,
        revenue,
        units_sold,
        orders,
        active_customers,
        avg_order_value,
        previous_month_revenue,
        ROUND(
            100.0 * (revenue - previous_month_revenue) / NULLIF(previous_month_revenue, 0),
            1
        ) AS growth_pct
    FROM joined
),
visible_months AS (
    SELECT
        w.*,
        (
            w.month_start = date_trunc('month', b.end_date)::date
            AND b.end_date < (
                date_trunc('month', b.end_date) + INTERVAL '1 month' - INTERVAL '1 day'
            )::date
        )                                                                  AS is_partial
    FROM with_growth w
    CROSS JOIN bounds b
    WHERE w.month_start >= b.start_month
)
SELECT
    month_start,
    to_char(month_start, 'Mon YYYY')                                       AS month_label,
    revenue,
    units_sold,
    orders,
    active_customers,
    avg_order_value,
    is_partial,
    growth_pct,                                                            -- LAG window
    SUM(revenue) OVER (
        ORDER BY month_start
        ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    )::numeric(14, 2)                                                      AS cumulative_revenue     -- running window
FROM visible_months
ORDER BY month_start;

