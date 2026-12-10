import { TrendingDown } from 'lucide-react'
import { formatCurrency, formatNumber, formatPercent } from '../lib/format'
import { RISK_STYLES } from '../lib/palette'
import EmptyState from './EmptyState'

export default function DecliningTable({ rows = [] }) {
  return (
    <article className="card flex h-full flex-col overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
        <div>
          <p className="eyebrow">Assortment watch</p>
          <h3 className="mt-1 font-display text-xl font-semibold tracking-tight">
            Fading products
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-mute">
            Rolling 30-day units vs the previous 30 days, anchored to the end date.
          </p>
        </div>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-soft text-amber">
          <TrendingDown size={16} strokeWidth={1.9} />
        </span>
      </div>

      <div className="mt-4 flex-1 overflow-x-auto">
        {rows.length ? (
          <table className="w-full min-w-[455px] border-collapse">
            <thead>
              <tr className="table-head">
                <th scope="col" className="px-4 py-2.5 font-semibold sm:px-5">
                  Product
                </th>
                <th scope="col" className="px-2 py-2.5 text-right font-semibold">
                  Units
                </th>
                <th scope="col" className="px-2 py-2.5 text-right font-semibold">
                  Change
                </th>
                <th scope="col" className="px-2 py-2.5 text-right font-semibold">
                  Risk
                </th>
                <th scope="col" className="px-4 py-2.5 text-right font-semibold sm:px-5">
                  At risk
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.product_id} className="table-row">
                  <td className="px-4 py-3 sm:px-5">
                    <p className="max-w-[9.5rem] truncate text-[12px] font-semibold text-ink">
                      {row.name}
                    </p>
                    <p className="mt-0.5 text-[10px] uppercase tracking-[0.08em] text-ink-mute">
                      {row.category}
                    </p>
                  </td>
                  <td className="num px-2 py-3 text-right text-[11px]">
                    <span className="font-semibold text-ink">{formatNumber(row.current_units)}</span>
                    <span className="text-ink-mute"> / {formatNumber(row.previous_units)}</span>
                  </td>
                  <td className="px-1.5 py-3 text-right">
                    <span className="inline-flex items-center gap-0.5 whitespace-nowrap rounded-full bg-brick-soft px-1.5 py-1 text-[9px] font-semibold tabular-nums text-brick">
                      <TrendingDown size={10} /> {formatPercent(row.change_pct)}
                    </span>
                  </td>
                  <td className="px-1.5 py-3 text-right">
                    <span className={`chip whitespace-nowrap ${RISK_STYLES[row.risk_level] ?? RISK_STYLES.watch}`}>
                      {row.risk_level}
                    </span>
                  </td>
                  <td className="num px-4 py-3 text-right text-[11px] font-semibold text-ink sm:px-5">
                    {formatCurrency(row.revenue_at_risk, { decimals: 0 })}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <div className="px-5 pb-6 sm:px-6">
            <EmptyState
              compact
              title="No declining products"
              message="Every product with meaningful prior volume held or grew in the trailing 30 days."
            />
          </div>
        )}
      </div>

      <div className="mt-auto border-t border-line/70 px-5 py-3 text-[10px] text-ink-mute sm:px-6">
        Requires 5+ units in the prior window to suppress noise · risk level assigned by SQL{' '}
        <span className="font-semibold text-ink-soft">CASE</span>.
      </div>
    </article>
  )
}
