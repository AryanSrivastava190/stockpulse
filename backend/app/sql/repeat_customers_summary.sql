-- ============================================================================
-- Repeat-customer summary for the selected period
-- ============================================================================
-- A repeat customer is a customer with 2+ completed orders inside the filter
-- window. Active customers are those with at least one completed order.
-- ============================================================================

WITH completed_lines AS (
    SELECT
        o.id,
        o.customer_id,
        oi.line_total
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p     ON p.id = oi.product_id
    WHERE o.status = 'completed'
      AND o.placed_at >= (%(start)s::date::timestamp AT TIME ZONE 'UTC')
      AND o.placed_at <  (((%(end)s::date + 1)::timestamp) AT TIME ZONE 'UTC')
      AND (%(category_id)s::int IS NULL OR p.category_id = %(category_id)s::int)
),
customer_period AS (
    SELECT
        customer_id,
        COUNT(DISTINCT id) AS order_count,
        SUM(line_total)    AS revenue
    FROM completed_lines
    GROUP BY customer_id
),
stats AS (
    SELECT
        COUNT(*)                                                          AS active_customers,
        COUNT(*) FILTER (WHERE order_count > 1)                           AS repeat_customers,
        COUNT(*) FILTER (WHERE order_count = 1)                           AS one_time_customers,
        SUM(order_count)                                                  AS total_orders,
        ROUND(AVG(order_count), 2)                                        AS avg_orders_per_customer,
        SUM(revenue)                                                      AS total_revenue,
        SUM(revenue) FILTER (WHERE order_count > 1)                       AS repeat_revenue,
        ROUND(SUM(revenue) / NULLIF(SUM(order_count), 0), 2)              AS avg_customer_order_value
    FROM customer_period
)
SELECT
    active_customers,
    repeat_customers,
    one_time_customers,
    ROUND(100.0 * repeat_customers / NULLIF(active_customers, 0), 1)      AS repeat_rate_pct,
    total_orders,
    avg_orders_per_customer,
    ROUND(total_revenue, 2)                                               AS total_revenue,
    ROUND(repeat_revenue, 2)                                              AS repeat_revenue,
    ROUND(100.0 * repeat_revenue / NULLIF(total_revenue, 0), 1)           AS repeat_revenue_share_pct,
    avg_customer_order_value
FROM stats;
