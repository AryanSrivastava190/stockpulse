import { Trophy } from 'lucide-react'
import { formatCurrency, formatNumber, formatPercent } from '../lib/format'
import { categoryColor } from '../lib/palette'
import EmptyState from './EmptyState'

export default function TopProductsTable({ rows = [] }) {
  return (
    <article className="card flex h-full flex-col overflow-hidden">
      <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6 sm:pt-6">
        <div>
          <p className="eyebrow">Merchandising</p>
          <h3 className="mt-1 font-display text-xl font-semibold tracking-tight">Best sellers</h3>
          <p className="mt-1 text-xs leading-relaxed text-ink-mute">
            Ranked by units sold in the selected window. Revenue rank included for context.
          </p>
        </div>
        <span className="chip bg-sand-100 text-ink-mute">
          <Trophy size={11} /> RANK() window
        </span>
      </div>

      <div className="mt-4 overflow-x-auto">
        {rows.length ? (
          <table className="w-full min-w-[620px] border-collapse">
            <thead>
              <tr className="table-head">
                <th scope="col" className="w-12 px-5 py-2.5 font-semibold sm:px-6">
                  #
                </th>
                <th scope="col" className="px-2 py-2.5 font-semibold">
                  Product
                </th>
                <th scope="col" className="px-2 py-2.5 font-semibold">
                  Category
                </th>
                <th scope="col" className="px-2 py-2.5 text-right font-semibold">
                  Units
                </th>
                <th scope="col" className="px-2 py-2.5 text-right font-semibold">
                  Revenue
                </th>
                <th scope="col" className="px-5 py-2.5 text-right font-semibold sm:px-6">
                  Share
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const color = categoryColor(row.category, index)
                const rankStyle =
                  row.sales_rank === 1
                    ? 'bg-forest-900 text-lime'
                    : row.sales_rank <= 3
                      ? 'bg-sand-200 text-ink'
                      : 'bg-sand-100 text-ink-mute'
                return (
                  <tr key={row.product_id} className="table-row">
                    <td className="px-5 py-3 sm:px-6">
                      <span
                        className={`inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-1.5 text-[11px] font-semibold tabular-nums ${rankStyle}`}
                      >
                        {row.sales_rank}
                      </span>
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold"
                          style={{ backgroundColor: `${color}18`, color }}
                          aria-hidden="true"
                        >
                          {row.name.slice(0, 1)}
                        </span>
                        <div className="min-w-0">
                          <p className="max-w-[15rem] truncate text-[12px] font-semibold text-ink">
                            {row.name}
                          </p>
                          <p className="mt-0.5 text-[10px] uppercase tracking-[0.08em] text-ink-mute">
                            {row.sku} · rev rank #{row.revenue_rank}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-2 py-3">
                      <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-[11px] text-ink-soft">
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{ backgroundColor: color }}
                        />
                        {row.category}
                      </span>
                    </td>
                    <td className="num px-2 py-3 text-right text-[12px] font-semibold text-ink">
                      {formatNumber(row.units_sold)}
                    </td>
                    <td className="num px-2 py-3 text-right text-[12px] font-semibold text-ink">
                      {formatCurrency(row.revenue, { decimals: 0 })}
                    </td>
                    <td className="px-5 py-3 text-right sm:px-6">
                      <span className="num text-[10px] text-ink-mute">
                        {formatPercent(row.revenue_share_pct)}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        ) : (
          <div className="px-5 pb-6 sm:px-6">
            <EmptyState compact />
          </div>
        )}
      </div>
      <div className="mt-auto border-t border-line/70 px-5 py-3 text-[10px] text-ink-mute sm:px-6">
        Rank computed from <span className="font-semibold text-ink-soft">SUM(quantity)</span> in
        PostgreSQL · all values exclude cancelled and refunded orders.
      </div>
    </article>
  )
}
