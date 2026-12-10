"""Shared date/category filter validation used by every analytics endpoint."""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, timedelta
from typing import Any

from fastapi import HTTPException, Query

from .db import get_pool

MAX_RANGE_DAYS = 366 * 5


@dataclass(frozen=True)
class Filters:
    start: date
    end: date
    category_id: int | None

    @property
    def range_days(self) -> int:
        return (self.end - self.start).days + 1

    def sql_params(self) -> dict[str, Any]:
        return {
            "start": self.start,
            "end": self.end,
            "category_id": self.category_id,
        }


def _one_year_before(value: date) -> date:
    try:
        return value.replace(year=value.year - 1) + timedelta(days=1)
    except ValueError:  # 29 February
        return value.replace(year=value.year - 1, month=2, day=28) + timedelta(days=2)


def _max_order_date() -> date | None:
    with get_pool().connection() as conn:
        row = conn.execute("SELECT MAX(placed_at)::date AS max_date FROM orders").fetchone()
    return row["max_date"] if row else None


def _category_exists(category_id: int) -> bool:
    with get_pool().connection() as conn:
        row = conn.execute("SELECT 1 AS ok FROM categories WHERE id = %s", (category_id,)).fetchone()
    return row is not None


def get_filters(
    start: date | None = Query(
        None,
        description="Inclusive start date (YYYY-MM-DD). Defaults to the trailing 12 months.",
    ),
    end: date | None = Query(
        None,
        description="Inclusive end date (YYYY-MM-DD). Defaults to the latest order date.",
    ),
    category_id: int | None = Query(
        None, ge=1, description="Optional category filter. Omit for all categories."
    ),
) -> Filters:
    resolved_end = end or _max_order_date()
    if resolved_end is None:
        raise HTTPException(status_code=503, detail="No order data is available yet.")

    resolved_start = start or _one_year_before(resolved_end)

    if resolved_start > resolved_end:
        raise HTTPException(status_code=400, detail="start must be on or before end")

    if (resolved_end - resolved_start).days + 1 > MAX_RANGE_DAYS:
        raise HTTPException(
            status_code=400,
            detail=f"Date range cannot exceed {MAX_RANGE_DAYS} days",
        )

    if category_id is not None and not _category_exists(category_id):
        raise HTTPException(status_code=404, detail=f"Category {category_id} does not exist")

    return Filters(start=resolved_start, end=resolved_end, category_id=category_id)
