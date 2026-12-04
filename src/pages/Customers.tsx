import { useMemo } from 'react'
import { Clock, Info, QrCode, ShoppingBag, UserRound, UtensilsCrossed } from 'lucide-react'
import { useCafe } from '../context/CafeContext'
import CafeGate from '../components/CafeGate'
import { Card, EmptyState, ErrorState, LoadingState, Notice, PageHeader, StatCard } from '../components/ui'
import { count, money, orderTypeLabel } from '../lib/format'
import type { OrderType } from '../types/models'

const ICONS: Record<OrderType, typeof UtensilsCrossed> = { 'dine-in': UtensilsCrossed, takeaway: ShoppingBag, qr: QrCode }

function CustomersView() {
  const { orders } = useCafe()
  const all = useMemo(() => orders.data ?? [], [orders.data])

  const channels = useMemo(() => {
    const valid = all.filter((o) => o.status !== 'cancelled')
    return (['dine-in', 'takeaway', 'qr'] as const).map((t) => {
      const os = valid.filter((o) => o.type === t)
      const total = os.reduce((a, o) => a + o.total, 0)
      return { type: t, orders: os.length, total, avg: os.length ? total / os.length : 0 }
    })
  }, [all])

  const busiest = useMemo(() => {
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
    const byDay = new Array(7).fill(0) as number[]
    const byHour = new Array(24).fill(0) as number[]
    for (const o of all) {
      if (o.status === 'cancelled') continue
      byDay[o.createdAt.getDay()]++
      byHour[o.createdAt.getHours()]++
    }
    const d = byDay.indexOf(Math.max(...byDay))
    const h = byHour.indexOf(Math.max(...byHour))
    return all.length ? { day: days[d], hour: `${String(h).padStart(2, '0')}:00–${String((h + 1) % 24).padStart(2, '0')}:00` } : null
  }, [all])

  if (orders.loading && !orders.data) return <LoadingState />
  if (orders.error && !orders.data) return <ErrorState message={orders.error} onRetry={orders.reload} />

  return (
    <div className="stack">
      <Notice icon={Info}>
        Your POS doesn’t store customer profiles (no names, contacts or loyalty data — orders are anonymous). Below are guest insights computed from your orders instead. A customer list
        will appear here once the backend records customers.
      </Notice>

      <div className="grid grid-stats">
        {channels.map((c) => (
          <StatCard key={c.type} label={`${orderTypeLabel[c.type]} guests`} icon={ICONS[c.type]} value={count(c.orders)} foot={`${money(c.total)} · avg ${money(c.avg)}`} />
        ))}
        <StatCard label="Busiest time" icon={Clock} value={busiest ? busiest.day : '—'} foot={busiest ? `Peak hour ${busiest.hour}` : 'No orders yet'} />
      </div>

      <Card>
        <EmptyState
          icon={UserRound}
          title="No customer records"
          description="Customer management needs customer data in your POS database (e.g. a customers table linked to orders). Nothing was invented here — this page will use real endpoints when they exist."
        />
      </Card>
    </div>
  )
}

export default function Customers() {
  return (
    <>
      <PageHeader title="Customers" description="Guest insights from your POS orders." />
      <CafeGate feature="Guest insights">
        <CustomersView />
      </CafeGate>
    </>
  )
}
