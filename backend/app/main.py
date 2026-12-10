"""StockPulse API - FastAPI + PostgreSQL analytics service."""
from __future__ import annotations

import logging
from contextlib import asynccontextmanager

import psycopg
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from .config import get_settings
from .db import close_pool
from .routers import analytics, health, meta

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("stockpulse")

settings = get_settings()


@asynccontextmanager
async def lifespan(_: FastAPI):
    logger.info("StockPulse API starting (database=%s)", settings.safe_database_label)
    yield
    close_pool()
    logger.info("StockPulse API stopped")


app = FastAPI(
    title="StockPulse Analytics API",
    version="1.0.0",
    description=(
        "E-commerce sales and inventory analytics. Every metric is computed by "
        "PostgreSQL; the API only validates filters and shapes SQL result sets."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=list(settings.cors_origins),
    allow_credentials=False,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)

app.include_router(health.router, prefix="/api")
app.include_router(meta.router, prefix="/api")
app.include_router(analytics.router, prefix="/api")


@app.get("/", include_in_schema=False)
def root() -> dict:
    return {
        "service": "StockPulse Analytics API",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/api/health",
    }


@app.exception_handler(psycopg.Error)
async def database_error_handler(request: Request, exc: psycopg.Error) -> JSONResponse:
    logger.exception("PostgreSQL error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=503,
        content={"detail": "The analytics database is temporarily unavailable."},
    )


@app.exception_handler(Exception)
async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected error occurred. Please try again."},
    )
