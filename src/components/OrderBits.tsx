import { Badge, type Tone } from './ui'
import type { OrderStatus } from '../types/models'

const statusTone: Record<OrderStatus, Tone> = { open: 'warn', paid: 'good', cancelled: 'bad' }
const statusText: Record<OrderStatus, string> = { open: 'Open', paid: 'Paid', cancelled: 'Cancelled' }

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={statusTone[status]}>{statusText[status]}</Badge>
}
