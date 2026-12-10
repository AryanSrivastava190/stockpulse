export const PRESETS = [
  { key: '30d', label: '30D', title: 'Last 30 days' },
  { key: '90d', label: '90D', title: 'Last 90 days' },
  { key: '12m', label: '12M', title: 'Last 12 months' },
  { key: 'all', label: 'All', title: 'All time' },
]

export function subtractDays(isoDate, days) {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() - days)
  return date.toISOString().slice(0, 10)
}

export function presetStart(key, meta) {
  if (!meta) return null
  switch (key) {
    case '30d':
      return subtractDays(meta.default_end, 29)
    case '90d':
      return subtractDays(meta.default_end, 89)
    case '12m':
      return meta.default_start
    case 'all':
      return meta.min_order_date
    default:
      return meta.default_start
  }
}

export function activePreset(filters, meta) {
  if (!filters || !meta || filters.end !== meta.default_end) return null
  return (
    PRESETS.find((preset) => presetStart(preset.key, meta) === filters.start)?.key ?? null
  )
}

export function defaultFilters(meta) {
  return {
    start: meta.default_start,
    end: meta.default_end,
    categoryId: null,
  }
}

function isValidIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value || '')) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function filtersFromUrl(search, meta) {
  const fallback = defaultFilters(meta)
  const params = new URLSearchParams(search)
  const start = params.get('start')
  const end = params.get('end')
  const rawCategory = params.get('category')
  const categoryId = rawCategory ? Number(rawCategory) : null
  const validCategory =
    categoryId && meta.categories.some((category) => category.id === categoryId)
      ? categoryId
      : null

  if (!isValidIsoDate(start) || !isValidIsoDate(end) || start > end) {
    return { ...fallback, categoryId: validCategory }
  }
  return { start, end, categoryId: validCategory }
}

export function filtersToQuery(filters, { includeCategory = true } = {}) {
  const params = new URLSearchParams()
  params.set('start', filters.start)
  params.set('end', filters.end)
  if (includeCategory && filters.categoryId) {
    params.set('category_id', String(filters.categoryId))
  }
  return params.toString()
}

export function filtersToUrl(filters) {
  const params = new URLSearchParams()
  params.set('start', filters.start)
  params.set('end', filters.end)
  if (filters.categoryId) params.set('category', String(filters.categoryId))
  return `?${params.toString()}`
}
