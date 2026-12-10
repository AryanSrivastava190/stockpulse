import {
  CalendarDays,
  ChevronDown,
  AlertTriangle,
  RefreshCw,
  RotateCcw,
  Shapes,
} from 'lucide-react'
import { PRESETS, activePreset, presetStart } from '../lib/filters'
import { formatRefreshTime } from '../lib/format'

export default function FilterBar({
  meta,
  filters,
  onFiltersChange,
  onReset,
  onRefresh,
  isRefreshing,
  lastUpdated,
  rangeError,
}) {
  if (!meta || !filters) return null
  const selectedPreset = activePreset(filters, meta)
  const categoryName =
    meta.categories.find((category) => category.id === filters.categoryId)?.name ?? null

  return (
    <div className="sticky top-3 z-30 mt-6">
      <div className="glass rounded-2xl p-2.5 shadow-card sm:p-3">
        <div className="flex flex-col gap-2.5 xl:flex-row xl:items-center">
          <div
            className="flex items-center gap-1 overflow-x-auto rounded-xl bg-sand-100 p-1"
            role="group"
            aria-label="Date range presets"
          >
            {PRESETS.map((preset) => {
              const isActive = selectedPreset === preset.key
              return (
                <button
                  key={preset.key}
                  type="button"
                  aria-pressed={isActive}
                  title={preset.title}
                  onClick={() =>
                    onFiltersChange({
                      start: presetStart(preset.key, meta),
                      end: meta.default_end,
                    })
                  }
                  className={`whitespace-nowrap rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                    isActive
                      ? 'bg-forest-900 text-sand-50 shadow-sm'
                      : 'text-ink-mute hover:bg-paper/80 hover:text-ink'
                  }`}
                >
                  {preset.label}
                </button>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="relative flex min-w-0 items-center gap-1.5 rounded-xl border border-line bg-paper px-2 py-2 transition focus-within:border-meadow/60 sm:gap-2 sm:px-3">
              <span className="sr-only">Start date</span>
              <CalendarDays size={14} strokeWidth={1.8} className="hidden shrink-0 text-ink-mute sm:block" />
              <input
                type="date"
                value={filters.start}
                min={meta.min_order_date}
                max={filters.end}
                onChange={(event) => {
                  if (event.target.value) onFiltersChange({ start: event.target.value })
                }}
                className="w-[6.4rem] bg-transparent text-[11px] font-semibold text-ink-soft outline-none sm:w-[7.1rem]"
              />
            </label>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-mute">
              to
            </span>
            <label className="relative flex min-w-0 items-center gap-1.5 rounded-xl border border-line bg-paper px-2 py-2 transition focus-within:border-meadow/60 sm:gap-2 sm:px-3">
              <span className="sr-only">End date</span>
              <CalendarDays size={14} strokeWidth={1.8} className="hidden shrink-0 text-ink-mute sm:block" />
              <input
                type="date"
                value={filters.end}
                min={filters.start}
                max={meta.default_end}
                onChange={(event) => {
                  if (event.target.value) onFiltersChange({ end: event.target.value })
                }}
                className="w-[6.4rem] bg-transparent text-[11px] font-semibold text-ink-soft outline-none sm:w-[7.1rem]"
              />
            </label>
          </div>

          <div className="relative flex min-w-[11rem] items-center gap-2 rounded-xl border border-line bg-paper px-3 py-2 focus-within:border-meadow/60">
            <Shapes size={14} strokeWidth={1.8} className="text-ink-mute" />
            <label htmlFor="category-filter" className="sr-only">
              Product category
            </label>
            <select
              id="category-filter"
              value={filters.categoryId ?? ''}
              onChange={(event) =>
                onFiltersChange({
                  categoryId: event.target.value ? Number(event.target.value) : null,
                })
              }
              className="w-full appearance-none bg-transparent pr-5 text-[11px] font-semibold text-ink-soft outline-none"
            >
              <option value="">All categories</option>
              {meta.categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
            <ChevronDown
              size={13}
              className="pointer-events-none absolute right-3 text-ink-mute"
              aria-hidden="true"
            />
          </div>

          <div className="ml-auto flex items-center gap-2">
            <div className="hidden text-right lg:block">
              <div className="text-[9px] font-semibold uppercase tracking-[0.13em] text-ink-mute">
                {isRefreshing ? 'Querying PostgreSQL' : 'Last SQL refresh'}
              </div>
              <div className="mt-0.5 text-[10px] tabular-nums text-ink-soft">
                {lastUpdated ? formatRefreshTime(lastUpdated) : 'Waiting…'}
                {categoryName ? ` · ${categoryName}` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              className="btn"
              aria-label="Refresh analytics"
            >
              <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">
                {isRefreshing ? 'Refreshing' : 'Refresh'}
              </span>
            </button>
            <button
              type="button"
              onClick={onReset}
              className="btn px-2.5"
              aria-label="Reset filters"
              title="Reset filters"
            >
              <RotateCcw size={13} />
            </button>
          </div>
        </div>

        {rangeError ? (
          <p
            role="alert"
            className="mt-2 flex items-center gap-1.5 rounded-lg bg-brick-soft px-3 py-2 text-[11px] font-medium text-brick"
          >
            <AlertTriangle size={12} /> {rangeError}
          </p>
        ) : null}
      </div>
    </div>
  )
}
