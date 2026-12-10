import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BarChart3, Layers3 } from 'lucide-react'
import { formatCurrency, formatDelta, formatNumber } from '../lib/format'
import EmptyState from './EmptyState'

function TrendTooltip({ active, payload, mode }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  const headline =
    mode === 'cumulative' ? row.cumulative_revenue : row.revenue

  return (
    <div className="min-w-[190px] rounded-xl border border-line bg-paper/95 p-3 shadow-lift backdrop-blur">
      <p className="eyebrow flex items-center gap-1.5">{row.month_label}{row.is_partial ? <span className="rounded-full bg-sand-100 px-1.5 py-0.5 text-[8px] tracking-[0.08em] text-ink-mute">MTD</span> : null}</p>
      <p className="mt-1.5 font-display text-xl font-semibold tracking-tight">
        {formatCurrency(headline, { decimals: 0 })}
      </p>
      <div className="mt-2 flex items-center justify-between gap-4 text-[11px] text-ink-mute">
        <span>{formatNumber(row.orders)} orders</span>
        <span className="tabular-nums">
          MoM{' '}
          <span className={Number(row.growth_pct) >= 0 ? 'text-meadow' : 'text-brick'}>
            {formatDelta(row.growth_pct)}
          </span>
        </span>
      </div>
      {mode === 'cumulative' ? (
        <p className="mt-1 text-[10px] text-ink-mute">
          Month revenue {formatCurrency(row.revenue, { decimals: 0 })}
        </p>
      ) : null}
    </div>
  )
}

export default function RevenueChart({ kpis, trend = [] }) {
  const [mode, setMode] = useState('monthly')
  const data = trend
  const latest = data.length ? data[data.length - 1] : null
  const peak = useMemo(() => {
    if (!data.length) return null
    return data.reduce((best, row) => (row.revenue > best.revenue ? row : best), data[0])
  }, [data])

  const valueKey = mode === 'monthly' ? 'revenue' : 'cumulative_revenue'
  const headline =
    mode === 'cumulative'
      ? latest?.cumulative_revenue
      : kpis?.revenue

  return (
    <article className="card card-pad flex h-full flex-col overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Revenue momentum</p>
          <h3 className="mt-1 font-display text-xl font-semibold tracking-tight">
            {mode === 'cumulative' ? 'Running revenue' : 'Monthly revenue'}
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-mute">
            Completed orders only · filtered in SQL by date and category.
          </p>
        </div>
        <div
          className="flex items-center gap-1 rounded-xl border border-line bg-sand-50 p-1"
          role="group"
          aria-label="Revenue chart mode"
        >
          <button
            type="button"
            aria-pressed={mode === 'monthly'}
            onClick={() => setMode('monthly')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition ${
              mode === 'monthly'
                ? 'bg-forest-900 text-sand-50'
                : 'text-ink-mute hover:text-ink'
            }`}
          >
            <BarChart3 size={12} /> Monthly
          </button>
          <button
            type="button"
            aria-pressed={mode === 'cumulative'}
            onClick={() => setMode('cumulative')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[10px] font-semibold transition ${
              mode === 'cumulative'
                ? 'bg-forest-900 text-sand-50'
                : 'text-ink-mute hover:text-ink'
            }`}
          >
            <Layers3 size={12} /> Cumulative
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-3 border-b border-line/70 pb-4">
        <div>
          <div className="flex items-baseline gap-2">
            <p className="num font-display text-3xl font-semibold tracking-tight">
              {formatCurrency(headline, { decimals: 0 })}
            </p>
            {latest?.growth_pct !== null && latest?.growth_pct !== undefined ? (
              <span
                className={`rounded-full px-2 py-1 text-[10px] font-semibold ${
                  Number(latest.growth_pct) >= 0
                    ? 'bg-meadow-soft text-meadow'
                    : 'bg-brick-soft text-brick'
                }`}
              >
                {formatDelta(latest.growth_pct)} MoM
              </span>
            ) : null}
            {latest?.is_partial ? (
              <span className="rounded-full bg-sand-100 px-2 py-1 text-[10px] font-semibold text-ink-mute">
                Partial month
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-[11px] text-ink-mute">
            {mode === 'cumulative'
              ? 'Cumulative revenue across the selected window'
              : `${data.length} monthly buckets${peak ? ` · peak ${formatCurrency(peak.revenue, { decimals: 0, compact: true })} in ${peak.month_label}` : ''}${latest?.is_partial ? ' · latest month is month-to-date' : ''}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="chip bg-sand-100 text-ink-mute">LAG() growth</span>
          <span className="chip bg-sand-100 text-ink-mute">SUM() OVER running</span>
        </div>
      </div>

      <div className="mt-4 min-h-[260px] flex-1" role="img" aria-label="Monthly revenue trend chart">
        {data.length ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#1a4b38" stopOpacity={0.28} />
                  <stop offset="72%" stopColor="#c9f16d" stopOpacity={0.1} />
                  <stop offset="100%" stopColor="#c9f16d" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 7"
                vertical={false}
                stroke="#e4dfd2"
                strokeOpacity={0.9}
              />
              <XAxis
                dataKey="month_start"
                tickFormatter={(value) => {
                  const date = new Date(`${value}T00:00:00Z`)
                  return new Intl.DateTimeFormat('en-US', {
                    month: 'short',
                    year: '2-digit',
                    timeZone: 'UTC',
                  }).format(date)
                }}
                tick={{ fontSize: 10, fill: '#6f7d74' }}
                tickLine={false}
                axisLine={false}
                minTickGap={34}
                dy={8}
              />
              <YAxis
                tickFormatter={(value) => formatCurrency(value, { compact: true, decimals: 0 })}
                tick={{ fontSize: 10, fill: '#6f7d74' }}
                tickLine={false}
                axisLine={false}
                width={58}
              />
              <Tooltip
                content={<TrendTooltip mode={mode} />}
                cursor={{ stroke: '#bfb49a', strokeDasharray: '3 4' }}
              />
              <Area
                type="monotone"
                dataKey={valueKey}
                stroke="#1a4b38"
                strokeWidth={2.2}
                fill="url(#revenue-fill)"
                activeDot={{
                  r: 4,
                  fill: '#c9f16d',
                  stroke: '#12382a',
                  strokeWidth: 2,
                }}
                dot={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <EmptyState compact />
        )}
      </div>
    </article>
  )
}
