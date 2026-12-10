import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Repeat2 } from 'lucide-react'
import { formatCurrency, formatNumber, formatPercent } from '../lib/format'
import EmptyState from './EmptyState'

function RetentionTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-xl border border-line bg-paper/95 p-3 shadow-lift">
      <p className="eyebrow">{row.month_label}</p>
      <div className="mt-2 space-y-1 text-[11px]">
        <div className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-1.5 text-ink-mute">
            <span className="h-1.5 w-1.5 rounded-full bg-lime-deep" /> New
          </span>
          <span className="font-semibold tabular-nums">
            {formatCurrency(row.new_revenue, { decimals: 0 })}
          </span>
        </div>
        <div className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-1.5 text-ink-mute">
            <span className="h-1.5 w-1.5 rounded-full bg-forest-800" /> Returning
          </span>
          <span className="font-semibold tabular-nums">
            {formatCurrency(row.returning_revenue, { decimals: 0 })}
          </span>
        </div>
      </div>
    </div>
  )
}

export default function RetentionCard({ data }) {
  const summary = data?.summary
  const monthly = data?.monthly ?? []
  const repeatRate = Number(summary?.repeat_rate_pct ?? 0)

  return (
    <article className="card card-pad flex h-full flex-col">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Customer intelligence</p>
          <h3 className="mt-1 font-display text-xl font-semibold tracking-tight">
            Retention pulse
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-mute">
            Repeat = 2+ completed orders in the selected window.
          </p>
        </div>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-meadow-soft text-meadow">
          <Repeat2 size={16} strokeWidth={1.9} />
        </span>
      </div>

      {summary ? (
        <>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="font-display text-[2.6rem] font-semibold leading-none tracking-[-0.03em] text-ink">
                {formatPercent(summary.repeat_rate_pct)}
              </p>
              <p className="mt-1.5 text-[11px] text-ink-mute">
                repeat rate across {formatNumber(summary.active_customers)} active customers
              </p>
            </div>
            <div className="rounded-xl border border-line bg-sand-50 px-3.5 py-2.5 text-right">
              <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-ink-mute">
                Repeat revenue
              </p>
              <p className="num mt-1 text-[13px] font-semibold text-ink">
                {formatCurrency(summary.repeat_revenue, { decimals: 0 })}
              </p>
              <p className="text-[10px] text-ink-mute">
                {formatPercent(summary.repeat_revenue_share_pct)} of total
              </p>
            </div>
          </div>

          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-sand-200">
            <div
              className="h-full rounded-full bg-gradient-to-r from-meadow to-lime-deep transition-all duration-700"
              style={{ width: `${Math.min(100, repeatRate)}%` }}
            />
          </div>

          <div className="mt-4 grid grid-cols-3 divide-x divide-line rounded-xl border border-line bg-sand-50/70 py-3 text-center">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                Repeat
              </p>
              <p className="num mt-1 text-sm font-semibold">
                {formatNumber(summary.repeat_customers)}
              </p>
            </div>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                One-time
              </p>
              <p className="num mt-1 text-sm font-semibold">
                {formatNumber(summary.one_time_customers)}
              </p>
            </div>
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                Avg orders
              </p>
              <p className="num mt-1 text-sm font-semibold">
                {formatNumber(summary.avg_orders_per_customer)}
              </p>
            </div>
          </div>

          <div className="mt-5 flex items-center justify-between gap-2">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-mute">
              New vs returning revenue
            </p>
            <div className="flex items-center gap-3 text-[10px] text-ink-mute">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-lime-deep" /> New
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-1.5 rounded-full bg-forest-800" /> Returning
              </span>
            </div>
          </div>

          <div className="mt-2 min-h-[170px] flex-1" role="img" aria-label="New versus returning revenue chart">
            {monthly.length ? (
              <ResponsiveContainer width="100%" height={186}>
                <BarChart data={monthly} margin={{ top: 5, right: 0, left: 0, bottom: 0 }}>
                  <CartesianGrid
                    strokeDasharray="3 7"
                    vertical={false}
                    stroke="#e4dfd2"
                  />
                  <XAxis
                    dataKey="month_start"
                    tickFormatter={(value) =>
                      new Intl.DateTimeFormat('en-US', {
                        month: 'short',
                        timeZone: 'UTC',
                      }).format(new Date(`${value}T00:00:00Z`))
                    }
                    tick={{ fontSize: 9, fill: '#6f7d74' }}
                    tickLine={false}
                    axisLine={false}
                    minTickGap={22}
                    dy={6}
                  />
                  <YAxis
                    tickFormatter={(value) =>
                      formatCurrency(value, { compact: true, decimals: 0 })
                    }
                    tick={{ fontSize: 9, fill: '#6f7d74' }}
                    tickLine={false}
                    axisLine={false}
                    width={48}
                  />
                  <Tooltip
                    content={<RetentionTooltip />}
                    cursor={{ fill: '#f1ecdf', opacity: 0.7 }}
                  />
                  <Bar
                    dataKey="returning_revenue"
                    stackId="revenue"
                    fill="#12382a"
                    radius={[0, 0, 2, 2]}
                    isAnimationActive={false}
                  />
                  <Bar
                    dataKey="new_revenue"
                    stackId="revenue"
                    fill="#a5cf45"
                    radius={[3, 3, 0, 0]}
                    isAnimationActive={false}
                  />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState compact />
            )}
          </div>

          <p className="mt-2 border-t border-line/70 pt-2.5 text-[10px] text-ink-mute">
            First-purchase cohorts via <span className="font-semibold text-ink-soft">MIN()</span>{' '}
            · monthly pivot with <span className="font-semibold text-ink-soft">FILTER</span>
          </p>
        </>
      ) : (
        <div className="mt-5">
          <EmptyState compact />
        </div>
      )}
    </article>
  )
}
