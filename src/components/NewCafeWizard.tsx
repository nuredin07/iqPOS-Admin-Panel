import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, CheckCircle2, Coffee, LayoutGrid, Store, UserRound } from 'lucide-react'
import { adminApi } from '../api/admin'
import { errorMessage } from '../api/client'
import { useCafe } from '../context/CafeContext'
import { SLUG_RE, toSlug } from '../lib/format'
import { Button, Field, Input, Modal, Notice, Select } from './ui'

type Step = 0 | 1 | 2 | 3
const STEPS = [
  { label: 'Café', icon: Store },
  { label: 'Owner', icon: UserRound },
  { label: 'Tables & menu', icon: LayoutGrid },
]

/**
 * Sets up a new café that works on the POS straight away: café + business code, first owner
 * (PIN for POS sign-in), starter tables and an optional copy of another café's menu.
 * Everything is created in one database transaction (POST /api/admin/cafes/setup).
 */
export default function NewCafeWizard({ onClose }: { onClose: () => void }) {
  const { cafes, select } = useCafe()
  const nav = useNavigate()
  const [step, setStep] = useState<Step>(0)
  const [name, setName] = useState('')
  const [slug, setSlug] = useState('')
  const [slugTouched, setSlugTouched] = useState(false)
  const [ownerName, setOwnerName] = useState('')
  const [pin, setPin] = useState('')
  const [tableCount, setTableCount] = useState('8')
  const [seats, setSeats] = useState('4')
  const existing = cafes.data ?? []
  const [menuFrom, setMenuFrom] = useState<string>(existing[0]?.id ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [created, setCreated] = useState<{ id: string; name: string; slug: string; tables: number; menuItems: number } | null>(null)

  const code = slugTouched ? slug : toSlug(name)
  const slugTaken = existing.some((c) => c.slug === code)
  const tablesN = Number(tableCount), seatsN = Number(seats)
  const valid = [
    name.trim().length > 0 && name.trim().length <= 80 && SLUG_RE.test(code) && !slugTaken,
    ownerName.trim().length > 0 && ownerName.trim().length <= 80 && /^[0-9]{4}$/.test(pin),
    Number.isInteger(tablesN) && tablesN >= 0 && tablesN <= 100 && Number.isInteger(seatsN) && seatsN >= 1 && seatsN <= 99,
  ]

  const create = async () => {
    setBusy(true)
    setError(null)
    try {
      const r = await adminApi.setupCafe({
        name: name.trim(),
        slug: code,
        owner: { name: ownerName.trim(), pin },
        tables: { count: tablesN, seats: seatsN },
        copyMenuFrom: menuFrom || null,
      })
      await cafes.reload()
      setCreated(r)
      setStep(3)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const sourceName = existing.find((c) => c.id === menuFrom)?.name

  if (step === 3 && created)
    return (
      <Modal
        title="Your café is ready 🎉"
        onClose={onClose}
        width={520}
        footer={
          <>
            <Button onClick={onClose}>Close</Button>
            <Button
              variant="primary"
              icon={ArrowRight}
              onClick={() => {
                select(created.id)
                onClose()
                nav('/')
              }}
            >
              Open {created.name}
            </Button>
          </>
        }
      >
        <div className="stack">
          <div className="row">
            <CheckCircle2 size={22} style={{ color: 'var(--good)' }} />
            <span>
              <b>{created.name}</b> was saved to your POS database with {created.tables} table{created.tables === 1 ? '' : 's'}
              {created.menuItems ? ` and ${created.menuItems} menu products` : ''}.
            </span>
          </div>
          <div className="card" style={{ padding: 16, boxShadow: 'none', background: 'var(--surface-2)' }}>
            <b style={{ display: 'block', marginBottom: 10 }}>To use it on the POS:</b>
            <ol style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
              <li>
                On the POS sign-in screen, set the business code to <code style={{ fontWeight: 700 }}>{created.slug}</code>.
              </li>
              <li>
                Enter <b>{ownerName.trim()}</b>’s PIN (the one you just chose).
              </li>
              <li>Add more staff any time in Staff Management.</li>
            </ol>
          </div>
        </div>
      </Modal>
    )

  return (
    <Modal
      title="New café"
      description="Everything a café needs to work on the POS — saved in one step."
      onClose={onClose}
      width={560}
      footer={
        <>
          {step > 0 ? (
            <Button icon={ArrowLeft} onClick={() => setStep((s) => (s - 1) as Step)} disabled={busy}>
              Back
            </Button>
          ) : (
            <Button onClick={onClose}>Cancel</Button>
          )}
          {step < 2 ? (
            <Button variant="primary" icon={ArrowRight} disabled={!valid[step]} onClick={() => setStep((s) => (s + 1) as Step)}>
              Next
            </Button>
          ) : (
            <Button variant="primary" icon={Coffee} loading={busy} disabled={!valid[0] || !valid[1] || !valid[2]} onClick={() => void create()}>
              Create café
            </Button>
          )}
        </>
      }
    >
      <div className="segmented" style={{ marginBottom: 18, width: '100%' }}>
        {STEPS.map((s, i) => (
          <button key={s.label} className={step === i ? 'on' : ''} style={{ flex: 1 }} onClick={() => i < step && setStep(i as Step)} disabled={i > step}>
            {i + 1}. {s.label}
          </button>
        ))}
      </div>

      {step === 0 && (
        <div className="stack">
          <Field label="Café name" htmlFor="nc-name">
            <Input id="nc-name" autoFocus value={name} maxLength={80} onChange={(e) => setName(e.target.value)} placeholder="e.g. Grafiq Coffee Centar" />
          </Field>
          <Field
            label="Business code"
            htmlFor="nc-slug"
            hint="Staff type this on the POS sign-in screen. Lowercase letters, numbers and dashes."
            error={slugTaken ? 'Another café already uses this code' : code && !SLUG_RE.test(code) ? '2–41 characters: lowercase letters, numbers or dashes' : null}
          >
            <Input
              id="nc-slug"
              value={code}
              onChange={(e) => {
                setSlugTouched(true)
                setSlug(e.target.value.toLowerCase())
              }}
            />
          </Field>
        </div>
      )}

      {step === 1 && (
        <div className="stack">
          <Notice icon={UserRound}>The owner signs in to the POS with this PIN and can manage the café there. You can add managers and waiters later.</Notice>
          <Field label="Owner’s name" htmlFor="nc-owner">
            <Input id="nc-owner" autoFocus value={ownerName} maxLength={80} onChange={(e) => setOwnerName(e.target.value)} placeholder="e.g. Ana Petrovska" />
          </Field>
          <Field label="Owner’s PIN" htmlFor="nc-pin" hint="Exactly 4 digits" error={pin && !/^[0-9]{4}$/.test(pin) ? 'PIN must be exactly 4 digits' : null}>
            <Input
              id="nc-pin"
              inputMode="numeric"
              autoComplete="off"
              value={pin}
              maxLength={4}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              style={{ letterSpacing: '0.4em' }}
            />
          </Field>
        </div>
      )}

      {step === 2 && (
        <div className="stack">
          <div className="form-grid">
            <Field label="Number of tables" htmlFor="nc-tables" hint="Named Table 1, Table 2, … — rename them later">
              <Input id="nc-tables" type="number" min={0} max={100} value={tableCount} onChange={(e) => setTableCount(e.target.value)} />
            </Field>
            <Field label="Seats per table" htmlFor="nc-seats">
              <Input id="nc-seats" type="number" min={1} max={99} value={seats} onChange={(e) => setSeats(e.target.value)} />
            </Field>
          </div>
          <Field label="Menu" htmlFor="nc-menu" hint={menuFrom ? `All products, prices, options and photos from ${sourceName} are copied. Edit them freely afterwards.` : undefined}>
            <Select id="nc-menu" value={menuFrom} onChange={(e) => setMenuFrom(e.target.value)}>
              {existing.map((c) => (
                <option key={c.id} value={c.id}>
                  Copy the menu from {c.name}
                </option>
              ))}
              <option value="">Start with an empty menu</option>
            </Select>
          </Field>
          {!menuFrom && (
            <Notice tone="warn">
              Add products in Menu Management <b>before</b> the first POS sign-in. If the menu is still empty then, the POS fills it with whatever menu is stored on that device.
            </Notice>
          )}
          {error && <div className="notice bad">{error}</div>}
        </div>
      )}
    </Modal>
  )
}
