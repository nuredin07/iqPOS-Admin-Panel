import type { CafeTable, Order, OrdersResponse } from '../types/models'
import { dayKey } from './format'

/**
 * Builds full orders from GET /api/orders. The endpoint does not return the stored
 * subtotal/total columns, so totals are computed exactly like the POS app does
 * (src/store.ts: subtotal → discountOf → total).
 */
export function buildOrders({ orders, items, payments }: OrdersResponse): Order[] {
  const itemsBy = new Map<string, OrdersResponse['items']>()
  for (const i of items) itemsBy.set(i.order_id, [...(itemsBy.get(i.order_id) ?? []), i])
  const paysBy = new Map<string, OrdersResponse['payments']>()
  for (const p of payments) paysBy.set(p.order_id, [...(paysBy.get(p.order_id) ?? []), p])

  return orders
    .map((o) => {
      const its = (itemsBy.get(o.id) ?? []).map((i) => {
        const unitPrice = Number(i.unit_price)
        const qty = Number(i.quantity)
        return {
          id: i.id,
          name: i.product_name,
          qty,
          unitPrice,
          lineTotal: unitPrice * qty,
          modifiers: i.modifiers ? String(i.modifiers).split(', ').filter(Boolean) : [],
          note: i.note ?? '',
          paid: !!i.is_paid,
        }
      })
      const pays = (paysBy.get(o.id) ?? [])
        .map((p) => ({
          id: p.id,
          method: p.payment_method,
          amount: Number(p.amount),
          status: p.status,
          createdBy: p.created_by,
          createdAt: new Date(p.created_at),
          reason: p.reason,
        }))
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())

      const subtotal = its.reduce((a, i) => a + i.lineTotal, 0)
      const discount = o.discount_type ? { type: o.discount_type, value: Number(o.discount_value) } : null
      const discountAmount = discount
        ? Math.min(subtotal, discount.type === 'pct' ? Math.round((subtotal * discount.value) / 100) : discount.value)
        : 0
      const paid = pays.reduce(
        (a, p) => a + (p.status === 'completed' ? p.amount : p.status === 'refunded' ? -p.amount : 0),
        0,
      )
      return {
        id: o.id,
        no: o.order_no,
        tableId: o.table_id,
        type: o.order_type,
        status: o.status,
        createdAt: new Date(o.created_at),
        paidAt: o.paid_at ? new Date(o.paid_at) : null,
        createdBy: o.created_by,
        billRequested: !!o.bill_requested,
        discount,
        items: its,
        payments: pays,
        subtotal,
        discountAmount,
        total: subtotal - discountAmount,
        paid,
      } satisfies Order
    })
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
}

export const orderLabel = (o: Order, tables: CafeTable[]) =>
  o.tableId ? (tables.find((t) => t.id === o.tableId)?.name ?? 'Table') : o.type === 'qr' ? 'QR order' : 'Takeaway'

export const orderNo = (o: Order) => (o.no ? `#${o.no}` : `#${o.id.slice(0, 6)}`)

/** Revenue counts money actually taken: completed payments minus refunds (by payment date). */
export function revenueOf(orders: Order[], from?: Date, to?: Date) {
  let sum = 0
  for (const o of orders)
    for (const p of o.payments) {
      if (from && p.createdAt < from) continue
      if (to && p.createdAt > to) continue
      if (p.status === 'completed') sum += p.amount
      else if (p.status === 'refunded') sum -= p.amount
    }
  return sum
}

export const startOfDay = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
export const endOfDay = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59, 999)
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

/** Daily revenue series covering [from, to], zero-filled. */
export function dailyRevenue(orders: Order[], from: Date, to: Date) {
  const buckets = new Map<string, number>()
  for (let d = startOfDay(from); d <= to; d = addDays(d, 1)) buckets.set(dayKey(d), 0)
  for (const o of orders)
    for (const p of o.payments) {
      const k = dayKey(p.createdAt)
      if (!buckets.has(k)) continue
      const v = p.status === 'completed' ? p.amount : p.status === 'refunded' ? -p.amount : 0
      buckets.set(k, buckets.get(k)! + v)
    }
  return [...buckets].map(([day, revenue]) => ({ day, date: new Date(`${day}T00:00:00`), revenue }))
}

/** Product popularity across non-cancelled orders. */
export function popularProducts(orders: Order[]) {
  const map = new Map<string, { name: string; qty: number; revenue: number }>()
  for (const o of orders) {
    if (o.status === 'cancelled') continue
    for (const i of o.items) {
      const cur = map.get(i.name) ?? { name: i.name, qty: 0, revenue: 0 }
      cur.qty += i.qty
      cur.revenue += i.lineTotal
      map.set(i.name, cur)
    }
  }
  return [...map.values()].sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
}

export type TableState = 'Available' | 'Occupied' | 'Bill requested' | 'Reserved' | 'Cleaning'

/** Same rule as the POS app (src/store.ts tableStatus). */
export function tableState(t: CafeTable, orders: Order[]): { state: TableState; order?: Order } {
  const order = orders.find((o) => o.tableId === t.id && o.status === 'open')
  if (order) return { state: order.billRequested ? 'Bill requested' : 'Occupied', order }
  return { state: t.cleaning ? 'Cleaning' : t.reserved ? 'Reserved' : 'Available' }
}

export function toCsv(rows: (string | number)[][]) {
  return rows
    .map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : String(c))).join(','))
    .join('\n')
}

export function downloadFile(name: string, content: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  URL.revokeObjectURL(url)
}

/** Payment state derived from the order's payment rows. */
export function paymentState(o: Order): { label: string; tone: 'good' | 'warn' | 'bad' | 'neutral' } {
  if (o.status === 'cancelled') return { label: 'Void', tone: 'neutral' }
  if (o.payments.some((p) => p.status === 'refunded')) return { label: 'Refunded', tone: 'bad' }
  if (o.total > 0 && o.paid >= o.total) return { label: 'Paid', tone: 'good' }
  if (o.paid > 0) return { label: 'Partially paid', tone: 'warn' }
  if (o.payments.some((p) => p.status === 'pending')) return { label: 'Pending', tone: 'warn' }
  return { label: 'Unpaid', tone: 'neutral' }
}

export const paymentMethods = (o: Order) =>
  [...new Set(o.payments.filter((p) => p.status !== 'refunded').map((p) => (p.method === 'cash' ? 'Cash' : 'Card')))].join(' + ') || '—'
