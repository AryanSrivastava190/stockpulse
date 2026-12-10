import { AlertTriangle, Boxes, PackageCheck } from 'lucide-react'
import { formatCurrency, formatDays, formatNumber } from '../lib/format'
import { STOCK_STYLES } from '../lib/palette'
import EmptyState from './EmptyState'

function AlertBadge({ count, label, tone }) {
  return (
    <span className={`chip ${tone}`}>
      <span className="tabular-nums">{formatNumber(count)}</span> {label}
    </span>
  )
}

export default function InventoryCard({ data }) {
  const summary = data?.summary
  const alerts = data?.alerts ?? []

  return (
    <article className="card flex h-full flex-col overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
        <div>
          <p className="eyebrow">Inventory health</p>
          <h3 className="mt-1 font-display text-xl font-semibold tracking-tight">
            Alerts at a glance
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-mute">
            Trailing 30-day velocity drives days of cover. Reorder suggestions are SQL-calculated.
          </p>
        </div>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brick-soft text-brick">
          <AlertTriangle size={16} strokeWidth={1.9} />
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5 px-5 sm:px-6">
        <AlertBadge count={summary?.out_of_stock ?? 0} label="out" tone="bg-brick-soft text-brick" />
        <AlertBadge count={summary?.critical ?? 0} label="critical" tone="bg-amber-soft text-amber" />
        <AlertBadge count={summary?.low_stock ?? 0} label="low" tone="bg-sand-200 text-ink-soft" />
        <span className="chip bg-meadow-soft text-meadow">
          <PackageCheck size={11} /> {formatNumber(summary?.healthy)} healthy
        </span>
      </div>

      <div className="mt-4 overflow-x-auto">
        {alerts.length ? (
          <table className="w-full min-w-[450px] border-collapse">
            <thead>
              <tr className="table-head">
                <th scope="col" className="px-5 py-2.5 font-semibold sm:px-6">
                  Product
                </th>
                <th scope="col" className="px-1.5 py-2.5 font-semibold">
                  Status
                </th>
                <th scope="col" className="px-2 py-2.5 text-right font-semibold">
                  Stock
                </th>
                <th scope="col" className="px-5 py-2.5 text-right font-semibold sm:px-6">
                  Suggested
                </th>
              </tr>
            </thead>
            <tbody>
              {alerts.map((row) => {
                const status = STOCK_STYLES[row.stock_status] ?? STOCK_STYLES.low
                return (
                  <tr key={row.product_id} className="table-row">
                    <td className="px-5 py-3 sm:px-6">
                      <p className="max-w-[11rem] truncate text-[12px] font-semibold text-ink">
                        {row.name}
                      </p>
                      <p className="mt-0.5 text-[10px] uppercase tracking-[0.08em] text-ink-mute">
                        {row.sku} · {row.category}
                      </p>
                    </td>
                    <td className="px-1.5 py-3">
                      <span className={`chip whitespace-nowrap ${status.badge}`}>{status.label}</span>
                    </td>
                    <td className="num px-2 py-3 text-right">
                      <p className="text-[12px] font-semibold text-ink" title="On hand / reorder level">
                        {formatNumber(row.stock_on_hand)}
                        <span className="font-normal text-ink-mute"> / {formatNumber(row.reorder_level)} reorder</span>
                      </p>
                      <p className="mt-0.5 text-[9px] text-ink-mute">
                        {formatDays(row.days_of_cover)} cover
                      </p>
                    </td>
                    <td className="px-5 py-3 text-right sm:px-6">
                      <span
                        className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-sand-100 px-2 py-1 text-[10px] font-semibold text-ink-soft"
                        title={`${formatNumber(row.suggested_reorder_qty)} units suggested`}
                      >
                        <Boxes size={11} />
                        {formatNumber(row.suggested_reorder_qty)}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : (
          <div className="px-5 pb-6 sm:px-6">
            <EmptyState compact title="Inventory is healthy" message="No SKUs are at or below reorder level for this filter." />
          </div>
        )}
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-line/70 px-5 py-3 text-[10px] text-ink-mute sm:px-6">
        <span>
          <span className="font-semibold text-ink-soft">{formatNumber(summary?.total_alerts)}</span>{' '}
          of {formatNumber(summary?.active_products)} active SKUs need attention
        </span>
        <span>
          At-risk stock value{' '}
          <span className="font-semibold text-ink-soft">
            {formatCurrency(summary?.at_risk_value_at_cost, { decimals: 0 })}
          </span>{' '}
          at cost
        </span>
      </div>
    </article>
  )
}
