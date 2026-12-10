"""PostgreSQL connection pool and safe query helpers."""
from __future__ import annotations

import logging
import threading
from functools import lru_cache
from pathlib import Path
from typing import Any

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from .config import get_settings

logger = logging.getLogger(__name__)
SQL_DIR = Path(__file__).resolve().parent / "sql"

_pool: ConnectionPool | None = None
_pool_lock = threading.Lock()


def _configure_connection(conn: psycopg.Connection) -> None:
    # Guard analysis endpoints against pathological scans. Timezone-independent
    # date math lives in SQL via "AT TIME ZONE 'UTC'".
    conn.execute("SET statement_timeout = '20s'")


def get_pool() -> ConnectionPool:
    """Lazily create a pool so import-time errors cannot crash a cold start."""
    global _pool
    if _pool is None:
        with _pool_lock:
            if _pool is None:
                settings = get_settings()
                logger.info("Opening PostgreSQL pool to %s", settings.safe_database_label)
                _pool = ConnectionPool(
                    conninfo=settings.database_url,
                    min_size=settings.pool_min_size,
                    max_size=settings.pool_max_size,
                    timeout=10,
                    kwargs={
                        "autocommit": True,
                        "row_factory": dict_row,
                        "prepare_threshold": None,  # works through pgbouncer-style poolers
                        "connect_timeout": 10,
                    },
                    configure=_configure_connection,
                    name="stockpulse",
                )
    return _pool


def close_pool() -> None:
    global _pool
    with _pool_lock:
        if _pool is not None:
            _pool.close()
            _pool = None


@lru_cache(maxsize=32)
def load_sql(filename: str) -> str:
    if not filename.endswith(".sql") or "/" in filename or "\\" in filename:
        raise ValueError("Invalid SQL filename")
    path = SQL_DIR / filename
    if not path.is_file():
        raise FileNotFoundError(f"Missing SQL file: {filename}")
    return path.read_text(encoding="utf-8")


def fetch_one(filename: str, params: dict[str, Any] | None = None) -> dict[str, Any] | None:
    with get_pool().connection() as conn:
        row = conn.execute(load_sql(filename), params).fetchone()
    return row


def fetch_all(filename: str, params: dict[str, Any] | None = None) -> list[dict[str, Any]]:
    with get_pool().connection() as conn:
        return conn.execute(load_sql(filename), params).fetchall()


def fetch_many(queries: list[tuple[str, dict[str, Any]]]) -> list[list[dict[str, Any]]]:
    """Run several SQL files on one checked-out connection.

    Used by composite endpoints (inventory, cancellations) so their cards are
    internally consistent and only one TLS handshake is paid for.
    """
    with get_pool().connection() as conn:
        return [
            conn.execute(load_sql(filename), params).fetchall()
            for filename, params in queries
        ]
