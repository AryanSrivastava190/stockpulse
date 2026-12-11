# StockPulse

**E-commerce sales & inventory analytics where PostgreSQL is the analytics engine.**

StockPulse is a full-stack operational dashboard: a normalized PostgreSQL warehouse,
a read-only FastAPI service, and a React/Tailwind interface. Every KPI, trend,
ranking, cohort and inventory alert is computed in SQL — the browser only formats
the numbers and draws charts.

![StockPulse dashboard](docs/screenshots/desktop-overview.png)

## Status

| Layer | Status |
| --- | --- |
| PostgreSQL schema, indexes, deterministic seed | Verified locally |
| FastAPI analytics API | 15/15 integration tests passing |
| React dashboard | Build and ESLint pass; desktop + mobile verified in Edge |
| Data quality suite | 29/29 validation checks passing |
| Public hosted deployment | **Live** — [dashboard](https://stockpulse-one-flax.vercel.app) · [API health](https://stockpulse-api-prod.onrender.com/api/health) |

The production dashboard is live on Vercel, backed by FastAPI on Render and Neon
PostgreSQL. The hosted database was seeded from the same deterministic dataset
and passes all 29 validation checks; the live dashboard was re-verified in
desktop and mobile Edge sessions.

## What it does

- **Revenue intelligence** — revenue, orders, AOV and active customers vs the
  immediately preceding window; monthly revenue with MoM growth, running totals
  and month-to-date detection; category revenue share.
- **Assortment & inventory** — best sellers ranked by units and revenue;
  28 alert SKUs with days of cover, reorder points and SQL-suggested quantities.
- **Customer behaviour** — repeat rate, repeat revenue share, new vs returning
  revenue, first-purchase cohorts and a CLV-segmented leaderboard.
- **Operations & risk** — cancellation/failure rates with prior-period change,
  reason mix, order-status denominator, monthly trend and declining SKUs.
- **Interactive filters** — date range presets, arbitrary date windows, category
  filtering and URL-synced state; partial current months are labelled.
- **Read-only API** — validated filters, bounded date ranges, connection pooling,
  statement timeouts and numeric JSON (no Decimal-as-string surprises).

## Architecture

```
┌──────────────────────────────┐        ┌───────────────────────────┐
│ React 18 + Vite + Tailwind   │  GET   │ FastAPI (read-only)       │
│ Recharts · URL filter state  │ ─────► │ validation · pooling      │
│ no business math             │        │ JSON shaping              │
└──────────────────────────────┘        └─────────────┬─────────────┘
                                                     │ psycopg 3
                                       ┌─────────────▼─────────────┐
                                       │ PostgreSQL 16             │
                                       │ 15 analytics SQL files    │
                                       │ CTEs · window functions   │
                                       │ FILTER · EXISTS · RANK    │
                                       └───────────────────────────┘
```

The backend service layer is intentionally thin: `backend/app/services/analytics.py`
maps each endpoint to one or more named `.sql` files. There is no ORM and no
client-side aggregation of metrics.

## Dataset

The deterministic seed (`scripts/generate_seed.py` → `sql/03_seed.sql`) models a
two-year store with tenure-aware customers, seasonality, category price bands,
cancellation reasons, refunds and an inventory snapshot based on trailing sales.

| Metric | Value |
| --- | ---: |
| Data window | 2024-12-01 → 2026-12-09 |
| Categories | 8 |
| Products | 128 |
| Customers | 650 (552 with completed orders) |
| Orders | 5,000 (4,566 completed) |
| Order items | 12,063 |
| Completed merchandise revenue | $1,196,634.61 |
| Completed units | 17,194 |
| Average order value | $262.08 |
| Cancelled / refunded orders | 251 / 81 |
| Repeat buyers (2+ completed orders) | 358 · 64.9% of active customers |
| Inventory alerts | 28 (10 out, 10 critical, 8 low) |

Full-window revenue reconciles exactly across the KPI, monthly trend, category,
and new-vs-returning queries. See `sql/04_validation.sql` for all 29 assertions.

![Operations and risk section](docs/screenshots/desktop-operations.png)

## Quick start

Prerequisites: Python 3.10+ and Node 20+. PostgreSQL 14+ is required; either use
a local installation or the bundled embedded-Postgres helper (installed with the
dev requirements).

### 1. Install Python dependencies

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
pip install -r backend/requirements-dev.txt
```

On macOS/Linux: `python3 -m venv .venv && source .venv/bin/activate`.

### 2. Start a database and seed it

Option A — embedded, no system install (uses `pgserver`, dev only):

```powershell
python scripts/dev_db.py --seed
```

This keeps PostgreSQL running in the foreground and prints connection strings
for `stockpulse` and `stockpulse_test`. Leave it running in this terminal.
Press `Ctrl+C` to stop it.

Option B — any PostgreSQL instance:

```powershell
createdb stockpulse
python scripts/seed_database.py --dsn "postgresql://user:pass@localhost:5432/stockpulse"
```

The loader runs `01_schema.sql` (destructive), `02_indexes.sql` and
`03_seed.sql`. To regenerate the seed file itself:

```powershell
python scripts/generate_seed.py
```

### 3. Configure and start the API

```powershell
Copy-Item backend\.env.example backend\.env
# edit backend/.env: DATABASE_URL=<the stockpulse URI from step 2>
cd backend
..\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

Health check: <http://localhost:8000/api/health> · Swagger UI:
<http://localhost:8000/docs>

### 4. Start the dashboard

```powershell
cd frontend
npm install
npm run dev
```

Open <http://127.0.0.1:5173>. The frontend defaults to `http://localhost:8000`;
set `VITE_API_URL` in `frontend/.env` for a different API origin.

### 5. Run tests and validation

```powershell
$env:TEST_DATABASE_URL="postgresql://postgres:@127.0.0.1:63898/stockpulse_test"
Push-Location backend
..\.venv\Scripts\python.exe -m pytest -q
Pop-Location

..\.venv\Scripts\python.exe -m ruff check backend scripts
psql $env:DATABASE_URL -f sql/04_validation.sql
```

On macOS/Linux, use `TEST_DATABASE_URL=... pytest -q` from `backend/`.

![Products and inventory](docs/screenshots/desktop-products.png)

## API

All analytics endpoints accept `start`, `end` (inclusive, ISO dates) and optional
`category_id`; invalid ranges return `400`, unknown categories `404`, malformed
parameters `422`. Date ranges are capped at five years, and the response contains
real JSON numbers.

| Method | Endpoint | Returns |
| --- | --- | --- |
| GET | `/api/health` | API + database round-trip latency |
| GET | `/api/meta` | Categories, data window, defaults, dataset totals |
| GET | `/api/analytics/kpis` | Revenue, orders, AOV, active customers + prior period |
| GET | `/api/analytics/revenue-trend` | Monthly revenue, MoM growth, running total, MTD flag |
| GET | `/api/analytics/top-products?limit=8` | Unit ranking with revenue rank and share |
| GET | `/api/analytics/category-performance` | Category revenue share and AOV |
| GET | `/api/analytics/low-stock?limit=7` | Alert rows + health summary |
| GET | `/api/analytics/customers/top?limit=7` | Customer value leaderboard and segments |
| GET | `/api/analytics/customers/repeat` | Repeat summary + new/returning monthly revenue |
| GET | `/api/analytics/cancellations` | Summary, status mix, reasons, monthly rate |
| GET | `/api/analytics/declining-products?limit=5` | Trailing 30d vs previous 30d declines |

Example:

```bash
curl "http://localhost:8000/api/analytics/kpis?start=2025-12-10&end=2026-12-09"
```

### Metric definitions

- **Revenue** = `SUM(order_items.line_total)` for `orders.status = 'completed'`.
- **Total orders** = every order placed in the window, regardless of status.
- **AOV** = completed revenue ÷ completed orders.
- **Active customers** = distinct customers with a completed order in the window.
- **Cancellation rate** = cancelled orders ÷ all orders in the window.
- **Previous period** = contiguous window of equal length immediately before.
- **Repeat customer** = 2+ completed orders inside the selected window.
- **New revenue** = revenue from a customer whose first completed purchase
  (within the active category filter) falls in that month.

## SQL design notes

- Canonical analytics live in `backend/app/sql/` (15 files). They use CTEs,
  joins, `FILTER` aggregates, `EXISTS`, `LAG`, `RANK`, `SUM() OVER`, generated
  month grids with `generate_series`, and `CASE` segmentation.
- Date windows are anchored with explicit `AT TIME ZONE 'UTC'` expressions so
  results do not depend on the database session timezone.
- Category filters are applied correctly for both line-level metrics (join to
  products) and order-level metrics (`EXISTS` against qualifying line items).
- The monthly trend scans one extra month before the visible window so the first
  displayed month still gets a real `LAG()` baseline. `is_partial` marks a
  month-to-date bucket when the selected end date is mid-month.
- `revenue_trend` computes `active_customers` and `avg_order_value` per month so
  KPI sparklines are also driven by SQL, not client math.
- The order lifecycle is constrained in the schema: cancelled/refunded orders
  must have `cancelled_at` and a reason; other statuses must not. Order totals
  and line totals are constrained in the database.
- Indexes target the actual access paths: date-window status scans, completed
  customer history, a partial index for the sparse failed-order slice, product
  rollups and inventory levels. See `sql/02_indexes.sql` and
  [docs/performance.md](docs/performance.md).

More detail: [docs/schema.md](docs/schema.md) ·
[docs/queries.md](docs/queries.md) ·
[docs/performance.md](docs/performance.md).

## Deployment

### Database (Neon, Supabase, Render PostgreSQL, or any managed Postgres)

The live deployment uses Neon PostgreSQL. To reproduce it:

1. Create an empty PostgreSQL database.
2. Apply `sql/01_schema.sql`, `sql/02_indexes.sql`, `sql/03_seed.sql` in order.
3. Use the pooled connection string for the API and the direct/unpooled string
   for schema/seed operations. Keep SSL enabled (`sslmode=require`).
4. Set the pooled URL as `DATABASE_URL` on the API service.

The production database currently reports **29/29** checks passing from
`sql/04_validation.sql`.

### API (Render blueprint included)

The live API is the Render service **`stockpulse-api-prod`**:

- API: <https://stockpulse-api-prod.onrender.com>
- Health: <https://stockpulse-api-prod.onrender.com/api/health>
- Swagger UI: <https://stockpulse-api-prod.onrender.com/docs>

`render.yaml` provides the equivalent Python service rooted at `backend` with
health check `/api/health`. Set the secret environment variables:

```
DATABASE_URL=postgresql://...   # pooled managed Postgres URL
CORS_ORIGINS=https://stockpulse-one-flax.vercel.app
```

Alternatively build `backend/Dockerfile` and deploy it anywhere that runs
containers.

### Frontend (Vercel, Netlify, etc.)

The live dashboard is <https://stockpulse-one-flax.vercel.app>, hosted on Vercel.

- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_URL=https://stockpulse-api-prod.onrender.com`

`CORS_ORIGINS` on the API allows the Vercel production origin plus local
development origins. Verify `/api/health` and the dashboard after any redeploy.

The Render service uses the free plan, so the API may spin down after inactivity;
the first request after a quiet period can take up to a minute. The dashboard's
retry action recovers without a page reload.

## Project structure

```
backend/
  app/
    config.py db.py filters.py responses.py main.py
    routers/            health, meta, analytics
    services/analytics.py
    sql/                15 canonical analytics queries
  tests/                15 integration tests against real PostgreSQL
frontend/
  src/
    App.jsx
    components/         KPI cards, charts, tables, filters, shell
    lib/                API client, filter/URL state, formatting, palette
sql/
  01_schema.sql         6-table normalized model + constraints
  02_indexes.sql        analytics access-path indexes
  03_seed.sql           generated deterministic dataset
  04_validation.sql     29 data-quality / reconciliation checks
scripts/
  generate_seed.py      deterministic data generator
  seed_database.py      schema + seed loader
  dev_db.py             embedded PostgreSQL for local development
docs/
  schema.md queries.md performance.md
  screenshots/
render.yaml
```

## Limitations

- Data is synthetic and deterministic; it models realistic behaviour, not a real
  merchant's transactions.
- Inventory is a single current snapshot per product, not a movement ledger.
- The API is read-only and unauthenticated by design for this analytics demo.
- This is a portfolio/analytics project, not a production commerce system.

## Verification summary

- `pytest`: 15 passed against the seeded `stockpulse_test` database.
- `ruff`: clean (`ruff check backend scripts`).
- `eslint`: clean.
- `vite build`: successful production build.
- `sql/04_validation.sql`: 29/29 PASS.
- Browser checks: zero console errors, all dashboard API calls succeed, no
  horizontal page overflow at 1600px or 390px, filters and URL state verified.
- Hosted deployment: Neon seed validated 29/29, every API endpoint returned 200,
  and the live Vercel dashboard passed desktop/mobile checks with working filters.
- Screenshots in `docs/screenshots/` were captured from the running app.
