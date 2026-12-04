import { useState } from 'react'
import { AlertTriangle, Trash2 } from 'lucide-react'
import { adminApi } from '../api/admin'
import { errorMessage } from '../api/client'
import { useCafe } from '../context/CafeContext'
import { useAsync } from '../hooks/useAsync'
import { count } from '../lib/format'
import type { Cafe } from '../types/models'
import { useToast } from './ui/Toast'
import { Button, Field, Input, Modal, Notice, Spinner } from './ui'

/**
 * Permanently deletes a café from the database (DELETE /api/admin/cafes/:id).
 * Shows exactly what will be removed and requires typing the business code to confirm.
 */
export default function DeleteCafeModal({ cafe, onClose }: { cafe: Cafe; onClose: () => void }) {
  const toast = useToast()
  const { cafes, selected, select } = useCafe()
  const summary = useAsync(() => adminApi.cafeSummary(cafe.id), [cafe.id])
  const [typed, setTyped] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const matches = typed.trim().toLowerCase() === cafe.slug

  const remove = async () => {
    setBusy(true)
    setError(null)
    try {
      await adminApi.deleteCafe(cafe.id, typed.trim().toLowerCase())
      toast.success(`${cafe.name} was deleted`)
      // If the deleted café was selected, move to another one.
      if (selected?.id === cafe.id) {
        const next = (cafes.data ?? []).find((c) => c.id !== cafe.id)
        if (next) select(next.id)
      }
      await cafes.reload()
      onClose()
    } catch (e) {
      setError(errorMessage(e))
      setBusy(false)
    }
  }

  const s = summary.data
  return (
    <Modal
      title={`Delete ${cafe.name}?`}
      description="This permanently removes the café from your POS database."
      onClose={busy ? () => {} : onClose}
      width={500}
      footer={
        <>
          <Button onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          <Button variant="danger" icon={Trash2} loading={busy} disabled={!matches || summary.loading} onClick={() => void remove()}>
            Delete café permanently
          </Button>
        </>
      }
    >
      <div className="stack">
        {summary.loading ? (
          <div className="row" style={{ justifyContent: 'center', padding: 12 }}>
            <Spinner />
          </div>
        ) : summary.error ? (
          <div className="notice bad">{summary.error}</div>
        ) : s ? (
          <div className="card" style={{ padding: 14, boxShadow: 'none', background: 'var(--surface-2)' }}>
            <b style={{ display: 'block', marginBottom: 8 }}>Everything below is deleted and can’t be recovered:</b>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>
              <li>
                {count(s.staff)} staff account{s.staff === 1 ? '' : 's'} (they can no longer sign in to the POS)
              </li>
              <li>
                {count(s.tables)} table{s.tables === 1 ? '' : 's'} and the floor plan
              </li>
              <li>
                {count(s.products)} menu product{s.products === 1 ? '' : 's'}
              </li>
              <li>
                {count(s.orders)} order{s.orders === 1 ? '' : 's'} with their payments — sales history and reports for this café
              </li>
            </ul>
          </div>
        ) : null}
        {s && s.openOrders > 0 && (
          <Notice tone="warn" icon={AlertTriangle}>
            {s.openOrders} order{s.openOrders === 1 ? ' is' : 's are'} still open (unpaid) in this café.
          </Notice>
        )}
        <Field label={`Type ${cafe.slug} to confirm`} htmlFor="del-confirm">
          <Input id="del-confirm" autoFocus autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={cafe.slug} />
        </Field>
        {error && <div className="notice bad">{error}</div>}
      </div>
    </Modal>
  )
}
