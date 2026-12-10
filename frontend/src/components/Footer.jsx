import { ArrowUpRight, Database, Layers3 } from 'lucide-react'
import { API_DOCS_URL } from '../lib/api'
import { BrandMark } from './Brand'

export default function Footer() {
  return (
    <footer className="mt-14 border-t border-line/80 pt-7">
      <div className="flex flex-wrap items-start justify-between gap-8">
        <div className="max-w-sm">
          <div className="flex items-center gap-2.5">
            <BrandMark size={30} />
            <span className="font-display text-lg font-semibold tracking-tight text-ink">
              Stock<span className="text-meadow">Pulse</span>
            </span>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-ink-mute">
            Sales and inventory intelligence computed end-to-end in PostgreSQL. The API is
            read-only; every figure is aggregated server-side and rendered without client-side
            metric math.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-x-10 gap-y-6 text-[11px] sm:grid-cols-3">
          <div>
            <p className="eyebrow">Stack</p>
            <ul className="mt-2.5 space-y-1.5 text-ink-soft">
              <li className="flex items-center gap-1.5">
                <Database size={11} className="text-ink-mute" /> PostgreSQL 16
              </li>
              <li>FastAPI + psycopg</li>
              <li className="flex items-center gap-1.5">
                <Layers3 size={11} className="text-ink-mute" /> React + Tailwind
              </li>
            </ul>
          </div>
          <div>
            <p className="eyebrow">Analytics</p>
            <ul className="mt-2.5 space-y-1.5 text-ink-soft">
              <li>CTEs &amp; window functions</li>
              <li>FILTER aggregates</li>
              <li>Date-window comparisons</li>
            </ul>
          </div>
          <div>
            <p className="eyebrow">Reference</p>
            <ul className="mt-2.5 space-y-1.5 text-ink-soft">
              <li>
                <a
                  href={API_DOCS_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 transition hover:text-ink"
                >
                  FastAPI docs <ArrowUpRight size={11} />
                </a>
              </li>
              <li>Schema &amp; query notes</li>
              <li>Deterministic seed data</li>
            </ul>
          </div>
        </div>
      </div>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 py-4 text-[10px] text-ink-mute">
        <span>© {new Date().getFullYear()} StockPulse · analytical demonstration</span>
        <span className="uppercase tracking-[0.14em]">Synthetic dataset · read-only API</span>
      </div>
    </footer>
  )
}
