import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Banknote, ClipboardList, CreditCard, LayoutGrid, Receipt, RefreshCw, Store, TrendingUp, Users, Wallet } from 'lucide-react'
import { useCafe } from '../context/CafeContext'
import { RevenueChart } from '../components/charts'
import { OrderStatusBadge } from '../components/OrderBits'
import { Badge, Button, Card, EmptyState, ErrorState, LoadingState, PageHeader, Segmented, StatCard } from '../components/ui'
import { addDays, dailyRevenue, endOfDay, orderLabel, orderNo, popularProducts, revenueOf, startOfDay, tableState } from '../lib/orders'
import { count, initials, money, relative } from '../lib/format'
import type { Order } from '../types/models'

const NO_ORDERS: Order[] = []

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'
}

function CafesStrip() {
  const { cafes, selected, select } = useCafe()
  if (!cafes.data?.length) return null
  return (
    <Card title="Your cafés" subtitle={`${cafes.data.length} location${cafes.data.length === 1 ? '' : 's'} in your POS database`}>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
        {cafes.data.map((c) => {
          const staff = c.owners + c.managers + c.waiters
          const isSel = c.id === selected?.id
          return (
            <button
              key={c.id}
              onClick={() => select(c.id)}
              className="card"
              style={{
                textAlign: 'left',
                padding: 14,
                cursor: 'pointer',
                display: 'flex',
                gap: 12,
                alignItems: 'center',
                borderColor: isSel ? 'var(--accent)' : undefined,
                boxShadow: isSel ? '0 0 0 3px var(--accent-ring)' : undefined,
                background: 'var(--surface)',
              }}
            >
              <span className="cafe-avatar" style={{ width: 38, height: 38 }}>
                {initials(c.name)}
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <b className="truncate" style={{ display: 'block' }}>
                  {c.name}
                </b>
                <span className="faint" style={{ fontSize: 12.5 }}>
                  {staff} active staff · {c.slug}
                </span>
              </span>
              {c.id === selected?.id ? <Badge tone="info">Viewing</Badge> : !c.active ? <Badge>Inactive</Badge> : null}
            </button>
          )
        })}
      </div>
    </Card>
  )
}

export default function Dashboard() {
  const { selected, cafes, staff, orders, tables, menu } = useCafe()
  const [range, setRange] = useState<'7' | '14' | '30'>('14')

  const data = orders.data ?? NO_ORDERS
  const stats = useMemo(() => {
    const now = new Date()
    const valid = data.filter((o) => o.status !== 'cancelled')
    const paidOrders = data.filter((o) => o.status === 'paid')
    const totalRevenue = revenueOf(data)
    const todayRevenue = revenueOf(data, startOfDay(now), endOfDay(now))
    const todayOrders = valid.filter((o) => o.createdAt >= startOfDay(now)).length
    const aov = paidOrders.length ? paidOrders.reduce((a, o) => a + o.total, 0) / paidOrders.length : 0
    const cash = data.flatMap((o) => o.payments).filter((p) => p.status === 'completed' && p.method === 'cash').reduce((a, p) => a + p.amount, 0)
    const card = data.flatMap((o) => o.payments).filter((p) => p.status === 'completed' && p.method === 'card').reduce((a, p) => a + p.amount, 0)
    return { valid, paidOrders, totalRevenue, todayRevenue, todayOrders, aov, cash, card }
  }, [data])

  const series = useMemo(() => {
    const to = endOfDay()
    return dailyRevenue(data, addDays(startOfDay(), -(Number(range) - 1)), to)
  }, [data, range])
  const periodTotal = series.reduce((a, d) => a + d.revenue, 0)

  const tableStates = (tables.data ?? []).map((t) => tableState(t, data).state)
  const activeTables = tableStates.filter((s) => s === 'Occupied' || s === 'Bill requested').length
  const activeStaff = staff.data?.filter((s) => s.active).length ?? 0
  const popular = popularProducts(data).slice(0, 6)
  const recent: Order[] = data.slice(0, 7)
  const loading = orders.loading && !orders.data

  const refresh = () => {
    void orders.reload()
    void tables.reload()
    void menu.reload()
    void staff.reload()
    void cafes.reload()
  }

  return (
    <>
      <PageHeader
        title={`${greeting()} 👋`}
        description={selected ? `Here’s what’s happening at ${selected.name}.` : 'Welcome to your café admin console.'}
        actions={
          <Button icon={RefreshCw} onClick={refresh} loading={orders.loading && !!orders.data}>
            Refresh
          </Button>
        }
      />

      <div className="stack">
        {cafes.error && <ErrorState message={cafes.error} onRetry={cafes.reload} />}
        {cafes.data && !cafes.data.length && (
          <Card>
            <EmptyState icon={Store} title="No cafés in your database yet" description="Create your first café in Settings." action={<Link className="btn btn-primary" to="/settings">Go to Settings</Link>} />
          </Card>
        )}

        {selected ? (
          <>
            {orders.error && <ErrorState message={orders.error} onRetry={orders.reload} />}
            <div className="grid grid-stats">
              <StatCard label="Total revenue" icon={Wallet} loading={loading} value={money(stats.totalRevenue)} foot="All payments taken, net of refunds" />
              <StatCard label="Today’s revenue" icon={TrendingUp} loading={loading} value={money(stats.todayRevenue)} foot={`${stats.todayOrders} order${stats.todayOrders === 1 ? '' : 's'} today`} />
              <StatCard label="Total orders" icon={ClipboardList} loading={loading} value={count(stats.valid.length)} foot={`${stats.paidOrders.length} paid · ${data.filter((o) => o.status === 'open').length} open`} />
              <StatCard label="Average order value" icon={Receipt} loading={loading} value={money(stats.aov)} foot="Across paid orders" />
              <StatCard label="Active tables" icon={LayoutGrid} loading={tables.loading && !tables.data} value={`${activeTables} / ${tables.data?.length ?? 0}`} foot="Tables with an open order" />
              <StatCard label="Total staff" icon={Users} loading={staff.loading && !staff.data} value={count(activeStaff)} foot={`${(staff.data?.length ?? 0) - activeStaff} inactive`} />
            </div>

            <div className="grid grid-2">
              <Card
                title="Revenue"
                subtitle={`${money(periodTotal)} in the last ${range} days`}
                actions={
                  <Segmented
                    value={range}
                    onChange={setRange}
                    options={[
                      { value: '7', label: '7D' },
                      { value: '14', label: '14D' },
                      { value: '30', label: '30D' },
                    ]}
                  />
                }
              >
                {loading ? <div className="skeleton" style={{ height: 280 }} /> : <RevenueChart data={series} />}
              </Card>

              <Card title="Payment mix" subtitle="Completed payments by method">
                {loading ? (
                  <LoadingState />
                ) : stats.cash + stats.card === 0 ? (
                  <EmptyState icon={CreditCard} title="No payments yet" />
                ) : (
                  <div className="stack" style={{ gap: 18 }}>
                    {[
                      { label: 'Card', icon: CreditCard, value: stats.card, color: 'var(--series-1)' },
                      { label: 'Cash', icon: Banknote, value: stats.cash, color: 'var(--series-2)' },
                    ].map((m) => {
                      const pct = Math.round((m.value / (stats.cash + stats.card)) * 100)
                      return (
                        <div key={m.label}>
                          <div className="row-between" style={{ marginBottom: 8 }}>
                            <span className="row" style={{ gap: 8, fontWeight: 550 }}>
                              <m.icon size={16} className="faint" /> {m.label}
                            </span>
                            <span className="num">
                              <b>{money(m.value)}</b> <span className="faint">· {pct}%</span>
                            </span>
                          </div>
                          <div className="bar-track" style={{ height: 8 }}>
                            <div className="bar-fill" style={{ width: `${pct}%`, background: m.color }} />
                          </div>
                        </div>
                      )
                    })}
                    <div className="divider" style={{ margin: 0 }} />
                    <dl className="kv">
                      <dt>Orders paid</dt>
                      <dd className="num">{count(stats.paidOrders.length)}</dd>
                      <dt>Refunds</dt>
                      <dd className="num">{money(data.flatMap((o) => o.payments).filter((p) => p.status === 'refunded').reduce((a, p) => a + p.amount, 0))}</dd>
                    </dl>
                  </div>
                )}
              </Card>
            </div>

            <div className="grid grid-2">
              <Card
                title="Recent orders"
                subtitle="Latest activity from the POS"
                flush
                actions={
                  <Link to="/orders" className="btn btn-ghost btn-sm">
                    View all <ArrowRight size={14} />
                  </Link>
                }
              >
                <div style={{ marginTop: 14 }}>
                  {loading ? (
                    <LoadingState />
                  ) : !recent.length ? (
                    <EmptyState icon={ClipboardList} title="No orders yet" description="Orders taken on the POS will appear here." />
                  ) : (
                    <div className="table-wrap">
                      <table className="table">
                        <thead>
                          <tr>
                            <th>Order</th>
                            <th>Table / type</th>
                            <th>Status</th>
                            <th>Time</th>
                            <th className="right">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {recent.map((o) => (
                            <tr key={o.id}>
                              <td>
                                <b className="num">{orderNo(o)}</b>
                              </td>
                              <td>{orderLabel(o, tables.data ?? [])}</td>
                              <td>
                                <OrderStatusBadge status={o.status} />
                              </td>
                              <td className="muted">{relative(o.createdAt)}</td>
                              <td className="right num">
                                <b>{money(o.total)}</b>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </Card>

              <Card title="Popular products" subtitle="By quantity sold">
                {loading ? (
                  <LoadingState />
                ) : !popular.length ? (
                  <EmptyState icon={Receipt} title="No sales yet" />
                ) : (
                  <div className="list">
                    {popular.map((p, i) => (
                      <div key={p.name} className="list-item">
                        <span className="faint num" style={{ width: 18, fontWeight: 600 }}>
                          {i + 1}
                        </span>
                        <div className="grow">
                          <div className="row-between" style={{ marginBottom: 6 }}>
                            <b className="truncate">{p.name}</b>
                            <span className="num muted" style={{ fontSize: 13 }}>
                              {p.qty} sold
                            </span>
                          </div>
                          <div className="bar-track">
                            <div className="bar-fill" style={{ width: `${(p.qty / popular[0].qty) * 100}%` }} />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
            <CafesStrip />
          </>
        ) : (
          cafes.loading && <LoadingState />
        )}
      </div>
    </>
  )
}
