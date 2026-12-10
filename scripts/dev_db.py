#!/usr/bin/env python3
"""Start an embedded PostgreSQL server for local StockPulse development.

This is a convenience wrapper around the `pgserver` package. It keeps the
server in the foreground so Ctrl+C stops it. For production, point
DATABASE_URL at Neon, Supabase, Render, or any managed PostgreSQL instance.

Usage:
    python scripts/dev_db.py --seed      # first run: create + seed both DBs
    python scripts/dev_db.py             # subsequent runs: start only
    python scripts/dev_db.py --seed --pgdata .pgdata

The script prints the stockpulse and stockpulse_test connection strings.
Copy the stockpulse URI into backend/.env as DATABASE_URL and the test URI into
TEST_DATABASE_URL when running pytest.
"""
from __future__ import annotations

import argparse
import sys
import time
from pathlib import Path

try:
    import psycopg
    from psycopg import sql
except ImportError:  # pragma: no cover
    sys.exit("psycopg is required: pip install 'psycopg[binary]'")

try:
    import pgserver
except ImportError:  # pragma: no cover
    sys.exit("pgserver is required for the dev database: pip install pgserver")

ROOT = Path(__file__).resolve().parents[1]
SQL_DIR = ROOT / "sql"
DATABASES = ("stockpulse", "stockpulse_test")


def ensure_database(admin_uri: str, name: str) -> None:
    with psycopg.connect(admin_uri, autocommit=True) as conn:
        exists = conn.execute(
            "SELECT 1 FROM pg_database WHERE datname = %s", (name,)
        ).fetchone()
        if not exists:
            conn.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(name)))
            print(f"created database {name}")


def seed_database(dsn: str) -> None:
    files = [
        SQL_DIR / "01_schema.sql",
        SQL_DIR / "02_indexes.sql",
        SQL_DIR / "03_seed.sql",
    ]
    with psycopg.connect(dsn, autocommit=False) as conn:
        for path in files:
            if not path.exists():
                sys.exit(f"Missing SQL file: {path}")
            print(f"  -> {path.name}")
            conn.execute(path.read_text(encoding="utf-8"))
            conn.commit()


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--pgdata",
        default=str(ROOT / ".pgdata"),
        help="PostgreSQL data directory (default: .pgdata in repo root)",
    )
    parser.add_argument(
        "--seed",
        action="store_true",
        help="destructively load schema, indexes and the deterministic seed",
    )
    parser.add_argument(
        "--databases",
        default=",".join(DATABASES),
        help="comma-separated databases to create",
    )
    args = parser.parse_args()

    server = pgserver.get_server(args.pgdata)
    admin_uri = server.get_uri()
    print("Embedded PostgreSQL is running. Connection strings:")

    names = [name.strip() for name in args.databases.split(",") if name.strip()]
    for name in names:
        ensure_database(admin_uri, name)
        dsn = server.get_uri(database=name)
        print(f"\n{name}:")
        print(f"  {dsn}")
        if args.seed:
            print("  seeding ...")
            seed_database(dsn)

    print("\nSuggested environment:")
    print(f"  DATABASE_URL={server.get_uri(database=names[0])}")
    if len(names) > 1:
        print(f"  TEST_DATABASE_URL={server.get_uri(database=names[1])}")
    print("\nCtrl+C stops the embedded server.")

    try:
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nStopping embedded PostgreSQL ...")


if __name__ == "__main__":
    main()
