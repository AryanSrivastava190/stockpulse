"""Integration test bootstrap.

Tests run against a real, seeded PostgreSQL database. Set TEST_DATABASE_URL to
a disposable database; the suite is read-only, but it must never point at the
production database.
"""
from __future__ import annotations

import os

import pytest

TEST_DSN = os.getenv("TEST_DATABASE_URL")
if not TEST_DSN:
    raise pytest.UsageError(
        "TEST_DATABASE_URL is required. Example:\n"
        "  $env:TEST_DATABASE_URL='postgresql://postgres:postgres@localhost:5432/stockpulse_test'\n"
        "Seed it first with scripts/seed_database.py."
    )

# Must be set before app.config is imported.
os.environ["DATABASE_URL"] = TEST_DSN

from app.db import close_pool
from app.main import app
from fastapi.testclient import TestClient


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as test_client:
        response = test_client.get("/api/health")
        assert response.status_code == 200, response.text
        yield test_client
    close_pool()


@pytest.fixture(scope="session")
def meta(client) -> dict:
    response = client.get("/api/meta")
    assert response.status_code == 200
    return response.json()


@pytest.fixture(scope="session")
def full_range(meta) -> dict:
    return {"start": meta["min_order_date"], "end": meta["max_order_date"]}
