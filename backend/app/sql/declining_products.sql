-- ============================================================================
-- Products with declining sales: trailing 30 days vs. the previous 30 days
-- ============================================================================
-- Window is anchored to the selected end date, so historical filtering works.
-- Requires at least 5 units in the previous window to suppress small-sample
-- noise. CASE assigns an operational risk level.
-- ============================================================================

WITH bounds AS (
    SELECT
        %(end)s::date                                                      AS end_date,
        (((%(end)s::date - 59)::timestamp) AT TIME ZONE 'UTC')            AS previous_start_ts,
        (((%(end)s::date - 29)::timestamp) AT TIME ZONE 'UTC')            AS current_start_ts,
        (((%(end)s::date + 1)::timestamp) AT TIME ZONE 'UTC')             AS current_end_ts
),
product_windows AS (
    SELECT
        p.id,
        p.sku,
        p.name,
        c.name                                                            AS category,
        COALESCE(SUM(oi.quantity) FILTER (
            WHERE o.placed_at >= b.current_start_ts), 0)                  AS current_units,
        COALESCE(SUM(oi.quantity) FILTER (
            WHERE o.placed_at < b.current_start_ts), 0)                   AS previous_units,
        COALESCE(SUM(oi.line_total) FILTER (
            WHERE o.placed_at >= b.current_start_ts), 0)                  AS current_revenue,
        COALESCE(SUM(oi.line_total) FILTER (
            WHERE o.placed_at < b.current_start_ts), 0)                   AS previous_revenue
    FROM orders o
    JOIN order_items oi ON oi.order_id = o.id
    JOIN products p     ON p.id = oi.product_id
    JOIN categories c   ON c.id = p.category_id
    CROSS JOIN bounds b
    WHERE o.status = 'completed'
      AND o.placed_at >= b.previous_start_ts
      AND o.placed_at <  b.current_end_ts
      AND (%(category_id)s::int IS NULL OR p.category_id = %(category_id)s::int)
    GROUP BY p.id, p.sku, p.name, c.name
),
declining AS (
    SELECT
        *,
        previous_units - current_units                                    AS units_lost,
        ROUND(100.0 * (current_units - previous_units)
            / NULLIF(previous_units, 0), 1)                               AS change_pct,
        ROUND(GREATEST(previous_revenue - current_revenue, 0), 2)         AS revenue_at_risk
    FROM product_windows
    WHERE previous_units >= 5
      AND current_units < previous_units
)
SELECT
    id AS product_id,
    sku,
    name,
    category,
    current_units,
    previous_units,
    units_lost,
    change_pct,
    ROUND(current_revenue, 2)                                             AS current_revenue,
    ROUND(previous_revenue, 2)                                            AS previous_revenue,
    revenue_at_risk,
    CASE
        WHEN change_pct <= -75 THEN 'severe'
        WHEN change_pct <= -40 THEN 'high'
        ELSE 'watch'
    END                                                                   AS risk_level
FROM declining
ORDER BY change_pct ASC, units_lost DESC
LIMIT %(limit)s;
