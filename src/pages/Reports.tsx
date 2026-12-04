import { useMemo, useState } from 'react'
import { BadgePercent, ClipboardList, Download, Package, Receipt, RotateCcw, Wallet } from 'lucide-react'
import { useCafe } from '../context/CafeContext'
import CafeGate from '../components/CafeGate'
import { MoneyBars, RevenueChart } from '../components/charts'
import { Card, EmptyState, ErrorState, LoadingState, PageHeader, Segmented, StatCard, Button } from '../components/ui'
import { addDays, dailyRevenue, downloadFile, endOfDay, popularProducts, revenueOf, startOfDay, toCsv } from '../lib/orders'
import { count, dayKey, money, orderTypeLabel } from '../lib/format'

type Range = '7' | '30' | '90' | 'all'

function Share({ rows, empty }: { rows: { label: string; value: number; sub?: string }[]; empty: string }) {
  const max = Math.max(0, ...rows.map((r) => r.value))
  if (!rows.length || max === 0) return <EmptyState title={empty} />
  return (
    <div className="list">
      {rows.map((r) => (
        <div key={r.label} className="list-item" style={{ display: 'block' }}>
          <div className="row-between" style={{ marginBottom: 6 }}>
            <b className="truncate">{r.label}</b>
            <span className="num" style={{ fontSize: 13 }}>
              <b>{money(r.value)}</b>
              {r.sub && <span className="faint"> · {r.sub}</span>}
            </span>
          </div>
          <div className="bar-track">
            <div className="bar-fill" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function ReportsView() {
  const { orders, menu, staffName, selected } = useCafe()
  const [range, setRange] = useState<Range>('30')
  const all = useMemo(() => orders.data ?? [], [orders.data])

  const { from, to, scoped } = useMemo(() => {
    const to = endOfDay()
    const earliest = all.length ? startOfDay(all[all.length - 1].createdAt) : startOfDay()
    const from = range === 'all' ? earliest : addDays(startOfDay(), -(Number(range) - 1))
    return { from, to, scoped: all.filter((o) => o.createdAt >= from && o.createdAt <= to) }
  }, [all, range])

  const r = useMemo(() => {
    const valid = scoped.filter((o) => o.status !== 'cancelled')
    const paid = scoped.filter((o) => o.status === 'paid')
    const revenue = revenueOf(all, from, to)
    const refunds = all.flatMap((o) => o.payments).filter((p) => p.status === 'refunded' && p.createdAt >= from && p.createdAt <= to).reduce((a, p) => a + p.amount, 0)
    const discounts = valid.reduce((a, o) => a + o.discountAmount, 0)
    const itemsSold = valid.reduce((a, o) => a + o.items.reduce((b, i) => b + i.qty, 0), 0)
    const aov = paid.length ? paid.reduce((a, o) => a + o.total, 0) / paid.length : 0

    const hours = Array.from({ length: 24 }, (_, h) => ({ hour: String(h), revenue: 0 }))
    for (const o of valid) hours[o.createdAt.getHours()].revenue += o.total
    const firstH = hours.findIndex((h) => h.revenue > 0)
    const lastH = 23 - [...hours].reverse().findIndex((h) => h.revenue > 0)
    const hourly = firstH === -1 ? [] : hours.slice(Math.max(0, firstH - 1), Math.min(24, lastH + 2))

    const catOf = new Map((menu.data ?? []).map((m) => [m.name, m.category]))
    const byCat = new Map<string, number>()
    for (const o of valid) for (const i of o.items) byCat.set(catOf.get(i.name) ?? 'Other', (byCat.get(catOf.get(i.name) ?? 'Other') ?? 0) + i.lineTotal)

    const byStaff = new Map<string, { orders: number; total: number }>()
    for (const o of valid) {
      const k = staffName(o.createdBy)
      const cur = byStaff.get(k) ?? { orders: 0, total: 0 }
      cur.orders++
      cur.total += o.total
      byStaff.set(k, cur)
    }
    const byType = (['dine-in', 'takeaway', 'qr'] as const).map((t) => {
      const os = valid.filter((o) => o.type === t)
      return { label: orderTypeLabel[t], value: os.reduce((a, o) => a + o.total, 0), sub: `${os.length} orders` }
    })

    return {
      valid,
      paid,
      revenue,
      refunds,
      discounts,
      itemsSold,
      aov,
      hourly,
      categories: [...byCat].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
      staff: [...byStaff].map(([label, v]) => ({ label, value: v.total, sub: `${v.orders} orders` })).sort((a, b) => b.value - a.value),
      byType: byType.filter((t) => t.value > 0),
      products: popularProducts(scoped),
      daily: dailyRevenue(all, from, to),
    }
  }, [scoped, all, from, to, menu.data, staffName])

  if (orders.loading && !orders.data) return <LoadingState label="Crunching numbers…" />
  if (orders.error && !orders.data) return <ErrorState message={orders.error} onRetry={orders.reload} />

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['Report', selected?.name ?? '', `${dayKey(from)} to ${dayKey(to)}`],
      [],
      ['Date', 'Revenue (ден)'],
      ...r.daily.map((d) => [d.day, d.revenue]),
      [],
      ['Product', 'Quantity', 'Revenue (ден)'],
      ...r.products.map((p) => [p.name, p.qty, p.revenue]),
    ]
    downloadFile(`report-${selected?.slug ?? 'cafe'}-${dayKey(from)}_${dayKey(to)}.csv`, toCsv(rows))
  }
  const totalProductRevenue = r.products.reduce((a, p) => a + p.revenue, 0)

  return (
    <div className="stack">
      <div className="row-between wrap">
        <Segmented
          value={range}
          onChange={setRange}
          options={[
            { value: '7', label: 'Last 7 days' },
            { value: '30', label: 'Last 30 days' },
            { value: '90', label: 'Last 90 days' },
            { value: 'all', label: 'All time' },
          ]}
        />
        <Button icon={Download} onClick={exportCsv} disabled={!all.length}>
          Export CSV
        </Button>
      </div>

      <div className="grid grid-stats">
        <StatCard label="Net revenue" icon={Wallet} value={money(r.revenue)} foot="Payments taken minus refunds" />
        <StatCard label="Orders" icon={ClipboardList} value={count(r.valid.length)} foot={`${r.paid.length} paid`} />
        <StatCard label="Average order" icon={Receipt} value={money(r.aov)} foot="Paid orders" />
        <StatCard label="Items sold" icon={Package} value={count(r.itemsSold)} foot={`${r.products.length} different products`} />
        <StatCard label="Discounts given" icon={BadgePercent} value={money(r.discounts)} foot="On non-cancelled orders" />
        <StatCard label="Refunds" icon={RotateCcw} value={money(r.refunds)} foot="Refunded payments" />
      </div>

      <Card title="Revenue over time" subtitle={`${dayKey(from)} – ${dayKey(to)}`}>
        {r.daily.every((d) => d.revenue === 0) ? <EmptyState title="No revenue in this period" /> : <RevenueChart data={r.daily} height={300} />}
      </Card>

      <div className="grid grid-halves">
        <Card title="Busiest hours" subtitle="Order value by hour the order was opened">
          {r.hourly.length ? <MoneyBars data={r.hourly} x="hour" y="revenue" format={(h) => `${h.padStart(2, '0')}:00`} /> : <EmptyState title="No orders in this period" />}
        </Card>
        <Card title="Sales by category" subtitle="Item revenue, matched to current menu categories">
          <Share rows={r.categories} empty="No sales in this period" />
        </Card>
      </div>

      <div className="grid grid-halves">
        <Card title="Staff performance" subtitle="Order value by the staff member who opened the order">
          <Share rows={r.staff} empty="No orders in this period" />
        </Card>
        <Card title="Order channels" subtitle="Dine-in, takeaway and QR self-orders">
          <Share rows={r.byType} empty="No orders in this period" />
        </Card>
      </div>

      <Card title="Product performance" subtitle="All products sold in this period" flush>
        <div style={{ marginTop: 14 }}>
          {!r.products.length ? (
            <EmptyState title="No products sold in this period" />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Product</th>
                    <th className="right">Qty sold</th>
                    <th className="right">Revenue</th>
                    <th style={{ width: '28%' }}>Share of item revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {r.products.map((p, i) => {
                    const share = totalProductRevenue ? (p.revenue / totalProductRevenue) * 100 : 0
                    return (
                      <tr key={p.name}>
                        <td className="faint num">{i + 1}</td>
                        <td>
                          <b>{p.name}</b>
                        </td>
                        <td className="right num">{count(p.qty)}</td>
                        <td className="right num">
                          <b>{money(p.revenue)}</b>
                        </td>
                        <td>
                          <div className="row" style={{ gap: 10 }}>
                            <div className="bar-track" style={{ flex: 1 }}>
                              <div className="bar-fill" style={{ width: `${share}%` }} />
                            </div>
                            <span className="num faint" style={{ fontSize: 12.5, width: 40, textAlign: 'right' }}>
                              {share.toFixed(0)}%
                            </span>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}

export default function Reports() {
  return (
    <>
      <PageHeader title="Reports & Analytics" description="Sales performance computed from your POS orders and payments." />
      <CafeGate feature="Reports">
        <ReportsView />
      </CafeGate>
    </>
  )
}

