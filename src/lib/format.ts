// The POS app shows prices in Macedonian denars ("ден"), whole numbers.
const num = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })

export const money = (n: number) => `${num.format(Math.round(n))} ден`
export const moneyCompact = (n: number) => `${Math.abs(n) >= 10000 ? compact.format(n) : num.format(Math.round(n))} ден`
export const count = (n: number) => num.format(n)

export const dateTime = (d: Date) =>
  d.toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
export const dateShort = (d: Date) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
export const dateLong = (d: Date) => d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })
export const time = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })

export function relative(d: Date) {
  const s = Math.round((Date.now() - d.getTime()) / 1000)
  if (s < 60) return 'just now'
  const m = Math.round(s / 60)
  if (m < 60) return `${m} min ago`
  const h = Math.round(m / 60)
  if (h < 24) return `${h} h ago`
  const days = Math.round(h / 24)
  return days < 30 ? `${days} d ago` : dateLong(d)
}

/** yyyy-mm-dd in local time, for <input type="date"> and day bucketing. */
export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('') || '?'

export const roleLabel = { owner: 'Owner', manager: 'Manager', waiter: 'Waiter' } as const
export const orderTypeLabel = { 'dine-in': 'Dine-in', takeaway: 'Takeaway', qr: 'QR self-order' } as const

/** Same rule as the server's business-code validation (server/admin.ts SLUG_RE). */
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,40}$/
export const toSlug = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 41)
