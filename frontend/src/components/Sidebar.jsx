import { useEffect, useState } from 'react'
import {
  BookOpen,
  Boxes,
  ChartNoAxesColumnIncreasing,
  Database,
  LayoutDashboard,
  Package,
  ShieldAlert,
  UsersRound,
  X,
} from 'lucide-react'
import Brand from './Brand'
import { API_DOCS_URL } from '../lib/api'
import { formatDate } from '../lib/format'

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'revenue', label: 'Revenue & mix', icon: ChartNoAxesColumnIncreasing },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'inventory', label: 'Inventory', icon: Boxes },
  { id: 'customers', label: 'Customers', icon: UsersRound },
  { id: 'operations', label: 'Operations', icon: ShieldAlert },
]

export default function Sidebar({ open, onClose, health, meta, ready = false }) {
  const [active, setActive] = useState('overview')
  const online = health?.status === 'ok'

  useEffect(() => {
    const targets = NAV_ITEMS.map((item) => document.getElementById(item.id)).filter(Boolean)
    if (!targets.length) return undefined

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)
        if (visible[0]) setActive(visible[0].target.id)
      },
      { rootMargin: '-22% 0px -60% 0px', threshold: [0.05, 0.25, 0.5] },
    )
    targets.forEach((target) => observer.observe(target))
    return () => observer.disconnect()
  }, [meta, ready])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-forest-950/50 backdrop-blur-sm transition-opacity lg:hidden ${
          open ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col overflow-hidden bg-forest-950 text-sand-50 transition-transform duration-300 ease-out lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Primary navigation"
      >
        <div
          className="pointer-events-none absolute inset-0 opacity-70"
          style={{
            background:
              'radial-gradient(420px 260px at 20% -5%, rgba(201,241,109,0.18), transparent 60%), radial-gradient(300px 260px at 100% 70%, rgba(61,122,92,0.32), transparent 65%)',
          }}
        />
        <div className="relative flex items-center justify-between px-6 pb-6 pt-7">
          <Brand />
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-sand-50/60 transition hover:bg-white/10 hover:text-sand-50 lg:hidden"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        </div>

        <div className="relative mx-5 mb-6 flex items-center justify-between rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5">
          <span className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-sand-50/65">
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                online ? 'bg-lime shadow-[0_0_0_4px_rgba(201,241,109,0.14)]' : 'bg-brick'
              }`}
            />
            {online ? 'Live warehouse' : 'API offline'}
          </span>
          <span className="text-[10px] tabular-nums text-sand-50/45">
            {online ? `${health.latency_ms} ms` : '—'}
          </span>
        </div>

        <nav className="relative flex-1 px-3" aria-label="Sections">
          <p className="px-3 pb-2 text-[9px] font-semibold uppercase tracking-[0.22em] text-sand-50/35">
            Workspace
          </p>
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              const isActive = active === item.id
              return (
                <li key={item.id}>
                  <a
                    href={`#${item.id}`}
                    onClick={onClose}
                    aria-current={isActive ? 'page' : undefined}
                    className={`group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] font-medium transition ${
                      isActive
                        ? 'bg-white/[0.09] text-sand-50 shadow-[inset_0_0_0_1px_rgba(255,255,255,0.06)]'
                        : 'text-sand-50/60 hover:bg-white/[0.05] hover:text-sand-50'
                    }`}
                  >
                    <Icon
                      size={16}
                      strokeWidth={1.9}
                      className={isActive ? 'text-lime' : 'text-sand-50/45 group-hover:text-sand-50/80'}
                    />
                    <span>{item.label}</span>
                    {isActive ? (
                      <span className="ml-auto h-1.5 w-1.5 rounded-full bg-lime" aria-hidden="true" />
                    ) : null}
                  </a>
                </li>
              )
            })}
          </ul>

          <div className="mt-7 rounded-2xl border border-white/10 bg-white/[0.04] p-4">
            <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-lime">
              <Database size={13} strokeWidth={2} />
              SQL-native
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-sand-50/55">
              Every card is aggregated by PostgreSQL with joins, CTEs, window functions and
              filters.
            </p>
            {meta ? (
              <p className="mt-3 border-t border-white/10 pt-3 text-[10px] text-sand-50/45">
                Data through {formatDate(meta.default_end)}
              </p>
            ) : null}
          </div>
        </nav>

        <div className="relative px-5 py-5">
          <a
            href={API_DOCS_URL}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-between rounded-xl px-3 py-2.5 text-[11px] font-medium text-sand-50/55 transition hover:bg-white/[0.05] hover:text-sand-50"
          >
            <span className="flex items-center gap-2">
              <BookOpen size={14} strokeWidth={1.9} />
              FastAPI reference
            </span>
            <span className="text-[10px] uppercase tracking-widest text-sand-50/30">v1.0</span>
          </a>
          <p className="mt-2 px-3 text-[10px] leading-relaxed text-sand-50/30">
            FastAPI · PostgreSQL · React. Read-only analytics.
          </p>
        </div>
      </aside>
    </>
  )
}
