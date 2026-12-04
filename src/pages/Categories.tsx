import { useMemo, useState, type FormEvent } from 'react'
import { ArrowRightLeft, FolderPlus, Info, Pencil, Tags } from 'lucide-react'
import { useCafe } from '../context/CafeContext'
import { cafeApi } from '../api/cafe'
import { errorMessage } from '../api/client'
import CafeGate from '../components/CafeGate'
import { useToast } from '../components/ui/Toast'
import { Button, Card, EmptyState, ErrorState, Field, Input, LoadingState, Modal, Notice, PageHeader, Select } from '../components/ui'
import { categoriesOf, tintOf } from '../lib/menu'
import { initials, money } from '../lib/format'
import type { MenuItem } from '../types/models'

type Dialog = { kind: 'new' } | { kind: 'rename'; name: string } | { kind: 'move'; name: string } | null

/** Moves products to a category (PUT /menu-items) and registers the category (PUT /menu-categories). */
async function assign(cafeId: string, items: MenuItem[], category: string) {
  const rows = items.map((i) => ({ ...i, category }))
  if (rows.length) await cafeApi.saveMenuItems(cafeId, rows)
  await cafeApi.saveCategories(cafeId, [category]).catch(() => {})
  return rows
}

function CategoryDialog({ dialog, items, categories, onClose, onDone }: { dialog: Exclude<Dialog, null>; items: MenuItem[]; categories: string[]; onClose: () => void; onDone: (rows: MenuItem[]) => void }) {
  const cafeId = useCafe().selected!.id
  const toast = useToast()
  const source = dialog.kind === 'new' ? null : dialog.name
  const [name, setName] = useState(dialog.kind === 'rename' ? dialog.name : '')
  const [target, setTarget] = useState(categories.find((c) => c !== source) ?? '')
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const trimmed = name.trim()
  const exists = categories.some((c) => c.toLowerCase() === trimmed.toLowerCase() && c !== source)
  const valid = dialog.kind === 'move' ? !!target : dialog.kind === 'new' ? trimmed.length > 0 && !exists && picked.size > 0 : trimmed.length > 0 && !exists && trimmed !== source

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    setBusy(true)
    setError(null)
    try {
      let rows: MenuItem[]
      if (dialog.kind === 'new') {
        rows = await assign(cafeId, items.filter((i) => picked.has(i.id)), trimmed)
        toast.success(`Category “${trimmed}” created`)
      } else if (dialog.kind === 'rename') {
        rows = await assign(cafeId, items.filter((i) => i.category === source), trimmed)
        toast.success(`Renamed to “${trimmed}”`)
      } else {
        rows = await assign(cafeId, items.filter((i) => i.category === source), target)
        toast.success(`Products moved to “${target}”`)
      }
      onDone(rows)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const title = dialog.kind === 'new' ? 'New category' : dialog.kind === 'rename' ? `Rename “${source}”` : `Move products out of “${source}”`
  return (
    <Modal
      title={title}
      description={dialog.kind === 'new' ? 'Pick the products that belong in it — categories appear on the POS once they contain products.' : undefined}
      onClose={onClose}
      width={520}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="cat-form" loading={busy} disabled={!valid}>
            {dialog.kind === 'move' ? 'Move products' : dialog.kind === 'new' ? 'Create category' : 'Rename'}
          </Button>
        </>
      }
    >
      <form id="cat-form" className="stack" onSubmit={submit}>
        {dialog.kind !== 'move' ? (
          <Field label="Category name" htmlFor="c-name" error={exists ? 'A category with this name already exists' : null}>
            <Input id="c-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Smoothies" />
          </Field>
        ) : (
          <Field label="Move all products to" htmlFor="c-target" hint="The empty category disappears from the POS.">
            <Select id="c-target" value={target} onChange={(e) => setTarget(e.target.value)}>
              {categories
                .filter((c) => c !== source)
                .map((c) => (
                  <option key={c}>{c}</option>
                ))}
            </Select>
          </Field>
        )}
        {dialog.kind === 'new' && (
          <div className="card" style={{ maxHeight: 260, overflow: 'auto', boxShadow: 'none' }}>
            {items.map((i) => (
              <label key={i.id} className="row" style={{ padding: '9px 12px', borderBottom: '1px solid var(--border)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={picked.has(i.id)}
                  onChange={() =>
                    setPicked((s) => {
                      const n = new Set(s)
                      if (n.has(i.id)) n.delete(i.id)
                      else n.add(i.id)
                      return n
                    })
                  }
                />
                <span style={{ flex: 1 }}>{i.name}</span>
                <span className="faint" style={{ fontSize: 12.5 }}>
                  {i.category}
                </span>
              </label>
            ))}
          </div>
        )}
        {error && <div className="notice bad">{error}</div>}
      </form>
    </Modal>
  )
}

function CategoriesView() {
  const { menu } = useCafe()
  const [dialog, setDialog] = useState<Dialog>(null)
  const canEdit = true // the admin has full rights in every café
  const items = useMemo(() => menu.data ?? [], [menu.data])
  const categories = useMemo(() => categoriesOf(items), [items])

  if (menu.loading && !menu.data) return <LoadingState label="Loading categories…" />
  if (menu.error && !menu.data) return <ErrorState message={menu.error} onRetry={menu.reload} />

  const merge = (rows: MenuItem[]) => menu.setData((prev) => prev?.map((x) => rows.find((r) => r.id === x.id) ?? x))

  return (
    <div className="stack">
      <div className="row-between">
        <span className="muted">
          {categories.length} categor{categories.length === 1 ? 'y' : 'ies'} · {items.length} products
        </span>
        {canEdit && (
          <Button variant="primary" icon={FolderPlus} onClick={() => setDialog({ kind: 'new' })} disabled={!items.length}>
            New category
          </Button>
        )}
      </div>
      {!categories.length ? (
        <Card>
          <EmptyState icon={Tags} title="No categories yet" description="Categories come from your products. Add a product in Menu Management to create the first one." />
        </Card>
      ) : (
        <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))' }}>
          {categories.map((c) => {
            const its = items.filter((i) => i.category === c)
            const avg = its.reduce((a, i) => a + i.price, 0) / its.length
            const soldOut = its.filter((i) => i.sold_out).length
            return (
              <Card key={c}>
                <div className="row" style={{ marginBottom: 14 }}>
                  <span className="product-thumb" style={tintOf(c)}>
                    {initials(c)}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <b className="truncate" style={{ display: 'block', fontSize: 15 }}>
                      {c}
                    </b>
                    <span className="faint" style={{ fontSize: 12.5 }}>
                      {its.length} product{its.length === 1 ? '' : 's'} · avg {money(avg)}
                      {soldOut ? ` · ${soldOut} sold out` : ''}
                    </span>
                  </div>
                </div>
                <div className="muted truncate" style={{ fontSize: 13, marginBottom: 14 }} title={its.map((i) => i.name).join(', ')}>
                  {its.map((i) => i.name).join(', ')}
                </div>
                {canEdit && (
                  <div className="row" style={{ gap: 6 }}>
                    <Button size="sm" icon={Pencil} onClick={() => setDialog({ kind: 'rename', name: c })}>
                      Rename
                    </Button>
                    <Button size="sm" variant="ghost" icon={ArrowRightLeft} disabled={categories.length < 2} onClick={() => setDialog({ kind: 'move', name: c })}>
                      Move products
                    </Button>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
      <Notice icon={Info}>Your POS groups products by their category name, so renaming a category updates every product in it.</Notice>
      {dialog && <CategoryDialog dialog={dialog} items={items} categories={categories} onClose={() => setDialog(null)} onDone={merge} />}
    </div>
  )
}

export default function Categories() {
  return (
    <>
      <PageHeader title="Categories" description="How products are grouped on the POS menu." />
      <CafeGate feature="Categories">
        <CategoriesView />
      </CafeGate>
    </>
  )
}
