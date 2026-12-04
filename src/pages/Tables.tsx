import { useState, type FormEvent } from 'react'
import { Armchair, CalendarCheck, Info, LayoutGrid, Pencil, Plus, RefreshCw, Sparkles, Trash2, Users } from 'lucide-react'
import { useCafe } from '../context/CafeContext'
import { cafeApi } from '../api/cafe'
import { errorMessage } from '../api/client'
import CafeGate from '../components/CafeGate'
import { useToast } from '../components/ui/Toast'
import { Badge, Button, Card, ConfirmModal, EmptyState, ErrorState, Field, Input, LoadingState, Modal, Notice, PageHeader, StatCard, type Tone } from '../components/ui'
import { tableState, type TableState } from '../lib/orders'
import { money, relative } from '../lib/format'
import type { CafeTable } from '../types/models'

const STATES: { key: TableState; tone: Tone; cls: string }[] = [
  { key: 'Available', tone: 'good', cls: 's-available' },
  { key: 'Occupied', tone: 'warn', cls: 's-occupied' },
  { key: 'Bill requested', tone: 'info', cls: 's-bill' },
  { key: 'Reserved', tone: 'info', cls: 's-reserved' },
  { key: 'Cleaning', tone: 'neutral', cls: 's-cleaning' },
]
const meta = (s: TableState) => STATES.find((x) => x.key === s)!

function TableForm({ table, existing, onClose, onSaved }: { table: CafeTable | null; existing: CafeTable[]; onClose: () => void; onSaved: () => void }) {
  const cafeId = useCafe().selected!.id
  const toast = useToast()
  const [name, setName] = useState(table?.name ?? `Table ${existing.length + 1}`)
  const [seats, setSeats] = useState(String(table?.seats ?? 4))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const seatsN = Number(seats)
  const dup = existing.some((t) => t.id !== table?.id && t.name.trim().toLowerCase() === name.trim().toLowerCase())
  const valid = name.trim().length > 0 && Number.isInteger(seatsN) && seatsN >= 1 && seatsN <= 99

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    setBusy(true)
    setError(null)
    try {
      const row: CafeTable = { id: table?.id ?? crypto.randomUUID(), name: name.trim(), seats: seatsN, cleaning: table?.cleaning ?? false }
      await cafeApi.saveTables(cafeId, [row])
      toast.success(table ? 'Table updated' : `${row.name} added`)
      onSaved()
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={table ? `Edit ${table.name}` : 'Add table'}
      onClose={onClose}
      width={440}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="table-form" loading={busy} disabled={!valid}>
            {table ? 'Save' : 'Add table'}
          </Button>
        </>
      }
    >
      <form id="table-form" className="stack" onSubmit={submit}>
        <Field label="Table name" htmlFor="t-name" hint={dup ? 'Another table already has this name' : undefined}>
          <Input id="t-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Seats" htmlFor="t-seats" error={seats && !valid && name.trim() ? 'Seats must be a whole number from 1 to 99' : null}>
          <Input id="t-seats" type="number" min={1} max={99} value={seats} onChange={(e) => setSeats(e.target.value)} />
        </Field>
        {error && <div className="notice bad">{error}</div>}
      </form>
    </Modal>
  )
}

function TablesView() {
  const { tables, orders, staffName, selected } = useCafe()
  const cafeId = selected!.id
  const toast = useToast()
  const [filter, setFilter] = useState<'All' | TableState>('All')
  const [editing, setEditing] = useState<CafeTable | null | 'new'>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<CafeTable | null>(null)
  const canDelete = true // the admin has full rights in every café

  if (tables.loading && !tables.data) return <LoadingState label="Loading tables…" />
  if (tables.error && !tables.data) return <ErrorState message={tables.error} onRetry={tables.reload} />

  const list = [...(tables.data ?? [])].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
  const withState = list.map((t) => ({ t, ...tableState(t, orders.data ?? []) }))
  const shown = withState.filter((x) => filter === 'All' || x.state === filter)
  const n = (s: TableState) => withState.filter((x) => x.state === s).length
  const seats = list.reduce((a, t) => a + t.seats, 0)

  const toggleCleaning = async (t: CafeTable) => {
    setBusyId(t.id)
    try {
      await cafeApi.saveTables(cafeId, [{ ...t, cleaning: !t.cleaning }])
      tables.setData((prev) => prev?.map((x) => (x.id === t.id ? { ...x, cleaning: !t.cleaning } : x)))
      toast.success(t.cleaning ? `${t.name} marked clean` : `${t.name} marked for cleaning`)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  const toggleReserved = async (t: CafeTable) => {
    setBusyId(t.id)
    try {
      await cafeApi.saveTables(cafeId, [{ ...t, reserved: !t.reserved }])
      tables.setData((prev) => prev?.map((x) => (x.id === t.id ? { ...x, reserved: !t.reserved } : x)))
      toast.success(t.reserved ? `${t.name} is no longer reserved` : `${t.name} reserved`)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  const remove = async () => {
    if (!deleting) return
    setBusyId(deleting.id)
    try {
      await cafeApi.deleteTable(cafeId, deleting.id)
      tables.setData((prev) => prev?.filter((x) => x.id !== deleting.id))
      toast.success(`${deleting.name} deleted`)
      setDeleting(null)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="stack">
      <div className="grid grid-stats">
        <StatCard label="Tables" icon={LayoutGrid} value={list.length} foot={`${seats} seats in total`} />
        <StatCard label="Available" icon={Armchair} value={n('Available')} foot="Ready for guests" />
        <StatCard label="Occupied" icon={Users} value={n('Occupied') + n('Bill requested')} foot={`${n('Bill requested')} waiting for the bill`} />
        <StatCard label="Needs cleaning" icon={Sparkles} value={n('Cleaning')} foot="Marked by staff" />
      </div>

      <div className="row-between wrap">
        <div className="segmented">
          {(['All', ...STATES.map((s) => s.key)] as const).map((k) => (
            <button key={k} className={filter === k ? 'on' : ''} onClick={() => setFilter(k)}>
              {k} <span className="faint">{k === 'All' ? list.length : n(k)}</span>
            </button>
          ))}
        </div>
        <div className="row">
          <Button icon={RefreshCw} onClick={() => void Promise.all([tables.reload(), orders.reload()])} loading={tables.loading || orders.loading}>
            Refresh
          </Button>
          <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>
            Add table
          </Button>
        </div>
      </div>

      {!list.length ? (
        <Card>
          <EmptyState icon={LayoutGrid} title="No tables yet" description="Add the tables in your café so staff can seat guests and take orders." action={<Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Add table</Button>} />
        </Card>
      ) : !shown.length ? (
        <Card>
          <EmptyState icon={LayoutGrid} title={`No ${filter.toLowerCase()} tables`} />
        </Card>
      ) : (
        <div className="floor">
          {shown.map(({ t, state, order }) => (
            <div key={t.id} className={`card table-card ${meta(state).cls}`}>
              <div className="row-between">
                <h4>{t.name}</h4>
                <Badge tone={meta(state).tone}>{state}</Badge>
              </div>
              <div className="row faint" style={{ gap: 6, fontSize: 13 }}>
                <Users size={14} /> {t.seats} seats
              </div>
              {order ? (
                <div style={{ fontSize: 13 }}>
                  <b className="num" style={{ fontSize: 15 }}>
                    {money(order.total)}
                  </b>
                  <div className="faint">
                    Opened {relative(order.createdAt)} · {staffName(order.createdBy)}
                  </div>
                </div>
              ) : (
                <div className="faint" style={{ fontSize: 13 }}>
                  No open order
                </div>
              )}
              <div className="row" style={{ gap: 6, marginTop: 'auto' }}>
                <Button size="sm" icon={Pencil} onClick={() => setEditing(t)}>
                  Edit
                </Button>
                {!order && (
                  <Button size="sm" variant="ghost" icon={Sparkles} loading={busyId === t.id} onClick={() => void toggleCleaning(t)}>
                    {t.cleaning ? 'Mark clean' : 'Needs cleaning'}
                  </Button>
                )}
                {!order && t.reserved !== undefined && (
                  <Button size="sm" variant="ghost" icon={CalendarCheck} disabled={busyId === t.id} onClick={() => void toggleReserved(t)}>
                    {t.reserved ? 'Unreserve' : 'Reserve'}
                  </Button>
                )}
                {canDelete && (
                  <Button
                    size="sm"
                    variant="ghost"
                    iconOnly
                    icon={Trash2}
                    aria-label={`Delete ${t.name}`}
                    title={order ? 'Close the open order before deleting this table' : `Delete ${t.name}`}
                    disabled={!!order}
                    onClick={() => setDeleting(t)}
                    style={{ marginLeft: 'auto' }}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Notice icon={Info}>
        Availability is live from the POS: a table is <b>occupied</b> while it has an open order. Mark a free table as <b>reserved</b> to hold it for guests.
      </Notice>

      {editing && <TableForm table={editing === 'new' ? null : editing} existing={list} onClose={() => setEditing(null)} onSaved={() => void tables.reload()} />}
      {deleting && (
        <ConfirmModal
          title={`Delete ${deleting.name}?`}
          message="It will be removed from the floor plan on the POS. Past orders from this table stay in your order history."
          confirmLabel="Delete table"
          danger
          busy={busyId === deleting.id}
          onConfirm={() => void remove()}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  )
}

export default function Tables() {
  return (
    <>
      <PageHeader title="Tables" description="Floor overview with live availability." />
      <CafeGate feature="Tables">
        <TablesView />
      </CafeGate>
    </>
  )
}
