// Super-admin endpoints — server/admin.ts (mounted at /api/admin).
import { http } from './client'
import type { AdminSession, Cafe, StaffInput, StaffMember, StaffPatch } from '../types/models'

export const adminApi = {
  login: (email: string, password: string) => http.post<AdminSession>('/admin/login', { email, password }).then((r) => r.data),
  changePassword: (currentPassword: string, newPassword: string) =>
    http.patch('/admin/account/password', { currentPassword, newPassword }).then(() => undefined),
  /** The signed-in admin, or null when nobody is signed in (the server answers ok: false, not 401). */
  session: () =>
    http.get<Omit<AdminSession, 'ok'> & { ok: boolean }>('/admin/session').then((r) => (r.data.ok ? (r.data as AdminSession) : null)),
  logout: () => http.post('/admin/logout').then(() => undefined),

  listCafes: () => http.get<Cafe[]>('/admin/cafes').then((r) => r.data),
  createCafe: (body: { name: string; slug: string }) =>
    http.post<{ id: string; name: string; slug: string }>('/admin/cafes', body).then((r) => r.data),
  /** Creates a complete, POS-ready café in one transaction: café + owner + tables (+ copied menu). */
  setupCafe: (body: {
    name: string
    slug: string
    owner: { name: string; pin: string }
    tables: { count: number; seats: number }
    copyMenuFrom: string | null
  }) =>
    http
      .post<{ id: string; name: string; slug: string; ownerId: string; tables: number; menuItems: number }>('/admin/cafes/setup', body)
      .then((r) => r.data),
  updateCafe: (id: string, body: { name?: string; slug?: string }) =>
    http.patch(`/admin/cafes/${encodeURIComponent(id)}`, body).then(() => undefined),
  /** Counts of what deleting the café would remove. */
  cafeSummary: (id: string) =>
    http
      .get<{ orders: number; openOrders: number; products: number; tables: number; staff: number }>(`/admin/cafes/${encodeURIComponent(id)}/summary`)
      .then((r) => r.data),
  /** Permanently deletes the café and all its data. `confirm` must be the café's business code. */
  deleteCafe: (id: string, confirm: string) =>
    http
      .delete<{ ok: true; removed: { staff: number; products: number; tables: number; orders: number } }>(`/admin/cafes/${encodeURIComponent(id)}`, {
        data: { confirm },
      })
      .then((r) => r.data.removed),

  listStaff: (cafeId: string) =>
    http.get<StaffMember[]>(`/admin/cafes/${encodeURIComponent(cafeId)}/staff`).then((r) => r.data),
  createStaff: (cafeId: string, body: StaffInput) =>
    http.post<{ id: string }>(`/admin/cafes/${encodeURIComponent(cafeId)}/staff`, body).then((r) => r.data),
  updateStaff: (cafeId: string, userId: string, body: StaffPatch) =>
    http
      .patch(`/admin/cafes/${encodeURIComponent(cafeId)}/staff/${encodeURIComponent(userId)}`, body)
      .then(() => undefined),
  /** Removes the staff member from the café. The server refuses to delete the last active owner. */
  deleteStaff: (cafeId: string, userId: string) =>
    http
      .delete(`/admin/cafes/${encodeURIComponent(cafeId)}/staff/${encodeURIComponent(userId)}`)
      .then(() => undefined),
}
