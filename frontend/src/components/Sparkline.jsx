import { useId } from 'react'
import { toNumber } from '../lib/format'

export default function Sparkline({ values = [], color = '#1a4b38', className = '' }) {
  const rawId = useId().replace(/[:]/g, '')
  const clean = values.map(toNumber).filter((value) => value !== null)
  if (clean.length < 2) return <div className={`h-9 ${className}`} aria-hidden="true" />

  const width = 100
  const height = 32
  const min = Math.min(...clean)
  const max = Math.max(...clean)
  const range = max - min || 1
  const points = clean.map((value, index) => {
    const x = (index / (clean.length - 1)) * width
    const y = height - 4 - ((value - min) / range) * (height - 9)
    return [x, y]
  })
  const line = points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ')
  const area = `M0,${height} L${points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' L')} L${width},${height} Z`
  const [lastX, lastY] = points[points.length - 1]

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={`h-9 w-full overflow-visible ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`spark-${rawId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.22" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#spark-${rawId})`} />
      <polyline
        points={line}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        vectorEffect="non-scaling-stroke"
      />
      <circle cx={lastX} cy={lastY} r="2.6" fill={color} vectorEffect="non-scaling-stroke" />
    </svg>
  )
}
