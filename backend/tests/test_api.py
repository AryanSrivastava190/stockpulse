"""End-to-end checks for every public endpoint against real PostgreSQL."""
from __future__ import annotations

import itertools
import math

import pytest


def approx(a, b, tolerance=0.02) -> bool:
    return math.isclose(float(a), float(b), rel_tol=0, abs_tol=tolerance)


def test_health_and_meta(client, meta):
    assert meta["categories"]
    assert len(meta["categories"]) >= 4
    assert meta["min_order_date"] <= meta["default_start"] <= meta["default_end"]
    assert meta["default_end"] == meta["max_order_date"]
    assert meta["total_orders"] > 2000
    assert meta["total_customers"] >= 500
    assert meta["total_products"] >= 100
    assert all({"id", "name", "slug"} <= set(category) for category in meta["categories"])


def test_kpis_are_numeric_and_coherent(client, full_range):
    response = client.get("/api/analytics/kpis", params=full_range)
    assert response.status_code == 200
    data = response.json()
    for key in ("revenue", "total_orders", "avg_order_value", "active_customers"):
        assert isinstance(data[key], (int, float)), f"{key} must be a JSON number"
    assert data["revenue"] > 0
    assert data["total_orders"] > 2000
    assert data["completed_orders"] <= data["total_orders"]
    assert data["active_customers"] > 0
    assert approx(data["avg_order_value"], data["revenue"] / data["completed_orders"])
    assert data["cancellation_rate_pct"] == pytest.approx(
        100.0 * data["cancelled_orders"] / data["total_orders"], abs=0.02
    )


def test_kpis_previous_period_and_category_filter(client, meta):
    window = {"start": meta["default_start"], "end": meta["default_end"]}
    full = client.get("/api/analytics/kpis", params=window).json()
    category_id = meta["categories"][0]["id"]
    filtered = client.get(
        "/api/analytics/kpis", params={**window, "category_id": category_id}
    )
    assert filtered.status_code == 200
    data = filtered.json()
    assert 0 < data["revenue"] <= full["revenue"]
    assert data["total_orders"] < full["total_orders"]
    assert data["previous_revenue"] > 0


def test_revenue_trend_growth_and_running_total(client, full_range):
    kpis = client.get("/api/analytics/kpis", params=full_range).json()
    response = client.get("/api/analytics/revenue-trend", params=full_range)
    assert response.status_code == 200
    rows = response.json()
    assert len(rows) >= 12
    assert rows == sorted(rows, key=lambda row: row["month_start"])
    assert approx(sum(row["revenue"] for row in rows), kpis["revenue"], 0.05)
    assert approx(rows[-1]["cumulative_revenue"], sum(row["revenue"] for row in rows), 0.05)
    # Running revenue must never decrease.
    cumulative = [row["cumulative_revenue"] for row in rows]
    assert all(b >= a for a, b in itertools.pairwise(cumulative))
    assert any(row["growth_pct"] is not None for row in rows[1:])
    assert all(isinstance(row["is_partial"], bool) for row in rows)
    assert rows[-1]["is_partial"] is True  # range ends mid-month
    for row in rows:
        assert row["active_customers"] >= 0
        if row["orders"]:
            assert approx(row["avg_order_value"], row["revenue"] / row["orders"], 0.02)
    month_end = {"start": "2025-12-01", "end": "2026-11-30"}
    historical = client.get("/api/analytics/revenue-trend", params=month_end).json()
    assert historical[-1]["is_partial"] is False


def test_top_products_ranking_and_limit(client, full_range, meta):
    response = client.get("/api/analytics/top-products", params={**full_range, "limit": 10})
    assert response.status_code == 200
    rows = response.json()
    assert 1 <= len(rows) <= 10
    units = [row["units_sold"] for row in rows]
    assert units == sorted(units, reverse=True)
    assert rows[0]["sales_rank"] == 1
    assert all(row["revenue"] > 0 and row["order_count"] > 0 for row in rows)

    category_id = meta["categories"][0]["id"]
    filtered = client.get(
        "/api/analytics/top-products",
        params={**full_range, "limit": 10, "category_id": category_id},
    ).json()
    assert filtered
    assert all(row["category"] == meta["categories"][0]["name"] for row in filtered)


def test_top_products_units_do_not_exceed_kpi_units(client, full_range):
    kpis = client.get("/api/analytics/kpis", params=full_range).json()
    top = client.get("/api/analytics/top-products", params={**full_range, "limit": 50}).json()
    assert sum(row["units_sold"] for row in top) <= kpis["units_sold"]


def test_category_performance_reconciles_with_kpis(client, full_range, meta):
    kpis = client.get("/api/analytics/kpis", params=full_range).json()
    rows = client.get("/api/analytics/category-performance", params=full_range).json()
    assert len(rows) >= 4
    assert approx(sum(row["revenue"] for row in rows), kpis["revenue"], 0.05)
    assert approx(sum(row["revenue_share_pct"] for row in rows), 100.0, 0.2)
    assert [row["revenue"] for row in rows] == sorted(
        (row["revenue"] for row in rows), reverse=True
    )
    category = meta["categories"][1]
    filtered = client.get(
        "/api/analytics/category-performance",
        params={**full_range, "category_id": category["id"]},
    ).json()
    assert len(filtered) == 1
    assert filtered[0]["category_id"] == category["id"]


def test_low_stock_summary_matches_alerts(client, full_range):
    payload = client.get(
        "/api/analytics/low-stock", params={**full_range, "limit": 100}
    ).json()
    summary, alerts = payload["summary"], payload["alerts"]
    assert summary["active_products"] > 0
    assert summary["total_alerts"] == (
        summary["out_of_stock"] + summary["critical"] + summary["low_stock"]
    )
    assert summary["total_alerts"] == len(alerts)
    assert all(row["stock_on_hand"] <= row["reorder_level"] for row in alerts)
    status_rank = {"out_of_stock": 0, "critical": 1, "low": 2}
    ranks = [status_rank[row["stock_status"]] for row in alerts]
    assert ranks == sorted(ranks)
    assert all(row["suggested_reorder_qty"] >= 0 for row in alerts)


def test_low_stock_category_filter(client, full_range, meta):
    category = meta["categories"][2]
    payload = client.get(
        "/api/analytics/low-stock",
        params={**full_range, "category_id": category["id"], "limit": 100},
    ).json()
    assert payload["summary"]["active_products"] == 16
    assert all(row["category"] == category["name"] for row in payload["alerts"])


def test_customer_value_semantics(client, full_range):
    rows = client.get("/api/analytics/customers/top", params={**full_range, "limit": 8}).json()
    assert 1 <= len(rows) <= 8
    assert [row["period_value"] for row in rows] == sorted(
        (row["period_value"] for row in rows), reverse=True
    )
    for row in rows:
        assert row["period_orders"] >= 1
        assert row["lifetime_orders"] >= row["period_orders"]
        assert row["lifetime_value"] >= row["period_value"] - 0.01
        assert row["segment"] in {"VIP", "Loyal", "Repeat", "One-time"}
        assert row["email"].endswith("@example.com")


def test_repeat_customer_summary_and_monthly_revenue(client, full_range):
    kpis = client.get("/api/analytics/kpis", params=full_range).json()
    payload = client.get("/api/analytics/customers/repeat", params=full_range).json()
    summary, monthly = payload["summary"], payload["monthly"]
    assert summary["active_customers"] > 0
    assert summary["repeat_customers"] + summary["one_time_customers"] == summary["active_customers"]
    assert summary["repeat_rate_pct"] == pytest.approx(
        100.0 * summary["repeat_customers"] / summary["active_customers"], abs=0.2
    )
    assert len(monthly) >= 12
    revenue = sum(row["new_revenue"] + row["returning_revenue"] for row in monthly)
    assert approx(revenue, kpis["revenue"], 0.05)
    assert all(row["new_revenue"] >= 0 and row["returning_revenue"] >= 0 for row in monthly)


def test_cancellation_analysis_reconciles(client, full_range):
    payload = client.get("/api/analytics/cancellations", params=full_range).json()
    summary, statuses = payload["summary"], payload["by_status"]
    assert summary["total_orders"] == sum(row["order_count"] for row in statuses)
    assert summary["cancelled_orders"] == sum(
        row["order_count"] for row in statuses if row["status"] == "cancelled"
    )
    assert summary["cancellation_rate_pct"] == pytest.approx(
        100.0 * summary["cancelled_orders"] / summary["total_orders"], abs=0.02
    )
    assert payload["reasons"]
    assert all(row["reason"] for row in payload["reasons"])
    assert len(payload["monthly"]) >= 12
    assert all(0 <= row["cancellation_rate_pct"] <= 100 for row in payload["monthly"])


def test_declining_products_are_actually_declining(client, full_range):
    rows = client.get(
        "/api/analytics/declining-products", params={**full_range, "limit": 5}
    ).json()
    assert rows
    for row in rows:
        assert row["current_units"] < row["previous_units"]
        assert row["change_pct"] < 0
        assert row["risk_level"] in {"severe", "high", "watch"}


def test_validation_errors(client, full_range):
    bad_order = client.get(
        "/api/analytics/kpis", params={"start": "2026-12-01", "end": "2026-11-01"}
    )
    assert bad_order.status_code == 400

    unknown_category = client.get(
        "/api/analytics/kpis", params={**full_range, "category_id": 999999}
    )
    assert unknown_category.status_code == 404

    bad_limit = client.get("/api/analytics/top-products", params={"limit": 0})
    assert bad_limit.status_code == 422

    bad_date = client.get("/api/analytics/kpis", params={"start": "yesterday"})
    assert bad_date.status_code == 422


def test_docs_and_cors(client):
    assert client.get("/openapi.json").status_code == 200
    response = client.get("/api/health", headers={"Origin": "http://localhost:5173"})
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"
