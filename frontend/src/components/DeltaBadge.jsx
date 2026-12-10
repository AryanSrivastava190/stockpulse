import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { formatDelta, toNumber } from '../lib/format'

export default function DeltaBadge({
  value,
  lowerIsBetter = false,
  dark = false,
  className = '',
}) {
  const number = toNumber(value)
  if (number === null) {
    return (
      <span
        className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold ${
          dark ? 'bg-white/10 text-white/60' : 'bg-sand-100 text-ink-mute'
        } ${className}`}
      >
        <Minus size={11} /> No prior data
      </span>
    )
  }

  const isPositive = lowerIsBetter ? number < 0 : number > 0
  const isNegative = lowerIsBetter ? number > 0 : number < 0
  const Icon = number === 0 ? Minus : number > 0 ? ArrowUpRight : ArrowDownRight

  const tone = isPositive
    ? dark
      ? 'bg-lime/20 text-lime'
      : 'bg-meadow-soft text-meadow'
    : isNegative
      ? dark
        ? 'bg-brick/25 text-[#ffc9ba]'
        : 'bg-brick-soft text-brick'
      : dark
        ? 'bg-white/10 text-white/70'
        : 'bg-sand-100 text-ink-mute'

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold tabular-nums ${tone} ${className}`}
    >
      <Icon size={11} strokeWidth={2.4} />
      {formatDelta(number)}
    </span>
  )
}
