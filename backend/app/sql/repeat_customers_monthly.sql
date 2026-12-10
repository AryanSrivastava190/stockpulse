-- ============================================================================
-- New vs. returning customer revenue by month
-- ============================================================================
-- "New" means the customer's first-ever completed purchase (within the
-- category filter) happened in that month; everyone else is returning.
-- Uses    : generate_series month grid, first-purchase CTE, FILTER pivoting.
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
completed_lines AS (
    SELECT
        o.id                                                              AS order_id,
        o.customer_id,
        o.placed_at,
        date_trunc('month', o.placed_at AT TIME ZONE 'UTC')::date         AS month_start,
        oi.line_total
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p     ON p.id = oi.product_id
    CROSS JOIN bounds b
    WHERE o.status = 'completed'
      AND o.placed_at < b.current_end_ts
      AND (%(category_id)s::int IS NULL OR p.category_id = %(category_id)s::int)
),
first_purchase AS (
    SELECT customer_id, MIN(placed_at) AS first_purchase_at
    FROM completed_lines
    GROUP BY customer_id
),
classified AS (
    SELECT
        cl.month_start,
        cl.order_id,
        cl.line_total,
        CASE
            WHEN date_trunc('month', fp.first_purchase_at AT TIME ZONE 'UTC')::date
                 = cl.month_start
            THEN 'new'
            ELSE 'returning'
        END AS customer_type
    FROM completed_lines cl
    JOIN first_purchase fp ON fp.customer_id = cl.customer_id
    CROSS JOIN bounds b
    WHERE cl.month_start >= b.start_month
),
monthly AS (
    SELECT
        month_start,
        SUM(line_total) FILTER (WHERE customer_type = 'new')              AS new_revenue,
        SUM(line_total) FILTER (WHERE customer_type = 'returning')        AS returning_revenue,
        COUNT(DISTINCT order_id) FILTER (WHERE customer_type = 'new')     AS new_orders,
        COUNT(DISTINCT order_id) FILTER (WHERE customer_type = 'returning') AS returning_orders
    FROM classified
    GROUP BY month_start
)
SELECT
    g.month_start,
    to_char(g.month_start, 'Mon YYYY')                                    AS month_label,
    COALESCE(m.new_revenue, 0)::numeric(14, 2)                            AS new_revenue,
    COALESCE(m.returning_revenue, 0)::numeric(14, 2)                      AS returning_revenue,
    COALESCE(m.new_orders, 0)                                             AS new_orders,
    COALESCE(m.returning_orders, 0)                                       AS returning_orders
FROM month_grid g
LEFT JOIN monthly m ON m.month_start = g.month_start
ORDER BY g.month_start;
