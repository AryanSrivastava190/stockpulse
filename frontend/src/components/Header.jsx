import { CalendarCheck2, Menu, Radio } from 'lucide-react'
import { formatDate, formatNumber } from '../lib/format'

export default function Header({ meta, health, onOpenSidebar }) {
  if (!meta) return null

  return (
    <header className="relative">
      <div className="flex items-start justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.2em] text-ink-mute">
            <button
              type="button"
              onClick={onOpenSidebar}
              className="mr-1 inline-flex items-center gap-1.5 rounded-lg border border-line bg-paper px-2 py-1.5 text-[10px] font-semibold text-ink-soft lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={14} />
              Menu
            </button>
            <span>Commerce intelligence</span>
            <span className="h-px w-5 bg-ink-mute/40" />
            <span className="text-meadow">Overview</span>
          </div>

          <h1 className="mt-4 max-w-2xl font-display text-[2.35rem] font-semibold leading-[1.02] tracking-[-0.02em] text-ink sm:text-5xl">
            Every number,
            <br className="hidden sm:block" />{' '}
            <span className="relative inline-block">
              <span className="relative z-10">one pulse.</span>
              <span
                className="absolute -bottom-1 left-0 z-0 h-[0.38em] w-[102%] -rotate-1 rounded-sm bg-lime/80"
                aria-hidden="true"
              />
            </span>
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink-soft/85">
            Revenue, inventory and customer behaviour computed live in PostgreSQL. A real
            operational dashboard where SQL is the analytics engine — not a mock.
          </p>
        </div>

        <div className="hidden flex-col items-end gap-2.5 xl:flex">
          <div className="flex items-center gap-2 rounded-full border border-meadow/20 bg-meadow-soft/70 px-3 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-meadow">
            <Radio size={12} className={health?.status === 'ok' ? 'animate-pulse' : ''} />
            {health?.status === 'ok' ? 'PostgreSQL connected' : 'Connecting'}
          </div>
          <div className="card flex items-center gap-3 rounded-xl px-4 py-3">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-sand-100 text-ink-mute">
              <CalendarCheck2 size={15} strokeWidth={1.9} />
            </span>
            <div className="text-right">
              <div className="text-[9px] font-semibold uppercase tracking-[0.15em] text-ink-mute">
                Data through {formatDate(meta.default_end)}
              </div>
              <div className="mt-0.5 text-[11px] font-medium text-ink-soft">
                {formatNumber(meta.total_customers)} customers ·{' '}
                {formatNumber(meta.total_products)} SKUs · {formatNumber(meta.total_orders)} orders
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-[10px] font-medium uppercase tracking-[0.13em] text-ink-mute xl:hidden">
        <span className="flex items-center gap-1.5">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              health?.status === 'ok' ? 'bg-meadow' : 'bg-amber'
            }`}
          />
          {health?.status === 'ok' ? 'Live SQL connection' : 'Connecting to API'}
        </span>
        <span className="h-px w-4 bg-line" />
        <span>Through {formatDate(meta.default_end)}</span>
        <span className="h-px w-4 bg-line" />
        <span>{formatNumber(meta.total_orders)} orders</span>
      </div>
    </header>
  )
}
