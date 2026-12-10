import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ShieldAlert } from 'lucide-react'
import {
  formatCurrency,
  formatNumber,
  formatPercent,
  formatPoints,
  toNumber,
} from '../lib/format'
import { ORDER_STATUS_COLORS } from '../lib/palette'
import EmptyState from './EmptyState'

const STATUS_LABELS = {
  completed: 'Completed',
  shipped: 'Shipped',
  pending: 'Pending',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
}

function RateTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-xl border border-line bg-paper/95 p-3 shadow-lift">
      <p className="eyebrow">{row.month_label}</p>
      <p className="mt-1 font-display text-lg font-semibold">
        {formatPercent(row.cancellation_rate_pct)}
      </p>
      <p className="mt-0.5 text-[10px] text-ink-mute">
        {formatNumber(row.cancelled_orders)} cancelled · {formatNumber(row.total_orders)} orders
      </p>
    </div>
  )
}

export default function CancellationCard({ data }) {
  const summary = data?.summary
  const monthly = data?.monthly ?? []
  const reasons = data?.reasons ?? []
  const byStatus = data?.by_status ?? []
  const change = toNumber(summary?.cancellation_rate_change_pp)
  const changeTone =
    change === null
      ? 'bg-sand-100 text-ink-mute'
      : change <= 0
        ? 'bg-meadow-soft text-meadow'
        : 'bg-brick-soft text-brick'

  return (
    <article className="card card-pad flex h-full flex-col">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Operations</p>
          <h3 className="mt-1 font-display text-xl font-semibold tracking-tight">
            Order leakage
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-mute">
            Cancellation rate against the immediately preceding window of equal length.
          </p>
        </div>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brick-soft text-brick">
          <ShieldAlert size={16} strokeWidth={1.9} />
        </span>
      </div>

      {summary ? (
        <>
          <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <p className="font-display text-[2.6rem] font-semibold leading-none tracking-[-0.03em] text-ink">
                  {formatPercent(summary.cancellation_rate_pct, { decimals: 2 })}
                </p>
                <span className={`chip ${changeTone}`}>{formatPoints(change)}</span>
              </div>
              <p className="mt-1.5 text-[11px] text-ink-mute">
                Prior period {formatPercent(summary.previous_cancellation_rate_pct, { decimals: 2 })}{' '}
                · {formatNumber(summary.cancelled_orders)} cancelled orders
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2 text-right">
              <div className="rounded-xl border border-line bg-sand-50 px-3 py-2">
                <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                  Failed orders
                </p>
                <p className="num mt-1 text-[13px] font-semibold">{formatNumber(summary.failed_orders)}</p>
              </div>
              <div className="rounded-xl border border-line bg-sand-50 px-3 py-2">
                <p className="text-[9px] font-semibold uppercase tracking-[0.12em] text-ink-mute">
                  Lost item revenue
                </p>
                <p className="num mt-1 text-[13px] font-semibold">
                  {formatCurrency(summary.lost_item_revenue, { decimals: 0 })}
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 flex h-2 w-full overflow-hidden rounded-full bg-sand-200">
            {byStatus.map((row) => (
              <span
                key={row.status}
                title={`${STATUS_LABELS[row.status] ?? row.status}: ${formatPercent(row.share_pct)}`}
                style={{
                  width: `${Number(row.share_pct ?? 0)}%`,
                  backgroundColor: ORDER_STATUS_COLORS[row.status] ?? '#bfb49a',
                }}
              />
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1">
            {byStatus.map((row) => (
              <span
                key={row.status}
                className="flex items-center gap-1.5 text-[9px] text-ink-mute"
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: ORDER_STATUS_COLORS[row.status] ?? '#bfb49a' }}
                />
                {STATUS_LABELS[row.status] ?? row.status}{' '}
                <span className="tabular-nums text-ink-soft">{formatPercent(row.share_pct)}</span>
              </span>
            ))}
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-5">
            <div className="sm:col-span-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-mute">
                Monthly cancellation rate
              </p>
              <div className="mt-2 min-h-[160px]" role="img" aria-label="Monthly cancellation rate chart">
                {monthly.length ? (
                  <ResponsiveContainer width="100%" height={168}>
                    <AreaChart data={monthly} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                      <defs>
                        <linearGradient id="cancel-fill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#bd5b43" stopOpacity={0.26} />
                          <stop offset="100%" stopColor="#bd5b43" stopOpacity={0} />
                        </linearGradient>
                      </defs>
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
                        tickFormatter={(value) => `${value}%`}
                        tick={{ fontSize: 9, fill: '#6f7d74' }}
                        tickLine={false}
                        axisLine={false}
                        width={30}
                        domain={[0, 'auto']}
                      />
                      <Tooltip
                        content={<RateTooltip />}
                        cursor={{ stroke: '#bfb49a', strokeDasharray: '3 4' }}
                      />
                      <Area
                        type="monotone"
                        dataKey="cancellation_rate_pct"
                        stroke="#bd5b43"
                        strokeWidth={2}
                        fill="url(#cancel-fill)"
                        dot={false}
                        activeDot={{ r: 3.5, fill: '#bd5b43', stroke: '#fffdf8', strokeWidth: 2 }}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState compact />
                )}
              </div>
            </div>

            <div className="sm:col-span-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-mute">
                Top reasons
              </p>
              <div className="mt-2.5 space-y-2.5">
                {reasons.slice(0, 4).map((row) => (
                  <div key={row.reason}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-[10px] font-medium text-ink-soft">
                        {row.reason}
                      </span>
                      <span className="shrink-0 text-[9px] tabular-nums text-ink-mute">
                        {formatNumber(row.incidents)}
                      </span>
                    </div>
                    <div className="mt-1 h-1 overflow-hidden rounded-full bg-sand-200">
                      <div
                        className="h-full rounded-full bg-amber"
                        style={{ width: `${Math.min(100, Number(row.share_pct) * 2.2)}%` }}
                      />
                    </div>
                  </div>
                ))}
                {reasons.length === 0 ? (
                  <p className="text-[10px] text-ink-mute">No failed orders in this window.</p>
                ) : null}
              </div>
            </div>
          </div>

          <p className="mt-auto border-t border-line/70 pt-2.5 text-[10px] text-ink-mute">
            Prior-period comparison via <span className="font-semibold text-ink-soft">window
            bounds</span> · rates use <span className="font-semibold text-ink-soft">FILTER</span>{' '}
            and explicit all-order denominators.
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
