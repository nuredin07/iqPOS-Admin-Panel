import { useMemo, useState } from 'react'
import { Banknote, CalendarDays, ClipboardList, CreditCard, Download, RefreshCw, Search, X } from 'lucide-react'
import { useCafe } from '../context/CafeContext'
import CafeGate from '../components/CafeGate'
import { OrderStatusBadge } from '../components/OrderBits'
import { Badge, Button, Card, Drawer, EmptyState, ErrorState, Input, LoadingState, PageHeader, Segmented, Select } from '../components/ui'
import { downloadFile, orderLabel, orderNo, paymentMethods, paymentState, toCsv } from '../lib/orders'
import { dateTime, dayKey, money, orderTypeLabel, time } from '../lib/format'
import type { Order, OrderStatus, OrderType } from '../types/models'

type Preset = 'today' | '7d' | '30d' | 'all' | 'custom'

function rangeFor(p: Preset): [string, string] {
  const today = new Date()
  const back = (n: number) => dayKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() - n))
  if (p === 'today') return [dayKey(today), dayKey(today)]
  if (p === '7d') return [back(6), dayKey(today)]
  if (p === '30d') return [back(29), dayKey(today)]
  return ['', '']
}

function OrderDrawer({ order, onClose }: { order: Order; onClose: () => void }) {
  const { tables, staffName } = useCafe()
  const pay = paymentState(order)
  const balance = order.total - order.paid
  return (
    <Drawer
      title={
        <span className="row" style={{ gap: 10 }}>
          Order {orderNo(order)} <OrderStatusBadge status={order.status} />
        </span>
      }
      description={`${orderLabel(order, tables.data ?? [])} · ${dateTime(order.createdAt)}`}
      onClose={onClose}
    >
      <div className="stack" style={{ gap: 20 }}>
        <dl className="kv">
          <dt>Type</dt>
          <dd>{orderTypeLabel[order.type]}</dd>
          <dt>Taken by</dt>
          <dd>{staffName(order.createdBy)}</dd>
          <dt>Opened</dt>
          <dd>{dateTime(order.createdAt)}</dd>
          {order.paidAt && (
            <>
              <dt>Closed</dt>
              <dd>{dateTime(order.paidAt)}</dd>
            </>
          )}
          {order.billRequested && order.status === 'open' && (
            <>
              <dt>Bill</dt>
              <dd>
                <Badge tone="info">Requested</Badge>
              </dd>
            </>
          )}
        </dl>

        <div>
          <h4 style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Items</h4>
          {order.items.length ? (
            <div className="list card" style={{ padding: '0 14px', boxShadow: 'none' }}>
              {order.items.map((i) => (
                <div key={i.id} className="list-item" style={{ alignItems: 'flex-start' }}>
                  <span className="num faint" style={{ minWidth: 26, fontWeight: 600 }}>
                    {i.qty}×
                  </span>
                  <div className="grow">
                    <b>{i.name}</b>
                    {i.modifiers.length > 0 && (
                      <div className="faint" style={{ fontSize: 12.5 }}>
                        {i.modifiers.join(' · ')}
                      </div>
                    )}
                    {i.note && (
                      <div className="muted" style={{ fontSize: 12.5, fontStyle: 'italic' }}>
                        “{i.note}”
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <b className="num">{money(i.lineTotal)}</b>
                    <div className="faint num" style={{ fontSize: 12 }}>
                      {money(i.unitPrice)} each
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="faint">No items</p>
          )}
        </div>

        <dl className="kv">
          <dt>Subtotal</dt>
          <dd className="num">{money(order.subtotal)}</dd>
          {order.discount && (
            <>
              <dt>Discount {order.discount.type === 'pct' ? `(${order.discount.value}%)` : ''}</dt>
              <dd className="num" style={{ color: 'var(--bad)' }}>
                −{money(order.discountAmount)}
              </dd>
            </>
          )}
          <dt style={{ color: 'var(--text)', fontWeight: 600 }}>Total</dt>
          <dd className="num" style={{ fontSize: 16 }}>
            {money(order.total)}
          </dd>
        </dl>

        <div>
          <div className="row-between" style={{ marginBottom: 8 }}>
            <h4 style={{ fontSize: 13, fontWeight: 600 }}>Payments</h4>
            <Badge tone={pay.tone}>{pay.label}</Badge>
          </div>
          {order.payments.length ? (
            <div className="list card" style={{ padding: '0 14px', boxShadow: 'none' }}>
              {order.payments.map((p) => (
                <div key={p.id} className="list-item">
                  <span className="stat-icon" style={{ width: 30, height: 30 }}>
                    {p.method === 'cash' ? <Banknote size={15} /> : <CreditCard size={15} />}
                  </span>
                  <div className="grow">
                    <b>{p.method === 'cash' ? 'Cash' : 'Card'}</b>
                    <div className="faint" style={{ fontSize: 12.5 }}>
                      {time(p.createdAt)} · {staffName(p.createdBy)}
                      {p.reason ? ` · ${p.reason}` : ''}
                    </div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <b className="num" style={{ color: p.status === 'refunded' ? 'var(--bad)' : undefined }}>
                      {p.status === 'refunded' ? '−' : ''}
                      {money(p.amount)}
                    </b>
                    <div>
                      <Badge tone={p.status === 'completed' ? 'good' : p.status === 'refunded' ? 'bad' : 'warn'}>{p.status[0].toUpperCase() + p.status.slice(1)}</Badge>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="faint">No payments recorded.</p>
          )}
          <dl className="kv" style={{ marginTop: 12 }}>
            <dt>Paid</dt>
            <dd className="num">{money(order.paid)}</dd>
            {order.status !== 'cancelled' && balance > 0 && (
              <>
                <dt>Balance due</dt>
                <dd className="num" style={{ color: 'var(--warn)' }}>
                  {money(balance)}
                </dd>
              </>
            )}
          </dl>
        </div>
      </div>
    </Drawer>
  )
}

function OrdersView() {
  const { orders, tables, staffName, selected } = useCafe()
  const [preset, setPreset] = useState<Preset>('30d')
  const [[from, to], setRange] = useState<[string, string]>(rangeFor('30d'))
  const [status, setStatus] = useState<'all' | OrderStatus>('all')
  const [type, setType] = useState<'all' | OrderType>('all')
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<Order | null>(null)

  const all = useMemo(() => orders.data ?? [], [orders.data])
  const filtered = useMemo(() => {
    const qq = q.trim().toLowerCase().replace(/^#/, '')
    return all.filter((o) => {
      const d = dayKey(o.createdAt)
      if (from && d < from) return false
      if (to && d > to) return false
      if (status !== 'all' && o.status !== status) return false
      if (type !== 'all' && o.type !== type) return false
      if (qq && !(String(o.no ?? '').includes(qq) || orderLabel(o, tables.data ?? []).toLowerCase().includes(qq) || o.items.some((i) => i.name.toLowerCase().includes(qq)))) return false
      return true
    })
  }, [all, from, to, status, type, q, tables.data])

  if (orders.loading && !orders.data) return <LoadingState label="Loading orders…" />
  if (orders.error && !orders.data) return <ErrorState message={orders.error} onRetry={orders.reload} />

  const sum = filtered.filter((o) => o.status !== 'cancelled').reduce((a, o) => a + o.total, 0)
  const setPresetRange = (p: Preset) => {
    setPreset(p)
    if (p !== 'custom') setRange(rangeFor(p))
  }
  const exportCsv = () => {
    const rows = [
      ['Order', 'Created', 'Table/Type', 'Status', 'Payment', 'Methods', 'Items', 'Subtotal', 'Discount', 'Total', 'Paid', 'Staff'],
      ...filtered.map((o) => [orderNo(o), dateTime(o.createdAt), orderLabel(o, tables.data ?? []), o.status, paymentState(o).label, paymentMethods(o), o.items.reduce((a, i) => a + i.qty, 0), o.subtotal, o.discountAmount, o.total, o.paid, staffName(o.createdBy)]),
    ]
    downloadFile(`orders-${selected?.slug ?? 'cafe'}-${dayKey(new Date())}.csv`, toCsv(rows))
  }
  const filtersOn = status !== 'all' || type !== 'all' || q || preset !== '30d'

  return (
    <div className="stack">
      <Card flush>
        <div className="toolbar">
          <Segmented
            value={preset}
            onChange={setPresetRange}
            options={[
              { value: 'today', label: 'Today' },
              { value: '7d', label: '7 days' },
              { value: '30d', label: '30 days' },
              { value: 'all', label: 'All time' },
              { value: 'custom', label: 'Custom' },
            ]}
          />
          {preset === 'custom' && (
            <div className="row" style={{ gap: 6 }}>
              <CalendarDays size={16} className="faint" />
              <Input className="input-sm" type="date" style={{ width: 150 }} value={from} max={to || undefined} onChange={(e) => setRange([e.target.value, to])} aria-label="From date" />
              <span className="faint">–</span>
              <Input className="input-sm" type="date" style={{ width: 150 }} value={to} min={from || undefined} onChange={(e) => setRange([from, e.target.value])} aria-label="To date" />
            </div>
          )}
          <div className="grow" />
          <Button size="sm" icon={RefreshCw} onClick={() => void orders.reload()} loading={orders.loading}>
            Refresh
          </Button>
          <Button size="sm" icon={Download} onClick={exportCsv} disabled={!filtered.length}>
            Export CSV
          </Button>
        </div>
        <div className="toolbar">
          <div className="input-icon grow">
            <Search size={16} />
            <Input className="input-sm" placeholder="Search by order #, table or product…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select className="input-sm" style={{ width: 150 }} value={status} onChange={(e) => setStatus(e.target.value as 'all' | OrderStatus)} aria-label="Filter by status">
            <option value="all">All statuses</option>
            <option value="open">Open</option>
            <option value="paid">Paid</option>
            <option value="cancelled">Cancelled</option>
          </Select>
          <Select className="input-sm" style={{ width: 160 }} value={type} onChange={(e) => setType(e.target.value as 'all' | OrderType)} aria-label="Filter by type">
            <option value="all">All types</option>
            <option value="dine-in">Dine-in</option>
            <option value="takeaway">Takeaway</option>
            <option value="qr">QR self-order</option>
          </Select>
          {filtersOn && (
            <Button
              size="sm"
              variant="ghost"
              icon={X}
              onClick={() => {
                setStatus('all')
                setType('all')
                setQ('')
                setPresetRange('30d')
              }}
            >
              Clear
            </Button>
          )}
        </div>
        <div className="row-between" style={{ padding: '10px 16px', fontSize: 13, borderBottom: '1px solid var(--border)', background: 'var(--surface-2)' }}>
          <span className="muted">
            {filtered.length} order{filtered.length === 1 ? '' : 's'}
          </span>
          <span className="muted">
            Order value <b className="num" style={{ color: 'var(--text)' }}>{money(sum)}</b>
          </span>
        </div>

        {!all.length ? (
          <EmptyState icon={ClipboardList} title="No orders yet" description="Orders taken on the POS will show up here." />
        ) : !filtered.length ? (
          <EmptyState icon={Search} title="No orders match these filters" description="Try a wider date range or clear the filters." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Date</th>
                  <th>Table / type</th>
                  <th>Items</th>
                  <th>Status</th>
                  <th>Payment</th>
                  <th>Staff</th>
                  <th className="right">Total</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => {
                  const pay = paymentState(o)
                  return (
                    <tr key={o.id} className="clickable" onClick={() => setOpen(o)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpen(o)}>
                      <td>
                        <b className="num">{orderNo(o)}</b>
                      </td>
                      <td className="muted">{dateTime(o.createdAt)}</td>
                      <td>
                        {orderLabel(o, tables.data ?? [])}
                        <div className="faint" style={{ fontSize: 12 }}>
                          {orderTypeLabel[o.type]}
                        </div>
                      </td>
                      <td className="num">{o.items.reduce((a, i) => a + i.qty, 0)}</td>
                      <td>
                        <OrderStatusBadge status={o.status} />
                      </td>
                      <td>
                        <Badge tone={pay.tone}>{pay.label}</Badge>
                        <div className="faint" style={{ fontSize: 12, marginTop: 2 }}>
                          {paymentMethods(o)}
                        </div>
                      </td>
                      <td className="muted">{staffName(o.createdBy)}</td>
                      <td className="right num">
                        <b>{money(o.total)}</b>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {open && <OrderDrawer order={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

export default function Orders() {
  return (
    <>
      <PageHeader title="Orders" description="Every order from the POS, with items and payments." />
      <CafeGate feature="Orders">
        <OrdersView />
      </CafeGate>
    </>
  )
}
