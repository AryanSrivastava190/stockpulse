import { SearchX } from 'lucide-react'

export default function EmptyState({
  title = 'Nothing in this window',
  message = 'Try widening the date range or clearing the category filter.',
  compact = false,
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border border-dashed border-sand-300 bg-sand-50/60 text-center ${
        compact ? 'gap-2 px-4 py-8' : 'gap-3 px-6 py-14'
      }`}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sand-200 text-ink-mute">
        <SearchX size={18} strokeWidth={1.8} />
      </span>
      <div>
        <p className="text-sm font-semibold text-ink">{title}</p>
        <p className="mt-1 max-w-xs text-xs leading-relaxed text-ink-mute">{message}</p>
      </div>
    </div>
  )
}
