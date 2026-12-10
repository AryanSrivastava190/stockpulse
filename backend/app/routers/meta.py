"""Filter metadata and dataset facts for the dashboard shell."""
from __future__ import annotations

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from ..responses import json_response
from ..services import analytics

router = APIRouter(tags=["meta"])


@router.get("/meta", summary="Categories, data window, defaults and dataset totals")
def meta() -> JSONResponse:
    return json_response(analytics.meta())
