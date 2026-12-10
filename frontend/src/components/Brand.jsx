export function BrandMark({ size = 40 }) {
  return (
    <span
      className="inline-flex items-center justify-center rounded-xl bg-lime text-forest-950 shadow-[0_10px_24px_-12px_rgba(201,241,109,0.8)]"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" width={size * 0.62} height={size * 0.62} fill="none">
        <path
          d="M8 35h12l6-16 11 29 6-13h13"
          stroke="currentColor"
          strokeWidth="5.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

export default function Brand({ compact = false }) {
  return (
    <div className="flex items-center gap-3">
      <BrandMark size={compact ? 34 : 40} />
      <div className="leading-none">
        <div className="font-display text-[22px] font-semibold tracking-tight text-sand-50">
          Stock<span className="text-lime">Pulse</span>
        </div>
        <div className="mt-1.5 text-[9px] font-semibold uppercase tracking-[0.24em] text-sand-50/45">
          Commerce intelligence
        </div>
      </div>
    </div>
  )
}
