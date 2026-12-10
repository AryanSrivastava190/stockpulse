"""Thin service layer: every number comes from a named SQL file."""
from __future__ import annotations

from typing import Any

from ..db import fetch_all, fetch_many, fetch_one
from ..filters import Filters


def kpis(filters: Filters) -> dict[str, Any]:
    row = fetch_one("kpis.sql", filters.sql_params())
    return row or {}


def revenue_trend(filters: Filters) -> list[dict[str, Any]]:
    return fetch_all("revenue_trend.sql", filters.sql_params())


def top_products(filters: Filters, limit: int) -> list[dict[str, Any]]:
    params = filters.sql_params() | {"limit": limit}
    return fetch_all("top_products.sql", params)


def category_performance(filters: Filters) -> list[dict[str, Any]]:
    return fetch_all("category_performance.sql", filters.sql_params())


def low_stock(filters: Filters, limit: int) -> dict[str, Any]:
    params = filters.sql_params()
    summary_rows, alert_rows = fetch_many(
        [
            ("low_stock_summary.sql", params),
            ("low_stock_alerts.sql", params | {"limit": limit}),
        ]
    )
    return {
        "summary": summary_rows[0] if summary_rows else None,
        "alerts": alert_rows,
    }


def customer_value(filters: Filters, limit: int) -> list[dict[str, Any]]:
    params = filters.sql_params() | {"limit": limit}
    return fetch_all("customer_lifetime_value.sql", params)


def repeat_customers(filters: Filters) -> dict[str, Any]:
    params = filters.sql_params()
    summary_rows, monthly = fetch_many(
        [
            ("repeat_customers_summary.sql", params),
            ("repeat_customers_monthly.sql", params),
        ]
    )
    return {
        "summary": summary_rows[0] if summary_rows else None,
        "monthly": monthly,
    }


def cancellations(filters: Filters) -> dict[str, Any]:
    params = filters.sql_params()
    summary_rows, by_status, reasons, monthly = fetch_many(
        [
            ("cancellation_summary.sql", params),
            ("cancellation_by_status.sql", params),
            ("cancellation_reasons.sql", params),
            ("cancellation_monthly.sql", params),
        ]
    )
    return {
        "summary": summary_rows[0] if summary_rows else None,
        "by_status": by_status,
        "reasons": reasons,
        "monthly": monthly,
    }


def declining_products(filters: Filters, limit: int) -> list[dict[str, Any]]:
    params = filters.sql_params() | {"limit": limit}
    return fetch_all("declining_products.sql", params)


def meta() -> dict[str, Any]:
    return fetch_one("meta.sql") or {}
