import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Coffee, ImagePlus, Info, Pencil, Plus, RefreshCw, Search, Trash2 } from 'lucide-react'
import { readImage } from '../lib/image'
import { useCafe } from '../context/CafeContext'
import { cafeApi } from '../api/cafe'
import { errorMessage } from '../api/client'
import CafeGate from '../components/CafeGate'
import { useToast } from '../components/ui/Toast'
import { Badge, Button, Card, ConfirmModal, EmptyState, ErrorState, Field, Input, LoadingState, Modal, Notice, PageHeader, Select, Switch, Textarea } from '../components/ui'
import { categoriesOf, parseMods, tintOf } from '../lib/menu'
import { initials, money } from '../lib/format'
import type { MenuItem } from '../types/models'

const NEW_CAT = '__new__'

/** Product photo, or category-tinted initials when there is none (or it fails to load). */
function ProductThumb({ item, size = 40 }: { item: Pick<MenuItem, 'name' | 'category' | 'image'>; size?: number }) {
  const [broken, setBroken] = useState<string>()
  const src = item.image && item.image !== broken ? item.image : ''
  return src ? (
    <img src={src} alt={item.name} loading="lazy" className="product-thumb" style={{ width: size, height: size, objectFit: 'cover' }} onError={() => setBroken(src)} />
  ) : (
    <span className="product-thumb" style={{ ...tintOf(item.category || item.name), width: size, height: size }} aria-hidden>
      {initials(item.name || '?')}
    </span>
  )
}

function ImageField({ name, category, value, onChange }: { name: string; category: string; value: string | null; onChange: (v: string | null) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const take = async (f?: File) => {
    if (!f) return
    setErr(null)
    setBusy(true)
    try {
      onChange(await readImage(f))
    } catch (e) {
      setErr(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div
      className="row card"
      style={{ padding: 12, boxShadow: 'none', gap: 14 }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault()
        void take(e.dataTransfer.files?.[0])
      }}
    >
      <ProductThumb item={{ name: name || '?', category, image: value }} size={64} />
      <div style={{ flex: 1 }}>
        <b>Product photo</b>
        <div className="faint" style={{ fontSize: 12.5 }}>
          Choose or drop an image — it’s resized automatically and shown on the POS and QR menu.
        </div>
        {err && <div style={{ color: 'var(--bad)', fontSize: 12.5 }}>{err}</div>}
      </div>
      <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { void take(e.target.files?.[0]); e.target.value = '' }} />
      <div className="row" style={{ gap: 6 }}>
        <Button size="sm" icon={ImagePlus} loading={busy} onClick={() => file.current?.click()}>
          {value ? 'Change' : 'Upload'}
        </Button>
        {value && (
          <Button size="sm" variant="ghost" iconOnly icon={Trash2} aria-label="Remove photo" onClick={() => onChange(null)} />
        )}
      </div>
    </div>
  )
}

function ProductForm({ item, categories, onClose, onSaved }: { item: MenuItem | null; categories: string[]; onClose: () => void; onSaved: (m: MenuItem) => void }) {
  const cafeId = useCafe().selected!.id
  const toast = useToast()
  const [name, setName] = useState(item?.name ?? '')
  const [price, setPrice] = useState(item ? String(item.price) : '')
  const [cat, setCat] = useState(item?.category ?? categories[0] ?? NEW_CAT)
  const [newCat, setNewCat] = useState('')
  const [mods, setMods] = useState(item?.mods ?? '')
  const [available, setAvailable] = useState(item ? !item.sold_out : true)
  const [image, setImage] = useState<string | null>(item?.image ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const category = (cat === NEW_CAT ? newCat : cat).trim()
  const priceN = Number(price)
  const valid = name.trim().length > 0 && price !== '' && Number.isFinite(priceN) && priceN >= 0 && category.length > 0
  const groups = parseMods(mods)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!valid) return
    setBusy(true)
    setError(null)
    const row: MenuItem = { id: item?.id ?? crypto.randomUUID(), name: name.trim(), price: Math.round(priceN * 100) / 100, category, sold_out: !available, mods: mods.trim(), image }
    try {
      await cafeApi.saveMenuItems(cafeId, [row])
      // Keep the categories table in sync, like the POS app does.
      if (!categories.includes(category)) await cafeApi.saveCategories(cafeId, [category]).catch(() => {})
      toast.success(item ? 'Product updated' : `${row.name} added to the menu`)
      onSaved(row)
      onClose()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal
      title={item ? `Edit ${item.name}` : 'Add product'}
      onClose={onClose}
      width={600}
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" form="product-form" loading={busy} disabled={!valid}>
            {item ? 'Save changes' : 'Add product'}
          </Button>
        </>
      }
    >
      <form id="product-form" className="form-grid" onSubmit={submit}>
        <div className="full">
          <ImageField name={name} category={category} value={image} onChange={setImage} />
        </div>
        <Field label="Product name" htmlFor="p-name" className="full">
          <Input id="p-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Flat white" />
        </Field>
        <Field label="Price (ден)" htmlFor="p-price" error={price !== '' && (!Number.isFinite(priceN) || priceN < 0) ? 'Enter a price of 0 or more' : null}>
          <Input id="p-price" type="number" min={0} step="1" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} placeholder="0" />
        </Field>
        <Field label="Category" htmlFor="p-cat">
          <Select id="p-cat" value={cat} onChange={(e) => setCat(e.target.value)}>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
            <option value={NEW_CAT}>+ New category…</option>
          </Select>
        </Field>
        {cat === NEW_CAT && (
          <Field label="New category name" htmlFor="p-newcat" className="full">
            <Input id="p-newcat" value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="e.g. Smoothies" />
          </Field>
        )}
        <Field
          label="Options & modifiers"
          htmlFor="p-mods"
          className="full"
          hint={
            <>
              One group per line: <code>Size*: Small 0, Large 40</code> — <code>*</code> required, <code>+</code> multiple choice, numbers are extra price.
            </>
          }
        >
          <Textarea id="p-mods" value={mods} onChange={(e) => setMods(e.target.value)} placeholder={'Size*: Small 0, Medium 20, Large 40\nMilk: Oat 30, Almond 30'} />
        </Field>
        {groups.length > 0 && (
          <div className="full stack" style={{ gap: 8 }}>
            {groups.map((g) => (
              <div key={g.name} className="row wrap" style={{ gap: 6 }}>
                <b style={{ fontSize: 13, minWidth: 70 }}>{g.name}</b>
                {g.required && <Badge tone="info">Required</Badge>}
                {g.multi && <Badge>Multi</Badge>}
                {g.opts.map((o) => (
                  <Badge key={o.name}>
                    {o.name}
                    {o.price ? ` +${o.price}` : ''}
                  </Badge>
                ))}
              </div>
            ))}
          </div>
        )}
        <div className="full row-between card" style={{ padding: '12px 14px', boxShadow: 'none' }}>
          <div>
            <b>Available for sale</b>
            <div className="faint" style={{ fontSize: 12.5 }}>
              Turn off to show it as sold out on the POS.
            </div>
          </div>
          <Switch checked={available} onChange={setAvailable} label="Available for sale" />
        </div>
        {error && <div className="notice bad full">{error}</div>}
      </form>
    </Modal>
  )
}

function MenuView() {
  const { menu, selected } = useCafe()
  const cafeId = selected!.id
  const toast = useToast()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('all')
  const [avail, setAvail] = useState<'all' | 'on' | 'off'>('all')
  const [editing, setEditing] = useState<MenuItem | null | 'new'>(null)
  const [deleting, setDeleting] = useState<MenuItem | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const canEdit = true // the admin has full rights in every café

  const items = useMemo(() => menu.data ?? [], [menu.data])
  const categories = useMemo(() => categoriesOf(items), [items])
  const shown = items
    .filter((i) => (cat === 'all' || i.category === cat) && (avail === 'all' || (avail === 'on' ? !i.sold_out : i.sold_out)) && i.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))

  if (menu.loading && !menu.data) return <LoadingState label="Loading menu…" />
  if (menu.error && !menu.data) return <ErrorState message={menu.error} onRetry={menu.reload} />

  const toggle = async (m: MenuItem, available: boolean) => {
    setBusy(m.id)
    try {
      const row = { ...m, sold_out: !available }
      await cafeApi.saveMenuItems(cafeId, [row])
      menu.setData((prev) => prev?.map((x) => (x.id === m.id ? row : x)))
      toast.success(`${m.name} is now ${available ? 'available' : 'sold out'}`)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const remove = async () => {
    if (!deleting) return
    setBusy(deleting.id)
    try {
      await cafeApi.deleteMenuItem(cafeId, deleting.id)
      menu.setData((prev) => prev?.filter((x) => x.id !== deleting.id))
      toast.success(`${deleting.name} deleted`)
      setDeleting(null)
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="stack">
      <Card flush>
        <div className="toolbar">
          <div className="input-icon grow">
            <Search size={16} />
            <Input className="input-sm" placeholder="Search products…" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <Select className="input-sm" style={{ width: 170 }} value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category">
            <option value="all">All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select className="input-sm" style={{ width: 150 }} value={avail} onChange={(e) => setAvail(e.target.value as 'all' | 'on' | 'off')} aria-label="Filter by availability">
            <option value="all">Any status</option>
            <option value="on">Available</option>
            <option value="off">Sold out</option>
          </Select>
          <Button size="sm" icon={RefreshCw} onClick={() => void menu.reload()} loading={menu.loading}>
            Refresh
          </Button>
          {canEdit && (
            <Button size="sm" variant="primary" icon={Plus} onClick={() => setEditing('new')}>
              Add product
            </Button>
          )}
        </div>
        {!items.length ? (
          <EmptyState icon={Coffee} title="Your menu is empty" description="Add products so staff can sell them on the POS." action={canEdit && <Button variant="primary" icon={Plus} onClick={() => setEditing('new')}>Add product</Button>} />
        ) : !shown.length ? (
          <EmptyState icon={Search} title="No products match" description="Try a different search or filter." />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Options</th>
                  <th className="right">Price</th>
                  <th>Available</th>
                  {canEdit && <th className="actions">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {shown.map((m) => {
                  const groups = parseMods(m.mods)
                  return (
                    <tr key={m.id}>
                      <td>
                        <div className="row">
                          <ProductThumb item={m} />
                          <b>{m.name}</b>
                        </div>
                      </td>
                      <td>
                        <Badge>{m.category}</Badge>
                      </td>
                      <td className="muted" style={{ fontSize: 13 }}>
                        {groups.length ? groups.map((g) => g.name).join(', ') : '—'}
                      </td>
                      <td className="right num">
                        <b>{money(m.price)}</b>
                      </td>
                      <td>
                        <div className="row" style={{ gap: 8 }}>
                          <Switch checked={!m.sold_out} disabled={!canEdit || busy === m.id} label={`${m.name} available`} onChange={(v) => void toggle(m, v)} />
                          {m.sold_out ? <Badge tone="bad">Sold out</Badge> : <span className="muted" style={{ fontSize: 13 }}>On sale</span>}
                        </div>
                      </td>
                      {canEdit && (
                        <td className="actions">
                          <Button variant="ghost" size="sm" icon={Pencil} onClick={() => setEditing(m)}>
                            Edit
                          </Button>
                          <Button variant="ghost" size="sm" iconOnly icon={Trash2} aria-label={`Delete ${m.name}`} onClick={() => setDeleting(m)} />
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Notice icon={Info}>Changes are live on the POS as soon as you save — staff see updated prices and availability on their next sync.</Notice>

      {editing && (
        <ProductForm
          item={editing === 'new' ? null : editing}
          categories={categories}
          onClose={() => setEditing(null)}
          onSaved={(row) => menu.setData((prev) => (prev?.some((x) => x.id === row.id) ? prev.map((x) => (x.id === row.id ? row : x)) : [...(prev ?? []), row]))}
        />
      )}
      {deleting && (
        <ConfirmModal
          title={`Delete ${deleting.name}?`}
          message="It will be removed from the POS menu. Past orders keep their item names and prices."
          confirmLabel="Delete product"
          danger
          busy={busy === deleting.id}
          onConfirm={() => void remove()}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  )
}

export default function Menu() {
  return (
    <>
      <PageHeader title="Menu Management" description="Products, prices and availability on the POS." />
      <CafeGate feature="Menu products">
        <MenuView />
      </CafeGate>
    </>
  )
}
