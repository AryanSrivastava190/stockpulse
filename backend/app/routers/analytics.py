"""Read-only analytics API. SQL does all business calculations."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse

from ..filters import Filters, get_filters
from ..responses import json_response
from ..services import analytics

router = APIRouter(prefix="/analytics", tags=["analytics"])


@router.get(
    "/kpis",
    summary="Headline KPIs with previous-period comparison",
    description=(
        "Revenue = SUM(line_total) of completed orders. Orders = every order placed "
        "in the window. AOV = revenue / completed orders. Active customers = distinct "
        "customers with a completed order."
    ),
)
def kpis(filters: Filters = Depends(get_filters)) -> JSONResponse:
    return json_response(analytics.kpis(filters))


@router.get(
    "/revenue-trend",
    summary="Monthly revenue, MoM growth and running revenue",
    description="LAG() computes growth; SUM() OVER computes cumulative revenue.",
)
def revenue_trend(filters: Filters = Depends(get_filters)) -> JSONResponse:
    return json_response(analytics.revenue_trend(filters))


@router.get("/top-products", summary="Best-selling products ranked with window functions")
def top_products(
    limit: int = Query(10, ge=1, le=50),
    filters: Filters = Depends(get_filters),
) -> JSONResponse:
    return json_response(analytics.top_products(filters, limit))


@router.get("/category-performance", summary="Category revenue share and AOV")
def category_performance(filters: Filters = Depends(get_filters)) -> JSONResponse:
    return json_response(analytics.category_performance(filters))


@router.get("/low-stock", summary="Inventory alerts plus SQL-calculated health summary")
def low_stock(
    limit: int = Query(8, ge=1, le=100),
    filters: Filters = Depends(get_filters),
) -> JSONResponse:
    return json_response(analytics.low_stock(filters, limit))


@router.get("/customers/top", summary="Customer value leaderboard and CLV segments")
def customer_value(
    limit: int = Query(8, ge=1, le=50),
    filters: Filters = Depends(get_filters),
) -> JSONResponse:
    return json_response(analytics.customer_value(filters, limit))


@router.get("/customers/repeat", summary="Repeat-purchase summary and new vs returning revenue")
def repeat_customers(filters: Filters = Depends(get_filters)) -> JSONResponse:
    return json_response(analytics.repeat_customers(filters))


@router.get("/cancellations", summary="Cancellation/refund analysis with reasons and monthly trend")
def cancellations(filters: Filters = Depends(get_filters)) -> JSONResponse:
    return json_response(analytics.cancellations(filters))


@router.get("/declining-products", summary="Products down vs. the previous 30-day window")
def declining_products(
    limit: int = Query(5, ge=1, le=50),
    filters: Filters = Depends(get_filters),
) -> JSONResponse:
    return json_response(analytics.declining_products(filters, limit))
