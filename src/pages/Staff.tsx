import { useMemo, useState, type FormEvent } from 'react'
import { Eye, EyeOff, Info, Pencil, Plus, Search, ShieldCheck, Store, Trash2, UserPlus, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useCafe } from '../context/CafeContext'
import { adminApi } from '../api/admin'
import { errorMessage } from '../api/client'
import { useToast } from '../components/ui/Toast'
import { Avatar, Badge, Button, Card, EmptyState, ErrorState, Field, Input, LoadingState, Modal, Notice, PageHeader, Segmented, Select, StatCard, Switch } from '../components/ui'
import { dateLong, roleLabel } from '../lib/format'
import { ROLES, type Role, type StaffMember } from '../types/models'

// Permissions as enforced by the backend (server/routes.ts requireRole).
const ROLE_INFO: Record<Role, string> = {
  owner: 'Full access, including menu & category editing',
  manager: 'Menu & category editing, orders, tables',
  waiter: 'Orders, payments and tables',
}
const roleTone = { owner: 'info', manager: 'warn', waiter: 'neutral' } as const

function StaffForm({ cafeId, member, onClose, onSaved }: { cafeId: string; member: StaffMember | null; onClose: () => void; onSaved: () => void }) {
  const toast = useToast()
  const [name, setName] = useState(member?.name ?? '')
  const [role, setRole] = useState<Role>(member?.role ?? 'waiter')
  const [pin, setPin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isNew = !member
  const pinValid = /^[0-9]{4}$/.test(pin)
  const nameValid = name.trim().length > 0 && name.trim().length <= 80
  const canSave = nameValid && (isNew ? pinValid : pin === '' || pinValid)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!canSave) return
    setBusy(true)
    setError(null)
    try {
      if (isNew) {
        await adminApi.createStaff(cafeId, { name: name.trim(), role, pin })
        toast.success(`${name.trim()} was added`)
      } else {
        const patch: Record<string, string> = {}
        if (name.trim() !== member.name) patch.name = name.trim()
        if (role !== member.role) patch.role = role
        if (pin) patch.pin = pin
        if (Object.keys(patch).length) await adminApi.updateStaff(cafeId, member.id, patch)
        toast.success('Staff member updated')
      }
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
      title={isNew ? 'Add staff member' : `Edit ${member.name}`}
      description={isNew ? 'They’ll sign in to the POS with their 4-digit PIN.' : 'Leave the PIN empty to keep the current one.'}
      onClose={onClose}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="staff-form" loading={busy} disabled={!canSave}>
            {isNew ? 'Add staff member' : 'Save changes'}
          </Button>
        </>
      }
    >
      <form id="staff-form" onSubmit={submit} className="stack">
        <Field label="Full name" htmlFor="s-name" error={name && !nameValid ? 'Max 80 characters' : null}>
          <Input id="s-name" autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ana Petrovska" />
        </Field>
        <Field label="Role" htmlFor="s-role" hint={ROLE_INFO[role]}>
          <Select id="s-role" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {roleLabel[r]}
              </option>
            ))}
          </Select>
        </Field>
        <Field
          label={isNew ? 'PIN' : 'New PIN (optional)'}
          htmlFor="s-pin"
          hint="Exactly 4 digits, unique among this café’s active staff"
          error={pin && !pinValid ? 'PIN must be exactly 4 digits' : null}
        >
          <Input
            id="s-pin"
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            maxLength={4}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder="••••"
            style={{ letterSpacing: '0.4em', fontVariantNumeric: 'tabular-nums' }}
          />
        </Field>
        {error && (
          <div className="notice bad" role="alert">
            {error}
          </div>
        )}
      </form>
    </Modal>
  )
}

export default function Staff() {
  const { pinReveal } = useAuth()
  const { selected, staff, cafes } = useCafe()
  const toast = useToast()
  const [q, setQ] = useState('')
  const [roleF, setRoleF] = useState<'all' | Role>('all')
  const [statusF, setStatusF] = useState<'all' | 'active' | 'inactive'>('all')
  const [editing, setEditing] = useState<StaffMember | null | 'new'>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [shownPins, setShownPins] = useState<Set<string>>(new Set())
  const [deleteInfo, setDeleteInfo] = useState<StaffMember | null>(null)
  const [deletingNow, setDeletingNow] = useState(false)

  const removeStaff = async (m: StaffMember) => {
    if (!selected) return
    setDeletingNow(true)
    try {
      await adminApi.deleteStaff(selected.id, m.id)
      staff.setData((prev) => prev?.filter((s) => s.id !== m.id))
      toast.success(`${m.name} was removed`)
      setDeleteInfo(null)
      void cafes.reload()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setDeletingNow(false)
    }
  }

  const list = useMemo(() => staff.data ?? [], [staff.data])
  const shown = list.filter(
    (s) =>
      (roleF === 'all' || s.role === roleF) &&
      (statusF === 'all' || (statusF === 'active' ? s.active : !s.active)) &&
      s.name.toLowerCase().includes(q.trim().toLowerCase()),
  )

  const reloadAll = () => {
    void staff.reload()
    void cafes.reload()
  }

  const toggleActive = async (m: StaffMember, active: boolean) => {
    if (!selected) return
    setBusyId(m.id)
    try {
      await adminApi.updateStaff(selected.id, m.id, { active })
      staff.setData((prev) => prev?.map((s) => (s.id === m.id ? { ...s, active } : s)))
      toast.success(`${m.name} ${active ? 'activated' : 'deactivated'}`)
      void cafes.reload()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  if (!selected)
    return (
      <>
        <PageHeader title="Staff Management" />
        <EmptyState icon={Store} title="No café selected" description="Create a café in Settings first." />
      </>
    )

  const counts = ROLES.map((r) => ({ r, n: list.filter((s) => s.role === r && s.active).length }))

  return (
    <>
      <PageHeader
        title="Staff Management"
        description={`People who can sign in to the POS at ${selected.name}.`}
        actions={
          <Button variant="primary" icon={UserPlus} onClick={() => setEditing('new')}>
            Add staff
          </Button>
        }
      />
      <div className="stack">
        <div className="grid grid-stats">
          <StatCard label="Active staff" icon={Users} value={list.filter((s) => s.active).length} loading={staff.loading && !staff.data} foot={`${list.length} total`} />
          {counts.map(({ r, n }) => (
            <StatCard key={r} label={`${roleLabel[r]}s`} icon={ShieldCheck} value={n} loading={staff.loading && !staff.data} foot={ROLE_INFO[r]} />
          ))}
        </div>

        <Card flush>
          <div className="toolbar">
            <div className="input-icon grow">
              <Search size={16} />
              <Input className="input-sm" placeholder="Search staff…" value={q} onChange={(e) => setQ(e.target.value)} />
            </div>
            <Select className="input-sm" style={{ width: 150 }} value={roleF} onChange={(e) => setRoleF(e.target.value as 'all' | Role)} aria-label="Filter by role">
              <option value="all">All roles</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {roleLabel[r]}
                </option>
              ))}
            </Select>
            <Segmented
              value={statusF}
              onChange={setStatusF}
              options={[
                { value: 'all', label: 'All' },
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
              ]}
            />
          </div>

          {staff.loading && !staff.data ? (
            <LoadingState label="Loading staff…" />
          ) : staff.error ? (
            <ErrorState message={staff.error} onRetry={staff.reload} />
          ) : !list.length ? (
            <EmptyState
              icon={Users}
              title="No staff yet"
              description="Add an owner first — their PIN unlocks the POS and full café data in this panel."
              action={
                <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>
                  Add staff member
                </Button>
              }
            />
          ) : !shown.length ? (
            <EmptyState icon={Search} title="No matches" description="Try a different search or filter." />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Role</th>
                    {pinReveal && <th>PIN</th>}
                    <th>Added</th>
                    <th>Status</th>
                    <th className="actions">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((m) => (
                    <tr key={m.id} style={{ opacity: m.active ? 1 : 0.65 }}>
                      <td>
                        <div className="row">
                          <Avatar name={m.name} />
                          <b>{m.name}</b>
                        </div>
                      </td>
                      <td>
                        <Badge tone={roleTone[m.role]}>{roleLabel[m.role]}</Badge>
                      </td>
                      {pinReveal && (
                        <td>
                          {m.pin ? (
                            <span className="row" style={{ gap: 6 }}>
                              <code className="num" style={{ letterSpacing: '0.2em' }}>
                                {shownPins.has(m.id) ? m.pin : '••••'}
                              </code>
                              <Button
                                variant="ghost"
                                size="sm"
                                iconOnly
                                icon={shownPins.has(m.id) ? EyeOff : Eye}
                                aria-label={shownPins.has(m.id) ? 'Hide PIN' : 'Show PIN'}
                                onClick={() =>
                                  setShownPins((s) => {
                                    const n = new Set(s)
                                    if (n.has(m.id)) n.delete(m.id)
                                    else n.add(m.id)
                                    return n
                                  })
                                }
                              />
                            </span>
                          ) : (
                            <span className="faint">Not viewable</span>
                          )}
                        </td>
                      )}
                      <td className="muted">{dateLong(new Date(m.created_at))}</td>
                      <td>
                        <div className="row" style={{ gap: 8 }}>
                          <Switch checked={m.active} disabled={busyId === m.id} label={`${m.active ? 'Deactivate' : 'Activate'} ${m.name}`} onChange={(v) => void toggleActive(m, v)} />
                          <span className="muted" style={{ fontSize: 13 }}>
                            {m.active ? 'Active' : 'Inactive'}
                          </span>
                        </div>
                      </td>
                      <td className="actions">
                        <Button variant="ghost" size="sm" icon={Pencil} onClick={() => setEditing(m)}>
                          Edit
                        </Button>
                        <Button variant="ghost" size="sm" iconOnly icon={Trash2} aria-label={`Delete ${m.name}`} onClick={() => setDeleteInfo(m)} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
        {!pinReveal && (
          <Notice icon={Info}>
            PIN viewing is off on the server, so existing PINs can’t be displayed — you can still set a new PIN for anyone. (It’s enabled by the backend’s <code>npm run admin:setup</code>.)
          </Notice>
        )}
      </div>

      {editing && <StaffForm cafeId={selected.id} member={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onSaved={reloadAll} />}
      {deleteInfo && (() => {
        const lastOwner = deleteInfo.role === 'owner' && deleteInfo.active && list.filter((s) => s.role === 'owner' && s.active).length === 1
        return (
          <Modal
            title={`Remove ${deleteInfo.name}?`}
            onClose={() => setDeleteInfo(null)}
            width={480}
            footer={
              <>
                <Button onClick={() => setDeleteInfo(null)}>Cancel</Button>
                {deleteInfo.active && !lastOwner && (
                  <Button
                    loading={busyId === deleteInfo.id && !deletingNow}
                    disabled={deletingNow}
                    onClick={async () => {
                      await toggleActive(deleteInfo, false)
                      setDeleteInfo(null)
                    }}
                  >
                    Deactivate instead
                  </Button>
                )}
                <Button variant="danger" icon={Trash2} loading={deletingNow} disabled={lastOwner || busyId === deleteInfo.id} onClick={() => void removeStaff(deleteInfo)}>
                  Delete permanently
                </Button>
              </>
            }
          >
            {lastOwner ? (
              <Notice tone="warn">
                {deleteInfo.name} is the only active owner of {selected.name}. Add or activate another owner first — a café can’t be left without an owner.
              </Notice>
            ) : (
              <p className="muted">
                {deleteInfo.name} will be removed from {selected.name} and can’t sign in to the POS anymore. Past orders and payments stay in your history (shown as “Former staff”).
                This can’t be undone — to pause access temporarily, deactivate instead.
              </p>
            )}
          </Modal>
        )
      })()}
    </>
  )
}
