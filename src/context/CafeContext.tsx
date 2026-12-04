import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { adminApi } from '../api/admin'
import { cafeApi } from '../api/cafe'
import { useAsync, type AsyncState } from '../hooks/useAsync'
import { buildOrders } from '../lib/orders'
import type { Cafe, CafeTable, MenuItem, Order, StaffMember } from '../types/models'
import { useAuth } from './AuthContext'

/**
 * Everything is loaded through the admin session: all cafés, and the selected café's
 * staff, tables, menu and orders. No staff PIN is involved — switching cafés is instant.
 */
type CafeValue = {
  cafes: AsyncState<Cafe[]>
  selected: Cafe | null
  select: (id: string) => void
  staff: AsyncState<StaffMember[]>
  tables: AsyncState<CafeTable[]>
  menu: AsyncState<MenuItem[]>
  orders: AsyncState<Order[]>
  staffName: (userId: string | null) => string
}

const CafeContext = createContext<CafeValue | null>(null)
const SELECTED_KEY = 'grafiq-admin:selected-cafe'

export function CafeProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth()
  const authed = status === 'signed-in'
  const cafes = useAsync(() => adminApi.listCafes(), [], authed)
  const [selectedId, setSelectedId] = useState<string | null>(() => localStorage.getItem(SELECTED_KEY))

  const selected = useMemo(() => {
    const list = cafes.data ?? []
    return list.find((c) => c.id === selectedId) ?? list[0] ?? null
  }, [cafes.data, selectedId])

  const select = useCallback((id: string) => {
    setSelectedId(id)
    localStorage.setItem(SELECTED_KEY, id)
  }, [])

  const cafeId = authed ? (selected?.id ?? null) : null
  const staff = useAsync(() => adminApi.listStaff(cafeId!), [cafeId], !!cafeId)
  const tables = useAsync(() => cafeApi.getTables(cafeId!), [cafeId], !!cafeId)
  const menu = useAsync(() => cafeApi.getMenuItems(cafeId!), [cafeId], !!cafeId)
  const orders = useAsync(async () => buildOrders(await cafeApi.getOrders(cafeId!)), [cafeId], !!cafeId)

  const staffName = useCallback(
    (userId: string | null) => {
      if (!userId) return 'QR / guest'
      return staff.data?.find((s) => s.id === userId)?.name ?? 'Former staff'
    },
    [staff.data],
  )

  const value: CafeValue = { cafes, selected, select, staff, tables, menu, orders, staffName }
  return <CafeContext.Provider value={value}>{children}</CafeContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCafe() {
  const v = useContext(CafeContext)
  if (!v) throw new Error('useCafe must be used inside <CafeProvider>')
  return v
}
