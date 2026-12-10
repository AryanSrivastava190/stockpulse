-- ============================================================================
-- StockPulse - Indexes for the analytics access paths
-- ============================================================================
-- Each index supports a specific hot path documented next to it. Redundant
-- indexes are intentionally avoided: write overhead matters on a live store.
-- ============================================================================

BEGIN;

-- Case-insensitive unique login/contact lookup + data-quality guarantee.
CREATE UNIQUE INDEX ux_customers_email_lower
    ON customers (lower(email));

-- Date-window scans and "latest order" metadata endpoint.
CREATE INDEX ix_orders_placed_at
    ON orders (placed_at DESC);

-- Core analytics path: completed orders inside a date window, with the
-- customer and order value available index-only material.
CREATE INDEX ix_orders_status_placed
    ON orders (status, placed_at DESC)
    INCLUDE (customer_id, total_amount);

-- Customer-level history: repeat purchase, CLV and first-order cohorts.
CREATE INDEX ix_orders_customer_completed
    ON orders (customer_id, placed_at DESC)
    WHERE status = 'completed';

-- Cancellation analysis narrows to a small, sparse slice of the table.
CREATE INDEX ix_orders_cancellations
    ON orders (placed_at DESC)
    WHERE status IN ('cancelled', 'refunded');

-- Product-level aggregations and inventory joins.
CREATE INDEX ix_order_items_product
    ON order_items (product_id)
    INCLUDE (order_id, quantity, line_total);

-- Category performance only ever asks for active products.
CREATE INDEX ix_products_category_active
    ON products (category_id)
    INCLUDE (unit_price, cost_price)
    WHERE is_active;

-- Inventory alert scan (low stock + projected days of cover).
CREATE INDEX ix_inventory_stock_level
    ON inventory (stock_on_hand);

-- Customer acquisition cohort / signup ranges.
CREATE INDEX ix_customers_created_at
    ON customers (created_at);

COMMIT;
