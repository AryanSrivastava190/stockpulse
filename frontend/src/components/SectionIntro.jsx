export default function SectionIntro({ index, title, description, id }) {
  return (
    <div id={id} className="mb-4 mt-10 flex flex-wrap items-end justify-between gap-3 scroll-mt-28">
      <div className="flex items-center gap-3">
        <span className="flex h-7 min-w-7 items-center justify-center rounded-lg bg-forest-900 px-1.5 font-display text-[11px] font-semibold text-lime">
          {index}
        </span>
        <div>
          <h2 className="font-display text-xl font-semibold tracking-tight text-ink sm:text-2xl">
            {title}
          </h2>
          {description ? (
            <p className="mt-0.5 text-xs leading-relaxed text-ink-mute">{description}</p>
          ) : null}
        </div>
      </div>
      <span className="hidden h-px flex-1 bg-gradient-to-r from-line to-transparent sm:block" />
    </div>
  )
}
