import { useEffect, useState } from 'react'
import { AlertTriangle, RefreshCw, ServerCrash } from 'lucide-react'
import Sidebar from './components/Sidebar'
import Header from './components/Header'
import FilterBar from './components/FilterBar'
import KpiCards from './components/KpiCards'
import SectionIntro from './components/SectionIntro'
import RevenueChart from './components/RevenueChart'
import CategoryCard from './components/CategoryCard'
import TopProductsTable from './components/TopProductsTable'
import InventoryCard from './components/InventoryCard'
import RetentionCard from './components/RetentionCard'
import CustomerTable from './components/CustomerTable'
import CancellationCard from './components/CancellationCard'
import DecliningTable from './components/DecliningTable'
import Footer from './components/Footer'
import DashboardSkeleton from './components/DashboardSkeleton'
import { API_BASE, loadDashboard, loadMeta } from './lib/api'
import {
  defaultFilters,
  filtersFromUrl,
  filtersToUrl,
} from './lib/filters'
import { formatDateRange } from './lib/format'

function sanitizeFilters(candidate, meta) {
  if (!candidate || !meta) return candidate
  const next = { ...candidate }
  const categoryId = Number(next.categoryId)
  next.categoryId = meta.categories.some((category) => category.id === categoryId)
    ? categoryId
    : null

  if (!next.start) next.start = meta.default_start
  if (!next.end) next.end = meta.default_end
  if (next.start < meta.min_order_date) next.start = meta.min_order_date
  if (next.end < meta.min_order_date) next.end = meta.min_order_date
  if (next.start > meta.default_end) next.start = meta.default_end
  if (next.end > meta.default_end) next.end = meta.default_end
  if (next.start > next.end) next.start = next.end
  return next
}

function ErrorBanner({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="mb-4 flex flex-wrap items-center gap-2.5 rounded-xl border border-brick/20 bg-brick-soft px-4 py-3 text-[11px] text-brick"
    >
      <AlertTriangle size={14} className="shrink-0" />
      <span className="flex-1 leading-relaxed">{message}</span>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 rounded-lg border border-brick/20 bg-paper/60 px-2.5 py-1.5 text-[10px] font-semibold transition hover:bg-paper"
      >
        <RefreshCw size={11} /> Retry query
      </button>
    </div>
  )
}

function QueryErrorPanel({ message, onRetry }) {
  return (
    <div className="mt-6 rounded-2xl border border-brick/20 bg-paper p-8 text-center shadow-card">
      <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-brick-soft text-brick">
        <ServerCrash size={19} />
      </span>
      <h2 className="mt-4 font-display text-xl font-semibold">Analytics query failed</h2>
      <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-ink-mute">{message}</p>
      <button type="button" onClick={onRetry} className="btn btn-dark mt-5">
        <RefreshCw size={13} /> Retry
      </button>
    </div>
  )
}

function MetaErrorScreen({ message, onRetry }) {
  return (
    <div className="flex min-h-[85vh] items-center justify-center px-2">
      <div className="card max-w-lg p-8 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brick-soft text-brick">
          <ServerCrash size={21} />
        </span>
        <p className="eyebrow mt-5">Metadata unreachable</p>
        <h1 className="mt-2 font-display text-2xl font-semibold tracking-tight">
          The analytics API is not responding.
        </h1>
        <p className="mt-3 text-xs leading-relaxed text-ink-mute">
          {message ||
            'Start the FastAPI server, confirm PostgreSQL is running, then retry.'}
        </p>
        <p className="mt-3 rounded-lg bg-sand-100 px-3 py-2 text-[10px] text-ink-soft">
          Expected API · {`${API_BASE || window.location.origin}/api/health`}
        </p>
        <button type="button" onClick={onRetry} className="btn btn-dark mt-5">
          <RefreshCw size={13} /> Retry connection
        </button>
      </div>
    </div>
  )
}

export default function App() {
  const [meta, setMeta] = useState(null)
  const [metaError, setMetaError] = useState(null)
  const [metaKey, setMetaKey] = useState(0)
  const [filters, setFilters] = useState(null)
  const [payload, setPayload] = useState(null)
  const [fetchError, setFetchError] = useState(null)
  const [isFetching, setIsFetching] = useState(false)
  const [lastUpdated, setLastUpdated] = useState(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    setMetaError(null)
    loadMeta({ signal: controller.signal })
      .then((result) => {
        setMeta(result)
        setFilters(
          sanitizeFilters(filtersFromUrl(window.location.search, result), result),
        )
      })
      .catch((error) => {
        if (error.name === 'AbortError') return
        setMetaError(error.message || 'Could not load dashboard metadata.')
      })
    return () => controller.abort()
  }, [metaKey])

  useEffect(() => {
    if (!meta || !filters) return undefined
    const controller = new AbortController()
    setIsFetching(true)
    const timer = window.setTimeout(() => {
      loadDashboard(filters, { signal: controller.signal })
        .then((result) => {
          setPayload(result)
          setFetchError(null)
          setLastUpdated(new Date())
          setIsFetching(false)
        })
        .catch((error) => {
          if (error.name === 'AbortError') return
          setFetchError(error.message || 'The analytics API returned an error.')
          setIsFetching(false)
        })
    }, 180)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [meta, filters, refreshKey])

  useEffect(() => {
    if (!meta || !filters) return
    const url = `${window.location.pathname}${filtersToUrl(filters)}${window.location.hash}`
    window.history.replaceState(null, '', url)
  }, [meta, filters])

  useEffect(() => {
    if (!meta) return undefined
    const onPopState = () => {
      setFilters(
        sanitizeFilters(filtersFromUrl(window.location.search, meta), meta),
      )
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [meta])

  const updateFilters = (patch) => {
    setFilters((current) => {
      if (!current || !meta) return current
      const next = { ...current, ...patch }
      if ('start' in patch && next.start > next.end) next.end = patch.start
      if ('end' in patch && next.end < next.start) next.start = patch.end
      return sanitizeFilters(next, meta)
    })
  }

  const handleReset = () => {
    if (meta) setFilters(defaultFilters(meta))
  }

  const handleRefresh = () => {
    setRefreshKey((value) => value + 1)
  }

  const handleRetryMeta = () => {
    setMetaKey((value) => value + 1)
  }

  const selectedCategory =
    meta?.categories.find((category) => category.id === filters?.categoryId)?.name ?? null

  return (
    <div className="min-h-screen">
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        health={payload?.health}
        meta={meta}
        ready={Boolean(payload)}
      />

      <div className="lg:pl-[272px]">
        <main className="mx-auto w-full max-w-[1500px] px-4 pb-12 pt-5 sm:px-6 lg:px-8">
          {metaError ? (
            <MetaErrorScreen message={metaError} onRetry={handleRetryMeta} />
          ) : (
            <>
              {meta ? (
                <Header
                  meta={meta}
                  health={payload?.health}
                  onOpenSidebar={() => setSidebarOpen(true)}
                />
              ) : null}

              {meta && filters ? (
                <FilterBar
                  meta={meta}
                  filters={filters}
                  onFiltersChange={updateFilters}
                  onReset={handleReset}
                  onRefresh={handleRefresh}
                  isRefreshing={isFetching}
                  lastUpdated={lastUpdated}
                  rangeError={null}
                />
              ) : null}

              {!meta ? (
                <DashboardSkeleton />
              ) : !payload ? (
                fetchError ? (
                  <QueryErrorPanel message={fetchError} onRetry={handleRefresh} />
                ) : (
                  <DashboardSkeleton withHeader={false} />
                )
              ) : (
                <div className="animate-rise">
                  {fetchError ? (
                    <div className="mt-6">
                      <ErrorBanner message={fetchError} onRetry={handleRefresh} />
                    </div>
                  ) : null}

                  {filters ? (
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="chip bg-paper text-ink-soft shadow-card">
                          {formatDateRange(filters.start, filters.end)}
                        </span>
                        {selectedCategory ? (
                          <span className="chip bg-meadow-soft text-meadow">
                            {selectedCategory}
                          </span>
                        ) : null}
                      </div>
                      <span className="text-[10px] text-ink-mute">
                        Merchandise revenue from completed orders · aggregated in PostgreSQL
                      </span>
                    </div>
                  ) : null}

                  <div className="mt-4">
                    <KpiCards
                      kpis={payload.kpis}
                      trend={payload.trend}
                      meta={meta}
                      loading={isFetching && !payload}
                    />
                  </div>

                  <SectionIntro
                    index="01"
                    id="revenue"
                    title="Revenue & mix"
                    description="Monthly momentum, growth and category share from one SQL window."
                  />
                  <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
                    <div className="xl:col-span-8">
                      <RevenueChart kpis={payload.kpis} trend={payload.trend} />
                    </div>
                    <div className="xl:col-span-4">
                      <CategoryCard
                        rows={payload.categories}
                        totalRevenue={payload.kpis?.revenue}
                        activeCategory={filters?.categoryId}
                        onSelectCategory={(categoryId) =>
                          updateFilters({ categoryId })
                        }
                      />
                    </div>
                  </div>

                  <SectionIntro
                    index="02"
                    id="products"
                    title="Assortment & stock"
                    description="Unit leaders and replenishment risk from line-item velocity."
                  />
                  <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
                    <div className="xl:col-span-7">
                      <TopProductsTable rows={payload.topProducts} />
                    </div>
                    <div
                      id="inventory"
                      data-section="inventory"
                      className="scroll-mt-28 xl:col-span-5"
                    >
                      <InventoryCard data={payload.inventory} />
                    </div>
                  </div>

                  <SectionIntro
                    index="03"
                    id="customers"
                    title="Customer behaviour"
                    description="First-purchase cohorts, repeat revenue and lifetime value."
                  />
                  <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
                    <div className="xl:col-span-5">
                      <RetentionCard data={payload.repeat} />
                    </div>
                    <div className="xl:col-span-7">
                      <CustomerTable rows={payload.customers} />
                    </div>
                  </div>

                  <SectionIntro
                    index="04"
                    id="operations"
                    title="Operations & risk"
                    description="Cancellation leakage, reason mix and softening SKUs with prior-period context."
                  />
                  <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
                    <div className="xl:col-span-7">
                      <CancellationCard data={payload.cancellations} />
                    </div>
                    <div className="xl:col-span-5">
                      <DecliningTable rows={payload.declining} />
                    </div>
                  </div>

                  <Footer />
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  )
}
