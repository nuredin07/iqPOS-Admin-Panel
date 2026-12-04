// Café data for any café, through the admin session (server/admin.ts → server/cafeData.ts).
// The admin has owner rights here, so no staff PIN is needed.
import { http } from './client'
import type { CafeTable, MenuItem, MenuItemRow, OrdersResponse } from '../types/models'

export const toMenuItem = (r: MenuItemRow): MenuItem => ({
  id: r.id,
  name: r.name,
  price: Number(r.price),
  category: r.category,
  sold_out: !!r.sold_out,
  mods: r.mods ?? '',
  image: r.image || null,
})

const base = (cafeId: string) => `/admin/cafes/${encodeURIComponent(cafeId)}`

export const cafeApi = {
  health: () => http.get<{ ok: boolean; database: string; version: string }>('/health').then((r) => r.data),

  getTables: (cafeId: string) =>
    http.get<(CafeTable & { reserved?: boolean | number })[]>(`${base(cafeId)}/tables`).then((r) =>
      r.data.map((t) => ({
        id: t.id,
        name: t.name,
        seats: Number(t.seats),
        cleaning: !!t.cleaning,
        ...(t.reserved !== undefined ? { reserved: !!t.reserved } : {}),
      })),
    ),
  /** Upsert by id (insert new / update existing). */
  saveTables: (cafeId: string, tables: CafeTable[]) => http.put(`${base(cafeId)}/tables`, tables).then(() => undefined),
  /** The server refuses (409) while the table has an open order. */
  deleteTable: (cafeId: string, id: string) =>
    http.delete(`${base(cafeId)}/tables/${encodeURIComponent(id)}`).then(() => undefined),

  getMenuItems: (cafeId: string) => http.get<MenuItemRow[]>(`${base(cafeId)}/menu-items`).then((r) => r.data.map(toMenuItem)),
  /** Upsert by id. `image` must always be included or the photo is cleared. */
  saveMenuItems: (cafeId: string, items: MenuItem[]) => http.put(`${base(cafeId)}/menu-items`, items).then(() => undefined),
  deleteMenuItem: (cafeId: string, id: string) =>
    http.delete(`${base(cafeId)}/menu-items/${encodeURIComponent(id)}`).then(() => undefined),
  /** Insert-only (existing categories are left untouched by the server). */
  saveCategories: (cafeId: string, names: string[]) =>
    http.put(`${base(cafeId)}/menu-categories`, names.map((name) => ({ name }))).then(() => undefined),

  getOrders: (cafeId: string) => http.get<OrdersResponse>(`${base(cafeId)}/orders`).then((r) => r.data),
}
