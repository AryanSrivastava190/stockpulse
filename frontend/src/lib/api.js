import { filtersToQuery } from './filters'

export const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(
  /\/+$/,
  '',
)

export const API_DOCS_URL = `${API_BASE}/docs`

export class ApiError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

async function fetchJson(path, { signal } = {}) {
  let response
  try {
    response = await fetch(`${API_BASE}${path}`, {
      signal,
      headers: { Accept: 'application/json' },
    })
  } catch (error) {
    if (error.name === 'AbortError') throw error
    throw new ApiError(
      'Cannot reach the analytics API. Check that the backend is running and CORS allows this origin.',
      0,
    )
  }

  if (!response.ok) {
    let detail = `Request failed with status ${response.status}`
    try {
      const body = await response.json()
      if (typeof body?.detail === 'string') detail = body.detail
      else if (Array.isArray(body?.detail) && body.detail[0]?.msg) detail = body.detail[0].msg
    } catch {
      /* keep the status-based message */
    }
    throw new ApiError(detail, response.status)
  }
  return response.json()
}

export async function loadDashboard(filters, { signal } = {}) {
  const query = filtersToQuery(filters)
  const calls = {
    health: fetchJson('/api/health', { signal }),
    kpis: fetchJson(`/api/analytics/kpis?${query}`, { signal }),
    trend: fetchJson(`/api/analytics/revenue-trend?${query}`, { signal }),
    topProducts: fetchJson(`/api/analytics/top-products?${query}&limit=8`, { signal }),
    categories: fetchJson(`/api/analytics/category-performance?${query}`, { signal }),
    inventory: fetchJson(`/api/analytics/low-stock?${query}&limit=7`, { signal }),
    customers: fetchJson(`/api/analytics/customers/top?${query}&limit=7`, { signal }),
    repeat: fetchJson(`/api/analytics/customers/repeat?${query}`, { signal }),
    cancellations: fetchJson(`/api/analytics/cancellations?${query}`, { signal }),
    declining: fetchJson(`/api/analytics/declining-products?${query}&limit=5`, { signal }),
  }

  const keys = Object.keys(calls)
  const results = await Promise.all(keys.map((key) => calls[key]))
  return Object.fromEntries(keys.map((key, index) => [key, results[index]]))
}

export async function loadMeta({ signal } = {}) {
  return fetchJson('/api/meta', { signal })
}
