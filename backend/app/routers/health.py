"""Liveness/readiness probe with a real database round-trip."""
from __future__ import annotations

import time
from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse

from ..db import get_pool
from ..responses import json_response

router = APIRouter(tags=["health"])


@router.get("/health", summary="API and PostgreSQL health")
def health() -> JSONResponse:
    started = time.perf_counter()
    try:
        with get_pool().connection(timeout=5) as conn:
            conn.execute("SELECT 1").fetchone()
    except Exception as exc:
        raise HTTPException(status_code=503, detail="Database connection failed") from exc
    latency_ms = round((time.perf_counter() - started) * 1000, 2)
    return json_response(
        {
            "status": "ok",
            "database": "connected",
            "latency_ms": latency_ms,
            "service": "stockpulse-api",
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }
    )
