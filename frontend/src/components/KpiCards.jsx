import { Banknote, ReceiptText, ShoppingBag, UsersRound } from 'lucide-react'
import DeltaBadge from './DeltaBadge'
import Sparkline from './Sparkline'
import { formatCurrency, formatNumber } from '../lib/format'

const ICONS = {
  revenue: Banknote,
  orders: ShoppingBag,
  aov: ReceiptText,
  customers: UsersRound,
}

function KpiCard({
  label,
  value,
  change,
  previousLabel,
  footnote,
  series,
  icon,
  dark = false,
  accent = '#1a4b38',
  loading = false,
}) {
  const Icon = ICONS[icon]
  return (
    <article
      className={`relative flex min-h-[190px] flex-col overflow-hidden rounded-2xl border p-5 ${
        dark
          ? 'border-forest-800 bg-forest-900 text-sand-50 shadow-float'
          : 'border-line/90 bg-paper text-ink shadow-card'
      }`}
      aria-busy={loading}
    >
      {dark ? (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(260px 150px at 100% 0%, rgba(201,241,109,0.17), transparent 65%)',
          }}
        />
      ) : null}
      <div className="relative flex items-start justify-between gap-3">
        <div>
          <p
            className={`text-[10px] font-semibold uppercase tracking-[0.17em] ${
              dark ? 'text-sand-50/55' : 'text-ink-mute'
            }`}
          >
            {label}
          </p>
          <p className="mt-3 font-display text-[1.9rem] font-semibold leading-none tracking-[-0.03em] sm:text-[2.15rem]">
            {value}
          </p>
        </div>
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
            dark ? 'bg-white/10 text-lime' : 'bg-sand-100 text-meadow'
          }`}
        >
          <Icon size={17} strokeWidth={1.9} />
        </span>
      </div>

      <div className="relative mt-4 flex flex-wrap items-center gap-x-2 gap-y-1">
        <DeltaBadge value={change} dark={dark} />
        <span
          className={`text-[10px] ${dark ? 'text-sand-50/40' : 'text-ink-mute'}`}
        >
          vs prior period
        </span>
      </div>

      <div className="relative mt-auto pt-3">
        <Sparkline
          values={series}
          color={dark ? '#c9f16d' : accent}
          className={dark ? 'opacity-90' : 'opacity-80'}
        />
        <div
          className={`mt-1.5 flex items-center justify-between gap-2 text-[10px] ${
            dark ? 'text-sand-50/45' : 'text-ink-mute'
          }`}
        >
          <span>{footnote}</span>
          <span className="hidden text-right sm:inline">{previousLabel}</span>
        </div>
      </div>
    </article>
  )
}

export default function KpiCards({ kpis, trend = [], meta, loading }) {
  const series = (field) =>
    trend
      .slice(-12)
      .map((point) => point[field])
      .filter((value) => value !== null && value !== undefined)

  return (
    <section
      id="overview"
      data-section="overview"
      className="scroll-mt-28"
      aria-label="Headline KPIs"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Total revenue"
          value={loading ? '—' : formatCurrency(kpis?.revenue, { decimals: 0 })}
          change={kpis?.revenue_change_pct}
          previousLabel={`Prev. ${formatCurrency(kpis?.previous_revenue, { decimals: 0, compact: true })}`}
          footnote={`${formatNumber(kpis?.units_sold, { compact: true })} units sold`}
          series={series('revenue')}
          icon="revenue"
          dark
          loading={loading}
        />
        <KpiCard
          label="Total orders"
          value={loading ? '—' : formatNumber(kpis?.total_orders)}
          change={kpis?.total_orders_change_pct}
          previousLabel={`Prev. ${formatNumber(kpis?.previous_total_orders)}`}
          footnote={`${formatNumber(kpis?.completed_orders)} completed`}
          series={series('orders')}
          icon="orders"
          accent="#3f7a61"
          loading={loading}
        />
        <KpiCard
          label="Average order value"
          value={loading ? '—' : formatCurrency(kpis?.avg_order_value, { decimals: 2 })}
          change={kpis?.avg_order_value_change_pct}
          previousLabel={`Prev. ${formatCurrency(kpis?.previous_avg_order_value, { decimals: 2 })}`}
          footnote={`${formatNumber(kpis?.units_per_order)} units / order`}
          series={series('avg_order_value')}
          icon="aov"
          accent="#d99a3d"
          loading={loading}
        />
        <KpiCard
          label="Active customers"
          value={loading ? '—' : formatNumber(kpis?.active_customers)}
          change={kpis?.active_customers_change_pct}
          previousLabel={`Of ${formatNumber(meta?.total_customers)} total`}
          footnote="with a completed order"
          series={series('active_customers')}
          icon="customers"
          accent="#7c93a8"
          loading={loading}
        />
      </div>
    </section>
  )
}
