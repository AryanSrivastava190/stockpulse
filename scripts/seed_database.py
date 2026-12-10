#!/usr/bin/env python3
"""Load the StockPulse schema + deterministic seed into PostgreSQL.

Usage:
    python scripts/seed_database.py --dsn "postgresql://user:pass@host/db"
    DATABASE_URL=postgresql://... python scripts/seed_database.py
    python scripts/seed_database.py --dsn ... --schema-only

The SQL files are executed in order. The schema file is destructive by design:
it drops and recreates the StockPulse tables, so only run it against a
dedicated analytics database.
"""
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

try:
    import psycopg
except ImportError:  # pragma: no cover
    sys.exit("psycopg is required: pip install 'psycopg[binary]'")


ROOT = Path(__file__).resolve().parents[1]
SQL_DIR = ROOT / "sql"


def run_file(conn: psycopg.Connection, path: Path) -> None:
    print(f"-> {path.name} ...", flush=True)
    sql = path.read_text(encoding="utf-8")
    with conn.cursor() as cur:
        cur.execute(sql)
    conn.commit()


def print_counts(conn: psycopg.Connection) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT 'categories', COUNT(*) FROM categories
            UNION ALL SELECT 'products', COUNT(*) FROM products
            UNION ALL SELECT 'customers', COUNT(*) FROM customers
            UNION ALL SELECT 'orders', COUNT(*) FROM orders
            UNION ALL SELECT 'order_items', COUNT(*) FROM order_items
            UNION ALL SELECT 'inventory', COUNT(*) FROM inventory
            """
        )
        rows = cur.fetchall()
    print("\nLoaded row counts:")
    for name, count in rows:
        print(f"  {name:<14} {count:>8,}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dsn", default=os.getenv("DATABASE_URL"), help="PostgreSQL connection string")
    parser.add_argument("--schema-only", action="store_true", help="load schema + indexes only")
    parser.add_argument("--seed-only", action="store_true", help="load seed only (tables must exist)")
    parser.add_argument("--no-indexes", action="store_true", help="skip the index migration")
    args = parser.parse_args()

    if not args.dsn:
        sys.exit("Missing --dsn (or DATABASE_URL). Refusing to guess a database.")

    files = []
    if not args.seed_only:
        files.append(SQL_DIR / "01_schema.sql")
        if not args.no_indexes:
            files.append(SQL_DIR / "02_indexes.sql")
    if not args.schema_only:
        files.append(SQL_DIR / "03_seed.sql")
    for path in files:
        if not path.exists():
            sys.exit(f"Missing SQL file: {path}. Run scripts/generate_seed.py first.")

    print("Connecting to PostgreSQL ...")
    with psycopg.connect(args.dsn, autocommit=False) as conn:
        for path in files:
            run_file(conn, path)
        print_counts(conn)
    print("\nSeed complete.")


if __name__ == "__main__":
    main()
