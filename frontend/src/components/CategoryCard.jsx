import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { formatCurrency, formatPercent } from '../lib/format'
import { categoryColor } from '../lib/palette'
import EmptyState from './EmptyState'

function CategoryTooltip({ active, payload }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div className="rounded-xl border border-line bg-paper/95 p-3 shadow-lift">
      <p className="eyebrow">{row.category}</p>
      <p className="mt-1 font-display text-lg font-semibold">
        {formatCurrency(row.revenue, { decimals: 0 })}
      </p>
      <p className="mt-0.5 text-[10px] text-ink-mute">
        {formatPercent(row.revenue_share_pct)} of revenue · AOV {formatCurrency(row.category_aov, { decimals: 2 })}
      </p>
    </div>
  )
}

export default function CategoryCard({ rows = [], totalRevenue, onSelectCategory, activeCategory }) {
  const total = totalRevenue

  return (
    <article className="card card-pad flex h-full flex-col">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Category performance</p>
          <h3 className="mt-1 font-display text-xl font-semibold tracking-tight">Revenue mix</h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-mute">
            Category share from a window SUM. Click a category to filter the dashboard.
          </p>
        </div>
        <span className="chip bg-sand-100 text-ink-mute">SUM() OVER</span>
      </div>

      {rows.length ? (
        <>
          <div className="relative mx-auto mt-3 h-[186px] w-full max-w-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={rows}
                  dataKey="revenue"
                  nameKey="category"
                  cx="50%"
                  cy="50%"
                  innerRadius={58}
                  outerRadius={84}
                  paddingAngle={2}
                  stroke="#fffdf8"
                  strokeWidth={3}
                  isAnimationActive={false}
                >
                  {rows.map((row, index) => (
                    <Cell
                      key={row.category_id}
                      fill={categoryColor(row.category, index)}
                      opacity={
                        activeCategory && activeCategory !== row.category_id ? 0.38 : 1
                      }
                    />
                  ))}
                </Pie>
                <Tooltip content={<CategoryTooltip />} />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-ink-mute">
                Total revenue
              </span>
              <span className="mt-1 font-display text-[1.3rem] font-semibold tracking-tight">
                {formatCurrency(total, { decimals: 0, compact: true })}
              </span>
              <span className="mt-0.5 text-[10px] text-ink-mute">{rows.length} categories</span>
            </div>
          </div>

          <div className="mt-3 space-y-1">
            {rows.map((row, index) => {
              const isActive = activeCategory === row.category_id
              return (
                <button
                  key={row.category_id}
                  type="button"
                  onClick={() => onSelectCategory?.(isActive ? null : row.category_id)}
                  className={`group flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition ${
                    isActive ? 'bg-sand-100' : 'hover:bg-sand-50'
                  }`}
                  title={`Filter to ${row.category}`}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: categoryColor(row.category, index) }}
                  />
                  <span className="flex-1 truncate text-[11px] font-medium text-ink-soft">
                    {row.category}
                  </span>
                  <span className="num text-[11px] font-semibold text-ink">
                    {formatPercent(row.revenue_share_pct)}
                  </span>
                  <span className="num hidden w-[4.6rem] text-right text-[10px] text-ink-mute sm:inline">
                    {formatCurrency(row.revenue, { decimals: 0 })}
                  </span>
                </button>
              )
            })}
          </div>
        </>
      ) : (
        <div className="mt-5">
          <EmptyState compact />
        </div>
      )}
    </article>
  )
}
