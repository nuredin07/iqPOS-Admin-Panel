// Shapes taken from the existing backend (POS System/POS-System/server/*.ts) and MySQL schema.
// Field names mirror the JSON the server returns — nothing here is invented.

export type Role = 'owner' | 'manager' | 'waiter'
export const ROLES: Role[] = ['owner', 'manager', 'waiter']

/* ---------- Admin API (/api/admin) ---------- */

export type AdminSession = { ok: true; email: string; pinReveal: boolean }

/** GET /api/admin/cafes */
export type Cafe = {
  id: string
  name: string
  slug: string
  active: boolean
  created_at: string
  owners: number
  managers: number
  waiters: number
}

/** GET /api/admin/cafes/:id/staff */
export type StaffMember = {
  id: string // cafe_staff.auth_user_id
  name: string
  role: Role
  active: boolean
  created_at: string
  /** Only present when PIN viewing is enabled on the server (PIN_ENCRYPTION_KEY + pin_enc column). */
  pin: string | null
}

export type StaffInput = { name: string; role: Role; pin: string }
export type StaffPatch = Partial<StaffInput & { active: boolean }>

/* ---------- Café data (/api/admin/cafes/:id/..., admin session — no staff PIN) ---------- */

/** GET /api/admin/cafes/:id/tables */
/** `reserved` exists once the floor-plan migration has been applied. */
export type CafeTable = { id: string; name: string; seats: number; cleaning: boolean; reserved?: boolean }

/** GET /api/menu-items (price is DECIMAL → string from mysql2) */
export type MenuItemRow = {
  id: string
  name: string
  price: string | number
  category: string
  sold_out: boolean
  mods: string
  /** Product photo: data:image URL or http(s) link (menu_items.image, MEDIUMTEXT). */
  image?: string | null
}

/** `image` must always be sent back on save — the server sets a missing image to NULL. */
export type MenuItem = { id: string; name: string; price: number; category: string; sold_out: boolean; mods: string; image: string | null }

export type OrderStatus = 'open' | 'paid' | 'cancelled'
export type OrderType = 'dine-in' | 'takeaway' | 'qr'

/** GET /api/orders → { orders, items, payments } */
export type OrderRow = {
  id: string
  table_id: string | null
  order_type: OrderType
  status: OrderStatus
  discount_type: 'pct' | 'amt' | null
  discount_value: string | number
  created_by: string | null
  created_at: string
  order_no: number | null
  paid_at: string | null
  bill_requested: boolean
}

export type OrderItemRow = {
  id: string
  order_id: string
  product_name: string
  quantity: number
  unit_price: string | number
  modifiers: string | null
  note: string | null
  is_paid: boolean
}

export type PaymentStatus = 'pending' | 'completed' | 'refunded'
export type PaymentRow = {
  id: string
  order_id: string
  payment_method: 'cash' | 'card'
  amount: string | number
  status: PaymentStatus
  created_by: string | null
  created_at: string
  reason: string | null
}

export type OrdersResponse = { orders: OrderRow[]; items: OrderItemRow[]; payments: PaymentRow[] }

/* ---------- Derived (computed client-side from the rows above) ---------- */

export type OrderItem = {
  id: string
  name: string
  qty: number
  unitPrice: number
  lineTotal: number
  modifiers: string[]
  note: string
  paid: boolean
}

export type Payment = {
  id: string
  method: 'cash' | 'card'
  amount: number
  status: PaymentStatus
  createdBy: string | null
  createdAt: Date
  reason: string | null
}

export type Order = {
  id: string
  no: number | null
  tableId: string | null
  type: OrderType
  status: OrderStatus
  createdAt: Date
  paidAt: Date | null
  createdBy: string | null
  billRequested: boolean
  discount: { type: 'pct' | 'amt'; value: number } | null
  items: OrderItem[]
  payments: Payment[]
  subtotal: number
  discountAmount: number
  total: number
  /** Completed payments minus refunds. */
  paid: number
}
