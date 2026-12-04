import { useState, type FormEvent } from 'react'
import { Database, KeyRound, LogOut, Pencil, Plus, ShieldCheck, Store, Trash2 } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useCafe } from '../context/CafeContext'
import { adminApi } from '../api/admin'
import { cafeApi } from '../api/cafe'
import { errorMessage } from '../api/client'
import { useAsync } from '../hooks/useAsync'
import { useToast } from '../components/ui/Toast'
import { Badge, Button, Card, EmptyState, ErrorState, Field, Input, LoadingState, Modal, PageHeader } from '../components/ui'
import { SLUG_RE, dateLong, initials, toSlug } from '../lib/format'
import type { Cafe } from '../types/models'
import NewCafeWizard from '../components/NewCafeWizard'
import DeleteCafeModal from '../components/DeleteCafeModal'

function CafeForm({ cafe, onClose, onSaved }: { cafe: Cafe | null; onClose: () => void; onSaved: (id: string) => void }) {
  const toast = useToast()
  const [name, setName] = useState(cafe?.name ?? '')
  const [slug, setSlug] = useState(cafe?.slug ?? '')
  const [slugTouched, setSlugTouched] = useState(!!cafe)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const effectiveSlug = slugTouched ? slug : toSlug(name)
  const valid = name.trim().length > 0 && name.trim().length <= 80 && SLUG_RE.test(effectiveSlug)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    setBusy(true)
    setError(null)
    try {
      if (cafe) {
        const patch: { name?: string; slug?: string } = {}
        if (name.trim() !== cafe.name) patch.name = name.trim()
        if (effectiveSlug !== cafe.slug) patch.slug = effectiveSlug
        if (Object.keys(patch).length) await adminApi.updateCafe(cafe.id, patch)
        toast.success('Café updated')
        onSaved(cafe.id)
      } else {
        const created = await adminApi.createCafe({ name: name.trim(), slug: effectiveSlug })
        toast.success(`${created.name} created`)
        onSaved(created.id)
      }
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={cafe ? `Edit ${cafe.name}` : 'Add a café'}
      description={cafe ? undefined : 'After creating it, add an owner in Staff Management.'}
      onClose={onClose}
      width={480}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="cafe-form" loading={busy} disabled={!valid}>
            {cafe ? 'Save' : 'Create café'}
          </Button>
        </>
      }
    >
      <form id="cafe-form" className="stack" onSubmit={submit}>
        <Field label="Café name" htmlFor="cf-name">
          <Input id="cf-name" autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Grafiq Coffee Centar" />
        </Field>
        <Field
          label="Business code"
          htmlFor="cf-slug"
          hint="Staff type this on the POS login screen. Lowercase letters, numbers and dashes."
          error={effectiveSlug && !SLUG_RE.test(effectiveSlug) ? '2–41 characters: lowercase letters, numbers or dashes, starting with a letter or number' : null}
        >
          <Input
            id="cf-slug"
            value={effectiveSlug}
            onChange={(e) => {
              setSlugTouched(true)
              setSlug(e.target.value.toLowerCase())
            }}
          />
        </Field>
        {cafe && effectiveSlug !== cafe.slug && <div className="notice warn">Changing the business code means staff must use the new code to sign in to the POS.</div>}
        {error && <div className="notice bad">{error}</div>}
      </form>
    </Modal>
  )
}

/** Changes the admin password stored (as a bcrypt hash) in the database. Other sessions are signed out. */
function ChangePassword() {
  const toast = useToast()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [repeat, setRepeat] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const mismatch = repeat.length > 0 && next !== repeat
  const tooShort = next.length > 0 && next.length < 8
  const valid = current.length > 0 && next.length >= 8 && next === repeat

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    setBusy(true)
    setError(null)
    try {
      await adminApi.changePassword(current, next)
      toast.success('Password changed')
      setCurrent('')
      setNext('')
      setRepeat('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="Change password" subtitle="Your admin password is stored securely (hashed) in the POS database">
      <form className="stack" onSubmit={submit}>
        <Field label="Current password" htmlFor="pw-current">
          <Input id="pw-current" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} />
        </Field>
        <Field label="New password" htmlFor="pw-new" error={tooShort ? 'At least 8 characters' : null}>
          <Input id="pw-new" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
        </Field>
        <Field label="Repeat new password" htmlFor="pw-repeat" error={mismatch ? 'Passwords don’t match' : null}>
          <Input id="pw-repeat" type="password" autoComplete="new-password" value={repeat} onChange={(e) => setRepeat(e.target.value)} />
        </Field>
        {error && <div className="notice bad">{error}</div>}
        <div className="row-between">
          <span className="faint" style={{ fontSize: 12.5 }}>
            Other signed-in browsers will be signed out.
          </span>
          <Button variant="primary" type="submit" icon={KeyRound} loading={busy} disabled={!valid}>
            Change password
          </Button>
        </div>
      </form>
    </Card>
  )
}

export default function Settings() {
  const { email, pinReveal, logout } = useAuth()
  const { cafes, select, selected } = useCafe()
  const health = useAsync(() => cafeApi.health(), [])
  const [editing, setEditing] = useState<Cafe | null | 'new'>(null)
  const [wizard, setWizard] = useState(false)
  const [deleting, setDeleting] = useState<Cafe | null>(null)

  return (
    <>
      <PageHeader title="Settings" description="Your account and cafés." />
      <div className="stack">
        <Card
          title="Cafés"
          subtitle="All cafés in your POS database"
          actions={
            <Button variant="primary" size="sm" icon={Plus} onClick={() => setWizard(true)}>
              New café
            </Button>
          }
          flush
        >
          <div style={{ marginTop: 14 }}>
            {cafes.loading && !cafes.data ? (
              <LoadingState />
            ) : cafes.error ? (
              <ErrorState message={cafes.error} onRetry={cafes.reload} />
            ) : !cafes.data?.length ? (
              <EmptyState icon={Store} title="No cafés yet" description="Create your first café to get started." />
            ) : (
              <div className="table-wrap">
                <table className="table">
                  <thead>
                    <tr>
                      <th>Café</th>
                      <th>Business code</th>
                      <th>Active staff</th>
                      <th>Created</th>
                      <th>Status</th>
                      <th className="actions" />
                    </tr>
                  </thead>
                  <tbody>
                    {cafes.data.map((c) => (
                      <tr key={c.id}>
                        <td>
                          <div className="row">
                            <span className="cafe-avatar">{initials(c.name)}</span>
                            <b>{c.name}</b>
                            {c.id === selected?.id && <Badge tone="info">Selected</Badge>}
                          </div>
                        </td>
                        <td>
                          <code>{c.slug}</code>
                        </td>
                        <td className="muted">
                          {c.owners} owner{c.owners === 1 ? '' : 's'} · {c.managers} manager{c.managers === 1 ? '' : 's'} · {c.waiters} waiter{c.waiters === 1 ? '' : 's'}
                        </td>
                        <td className="muted">{dateLong(new Date(c.created_at))}</td>
                        <td>{c.active ? <Badge tone="good">Active</Badge> : <Badge tone="bad">Inactive</Badge>}</td>
                        <td className="actions">
                          {c.id !== selected?.id && (
                            <Button size="sm" variant="ghost" onClick={() => select(c.id)}>
                              Select
                            </Button>
                          )}
                          <Button size="sm" variant="ghost" icon={Pencil} onClick={() => setEditing(c)}>
                            Edit
                          </Button>
                          <Button size="sm" variant="ghost" iconOnly icon={Trash2} aria-label={`Delete ${c.name}`} title={`Delete ${c.name}`} onClick={() => setDeleting(c)} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </Card>

        <div className="grid grid-halves">
          <ChangePassword />

          <Card title="Account & security">
            <dl className="kv">
              <dt>Signed in as</dt>
              <dd>{email || 'Administrator'}</dd>
              <dt>Session</dt>
              <dd>httpOnly cookie · 8 hours</dd>
              <dt>Staff PIN viewing</dt>
              <dd>{pinReveal ? <Badge tone="good" icon={KeyRound}>Enabled</Badge> : <Badge>Off</Badge>}</dd>
              <dt>POS API</dt>
              <dd>
                {health.loading ? (
                  <span className="faint">Checking…</span>
                ) : health.error ? (
                  <Badge tone="bad">Unreachable</Badge>
                ) : (
                  <Badge tone="good" icon={Database}>
                    Online · MySQL {health.data?.version.split('-')[0]}
                  </Badge>
                )}
              </dd>
            </dl>
            <div className="divider" />
            <div className="row-between">
              <span className="row faint" style={{ gap: 6, fontSize: 12.5 }}>
                <ShieldCheck size={15} /> No credentials are stored in the browser.
              </span>
              <Button icon={LogOut} onClick={() => void logout()}>
                Sign out
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {wizard && <NewCafeWizard onClose={() => setWizard(false)} />}
      {deleting && <DeleteCafeModal cafe={deleting} onClose={() => setDeleting(null)} />}
      {editing && (
        <CafeForm
          cafe={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(id) => {
            void cafes.reload()
            if (editing === 'new') select(id)
          }}
        />
      )}
    </>
  )
}
