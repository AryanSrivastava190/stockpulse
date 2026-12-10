import { Crown } from 'lucide-react'
import {
  formatCurrency,
  formatNumber,
  formatShortDate,
  initials,
} from '../lib/format'
import { SEGMENT_STYLES } from '../lib/palette'
import EmptyState from './EmptyState'

export default function CustomerTable({ rows = [] }) {
  return (
    <article className="card flex h-full flex-col overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
        <div>
          <p className="eyebrow">Customer value</p>
          <h3 className="mt-1 font-display text-xl font-semibold tracking-tight">
            High-value customers
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-mute">
            Ranked by revenue in this window. Lifetime value is calculated to the end date.
          </p>
        </div>
        <span className="chip bg-sand-100 text-ink-mute">
          <Crown size={11} /> CASE segments
        </span>
      </div>

      <div className="mt-4 overflow-x-auto">
        {rows.length ? (
          <table className="w-full min-w-[640px] border-collapse">
            <thead>
              <tr className="table-head">
                <th scope="col" className="px-5 py-2.5 font-semibold sm:px-6">
                  Customer
                </th>
                <th scope="col" className="px-2 py-2.5 font-semibold">
                  Segment
                </th>
                <th scope="col" className="px-2 py-2.5 text-right font-semibold">
                  Orders
                </th>
                <th scope="col" className="px-2 py-2.5 text-right font-semibold">
                  Period value
                </th>
                <th scope="col" className="px-2 py-2.5 text-right font-semibold">
                  Lifetime
                </th>
                <th scope="col" className="px-5 py-2.5 text-right font-semibold sm:px-6">
                  Last order
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.customer_id} className="table-row">
                  <td className="px-5 py-3 sm:px-6">
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold ${
                          row.segment === 'VIP'
                            ? 'bg-forest-900 text-lime'
                            : 'bg-meadow-soft text-meadow'
                        }`}
                        aria-hidden="true"
                      >
                        {initials(row.customer_name)}
                      </span>
                      <div className="min-w-0">
                        <p className="max-w-[13rem] truncate text-[12px] font-semibold text-ink">
                          {row.customer_name}
                        </p>
                        <p className="mt-0.5 text-[10px] text-ink-mute">
                          {row.city}, {row.country}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-2 py-3">
                    <span className={`chip ${SEGMENT_STYLES[row.segment] ?? SEGMENT_STYLES['One-time']}`}>
                      {row.segment}
                    </span>
                  </td>
                  <td className="num px-2 py-3 text-right text-[12px] font-semibold text-ink">
                    {formatNumber(row.period_orders)}
                    <span className="block text-[10px] font-normal text-ink-mute">
                      {formatNumber(row.lifetime_orders)} lifetime
                    </span>
                  </td>
                  <td className="num px-2 py-3 text-right text-[12px] font-semibold text-ink">
                    {formatCurrency(row.period_value, { decimals: 0 })}
                    <span className="block text-[10px] font-normal text-ink-mute">
                      AOV {formatCurrency(row.period_aov, { decimals: 0 })}
                    </span>
                  </td>
                  <td className="num hidden px-2 py-3 text-right text-[12px] text-ink-soft md:table-cell">
                    {formatCurrency(row.lifetime_value, { decimals: 0 })}
                  </td>
                  <td className="num hidden px-5 py-3 text-right text-[11px] text-ink-soft sm:table-cell sm:px-6">
                    {formatShortDate(row.last_order_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="px-5 pb-6 sm:px-6">
            <EmptyState
              compact
              title="No customer activity"
              message="No completed orders in this window for the selected category."
            />
          </div>
        )}
      </div>

      <div className="mt-auto border-t border-line/70 px-5 py-3 text-[10px] text-ink-mute sm:px-6">
        <span className="font-semibold text-ink-soft">VIP</span> = 10+ lifetime orders and $5k+
        value · segments assigned by SQL CASE over lifetime aggregates.
      </div>
    </article>
  )
}
