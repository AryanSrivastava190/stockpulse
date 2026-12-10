"""Environment-driven configuration. Secrets never have defaults."""
from __future__ import annotations

import os
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parents[1]
ROOT_DIR = BACKEND_DIR.parent

load_dotenv(BACKEND_DIR / ".env")
load_dotenv(ROOT_DIR / ".env")


class ConfigurationError(RuntimeError):
    """Raised when required environment is missing or invalid."""


@dataclass(frozen=True)
class Settings:
    database_url: str
    cors_origins: tuple[str, ...]
    pool_min_size: int
    pool_max_size: int

    @property
    def safe_database_label(self) -> str:
        """A host-only label for logs. Never includes credentials."""
        try:
            from urllib.parse import urlparse

            host = urlparse(self.database_url).hostname or "unknown"
            return f"postgres@{host}"
        except Exception:
            return "postgres"


def _int_env(name: str, default: int) -> int:
    raw = os.getenv(name, str(default)).strip()
    try:
        value = int(raw)
    except ValueError as exc:
        raise ConfigurationError(f"{name} must be an integer") from exc
    if value < 1:
        raise ConfigurationError(f"{name} must be positive")
    return value


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    database_url = os.getenv("DATABASE_URL", "").strip()
    if not database_url:
        raise ConfigurationError(
            "DATABASE_URL is not set. Copy backend/.env.example to backend/.env "
            "and point it at PostgreSQL (local, Neon, Supabase, Render, ...)."
        )
    if database_url.startswith("postgres://"):
        database_url = database_url.replace("postgres://", "postgresql://", 1)

    default_origins = "http://localhost:5173,http://127.0.0.1:5173"
    origins = tuple(
        origin.strip().rstrip("/")
        for origin in os.getenv("CORS_ORIGINS", default_origins).split(",")
        if origin.strip()
    )
    if not origins:
        raise ConfigurationError("CORS_ORIGINS must contain at least one origin")

    pool_min = _int_env("DB_POOL_MIN", 1)
    pool_max = _int_env("DB_POOL_MAX", 5)
    if pool_min > pool_max:
        raise ConfigurationError("DB_POOL_MIN cannot exceed DB_POOL_MAX")

    return Settings(
        database_url=database_url,
        cors_origins=origins,
        pool_min_size=pool_min,
        pool_max_size=pool_max,
    )
