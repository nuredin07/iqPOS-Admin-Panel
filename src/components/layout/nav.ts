import { BarChart3, ClipboardList, Coffee, LayoutDashboard, LayoutGrid, Settings, Tags, UserRound, Users } from 'lucide-react'

export const NAV = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/reports', label: 'Reports & Analytics', icon: BarChart3 },
    ],
  },
  {
    label: 'Operations',
    items: [
      { to: '/orders', label: 'Orders', icon: ClipboardList },
      { to: '/tables', label: 'Tables', icon: LayoutGrid },
    ],
  },
  {
    label: 'Catalog',
    items: [
      { to: '/menu', label: 'Menu Management', icon: Coffee },
      { to: '/categories', label: 'Categories', icon: Tags },
    ],
  },
  {
    label: 'People',
    items: [
      { to: '/staff', label: 'Staff Management', icon: Users },
      { to: '/customers', label: 'Customers', icon: UserRound },
    ],
  },
  { label: 'System', items: [{ to: '/settings', label: 'Settings', icon: Settings }] },
]
