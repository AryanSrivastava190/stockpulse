const currencyFormatter = (decimals) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })

const compactCurrencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
})

const numberFormatter = new Intl.NumberFormat('en-US')

const compactNumberFormatter = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 1,
})

export function toNumber(value) {
  if (value === null || value === undefined || value === '') return null
  const number = typeof value === 'string' ? Number(value) : value
  return Number.isFinite(number) ? number : null
}

export function formatCurrency(value, { decimals = 2, compact = false } = {}) {
  const number = toNumber(value)
  if (number === null) return '—'
  return compact ? compactCurrencyFormatter.format(number) : currencyFormatter(decimals).format(number)
}

export function formatNumber(value, { compact = false } = {}) {
  const number = toNumber(value)
  if (number === null) return '—'
  return compact ? compactNumberFormatter.format(number) : numberFormatter.format(number)
}

export function formatPercent(value, { decimals = 1, sign = false } = {}) {
  const number = toNumber(value)
  if (number === null) return '—'
  const formatted = `${Math.abs(number).toFixed(decimals)}%`
  if (!sign) return number < 0 ? `-${formatted}` : formatted
  if (number > 0) return `+${formatted}`
  if (number < 0) return `-${formatted}`
  return formatted
}

export function formatDelta(value, { decimals = 1 } = {}) {
  return formatPercent(value, { decimals, sign: true })
}

export function formatPoints(value, { decimals = 2 } = {}) {
  const number = toNumber(value)
  if (number === null) return '—'
  const sign = number > 0 ? '+' : number < 0 ? '−' : ''
  return `${sign}${Math.abs(number).toFixed(decimals)} pp`
}

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
})

const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
})

const monthFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  year: '2-digit',
  timeZone: 'UTC',
})

export function formatDate(value) {
  if (!value) return '—'
  const date = value.length === 10 ? new Date(`${value}T00:00:00Z`) : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return dateFormatter.format(date)
}

export function formatShortDate(value) {
  if (!value) return '—'
  const date = value.length === 10 ? new Date(`${value}T00:00:00Z`) : new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return shortDateFormatter.format(date)
}

export function formatMonth(value) {
  if (!value) return ''
  const date = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return value
  return monthFormatter.format(date)
}

export function formatDateRange(start, end) {
  if (!start || !end) return '—'
  if (start === end) return formatDate(start)
  const startDate = new Date(`${start}T00:00:00Z`)
  const endDate = new Date(`${end}T00:00:00Z`)
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) return '—'
  if (startDate.getUTCFullYear() === endDate.getUTCFullYear()) {
    return `${shortDateFormatter.format(startDate)} – ${dateFormatter.format(endDate)}`
  }
  return `${dateFormatter.format(startDate)} – ${dateFormatter.format(endDate)}`
}

export function formatRefreshTime(value) {
  if (!value) return ''
  return new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  }).format(value)
}

export function formatDays(value) {
  const number = toNumber(value)
  if (number === null) return '—'
  if (number >= 100) return `${Math.round(number)}d`
  return `${number.toFixed(1)}d`
}

export function initials(name = '') {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('')
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${formatNumber(count)} ${Number(count) === 1 ? singular : plural}`
}
