"""JSON response helpers.

Pydantic v2's JSON serializer renders NUMERIC/Decimal values as strings. Chart
clients need real JSON numbers, so responses are encoded explicitly with
FastAPI's jsonable_encoder (Decimal -> float, dates -> ISO 8601).
"""
from __future__ import annotations

from typing import Any

from fastapi.encoders import jsonable_encoder
from fastapi.responses import JSONResponse


def json_response(data: Any, status_code: int = 200) -> JSONResponse:
    return JSONResponse(
        content=jsonable_encoder(data),
        status_code=status_code,
        headers={"Cache-Control": "no-store"},
    )
