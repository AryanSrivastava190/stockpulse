-- ============================================================================
-- Customer lifetime value + period value leaderboard
-- ============================================================================
-- Filters : start/end (period value), optional category (applies to both
--           period and lifetime revenue), limit
-- Segment : VIP / Loyal / Repeat / One-time, derived in SQL with CASE from
--           lifetime order count and lifetime revenue.
-- Uses    : two aggregation CTEs joined to customers, RANK() and CASE.
-- ============================================================================

WITH period_revenue AS (
    SELECT
        o.customer_id,
        COUNT(DISTINCT o.id)                      AS period_orders,
        SUM(oi.line_total)                        AS period_value
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p     ON p.id = oi.product_id
    WHERE o.status = 'completed'
      AND o.placed_at >= (%(start)s::date::timestamp AT TIME ZONE 'UTC')
      AND o.placed_at <  (((%(end)s::date + 1)::timestamp) AT TIME ZONE 'UTC')
      AND (%(category_id)s::int IS NULL OR p.category_id = %(category_id)s::int)
    GROUP BY o.customer_id
),
lifetime AS (
    SELECT
        o.customer_id,
        COUNT(DISTINCT o.id)                      AS lifetime_orders,
        SUM(oi.line_total)                        AS lifetime_value,
        MIN(o.placed_at)                          AS first_order_at,
        MAX(o.placed_at)                          AS last_order_at
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p     ON p.id = oi.product_id
    WHERE o.status = 'completed'
      AND o.placed_at < (((%(end)s::date + 1)::timestamp) AT TIME ZONE 'UTC')
      AND (%(category_id)s::int IS NULL OR p.category_id = %(category_id)s::int)
    GROUP BY o.customer_id
),
ranked AS (
    SELECT
        c.id,
        c.first_name,
        c.last_name,
        c.email,
        c.city,
        c.country,
        pr.period_orders,
        ROUND(pr.period_value, 2)                                     AS period_value,
        ROUND(pr.period_value / NULLIF(pr.period_orders, 0), 2)       AS period_aov,
        l.lifetime_orders,
        ROUND(l.lifetime_value, 2)                                    AS lifetime_value,
        ROUND(l.lifetime_value / NULLIF(l.lifetime_orders, 0), 2)     AS lifetime_aov,
        l.first_order_at,
        l.last_order_at,
        CASE
            WHEN l.lifetime_orders >= 10 AND l.lifetime_value >= 5000 THEN 'VIP'
            WHEN l.lifetime_orders >= 4 OR l.lifetime_value >= 2500 THEN 'Loyal'
            WHEN l.lifetime_orders >= 2 THEN 'Repeat'
            ELSE 'One-time'
        END                                                           AS segment,
        RANK() OVER (ORDER BY pr.period_value DESC)                   AS value_rank
    FROM period_revenue pr
    JOIN lifetime l    ON l.customer_id = pr.customer_id
    JOIN customers c   ON c.id = pr.customer_id
)
SELECT
    value_rank,
    id AS customer_id,
    first_name || ' ' || last_name AS customer_name,
    email,
    city,
    country,
    segment,
    period_orders,
    period_value,
    period_aov,
    lifetime_orders,
    lifetime_value,
    lifetime_aov,
    first_order_at,
    last_order_at
FROM ranked
ORDER BY period_value DESC, customer_id
LIMIT %(limit)s;
