export const CATEGORY_COLORS = [
  '#12382a',
  '#3f7a61',
  '#8bb9a0',
  '#c9f16d',
  '#d99a3d',
  '#bd5b43',
  '#7c93a8',
  '#bfb49a',
]

export function categoryColor(name, index = 0) {
  const map = {
    Electronics: '#12382a',
    'Home & Kitchen': '#3f7a61',
    'Sports & Outdoors': '#8bb9a0',
    'Beauty & Personal Care': '#c9f16d',
    Fashion: '#d99a3d',
    'Books & Stationery': '#7c93a8',
    'Toys & Games': '#bd5b43',
    'Grocery & Gourmet': '#bfb49a',
  }
  return map[name] ?? CATEGORY_COLORS[index % CATEGORY_COLORS.length]
}

export const STOCK_STYLES = {
  out_of_stock: {
    label: 'Out of stock',
    badge: 'bg-brick-soft text-brick',
    dot: '#bd5b43',
  },
  critical: {
    label: 'Critical',
    badge: 'bg-amber-soft text-amber',
    dot: '#d99a3d',
  },
  low: {
    label: 'Low',
    badge: 'bg-sand-200 text-ink-soft',
    dot: '#bfb49a',
  },
  healthy: {
    label: 'Healthy',
    badge: 'bg-meadow-soft text-meadow',
    dot: '#3f7a61',
  },
}

export const ORDER_STATUS_COLORS = {
  completed: '#12382a',
  shipped: '#3f7a61',
  pending: '#d99a3d',
  cancelled: '#bd5b43',
  refunded: '#7c93a8',
}

export const SEGMENT_STYLES = {
  VIP: 'bg-forest-900 text-lime',
  Loyal: 'bg-meadow-soft text-meadow',
  Repeat: 'bg-sand-200 text-ink-soft',
  'One-time': 'bg-sand-100 text-ink-mute',
}

export const RISK_STYLES = {
  severe: 'bg-brick-soft text-brick',
  high: 'bg-amber-soft text-amber',
  watch: 'bg-sand-200 text-ink-soft',
}
