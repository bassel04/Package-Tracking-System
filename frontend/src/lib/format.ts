import type { Order, OrderStatus } from '../types'

export const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING: 'Pending',
  ASSIGNED: 'Assigned',
  ACCEPTED: 'Accepted',
  PICKED_UP: 'Picked Up',
  IN_TRANSIT: 'In Transit',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled'
}

export const ALL_STATUSES = Object.keys(STATUS_LABEL) as OrderStatus[]

/** Delivery lifecycle in order, as enforced by backend/app/services/order_service.py. */
export const LIFECYCLE: OrderStatus[] = ['PENDING', 'ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED']

export const LIFECYCLE_LABEL: Record<string, string> = {
  PENDING: 'Order placed',
  ASSIGNED: 'Courier assigned',
  ACCEPTED: 'Accepted by courier',
  PICKED_UP: 'Package picked up',
  IN_TRANSIT: 'In transit',
  DELIVERED: 'Delivered'
}

/** Mirrors VALID_TRANSITIONS on the server so the UI only offers legal moves. */
export const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CANCELLED'],
  ASSIGNED: ['ACCEPTED', 'PENDING', 'CANCELLED'],
  ACCEPTED: ['PICKED_UP', 'CANCELLED'],
  PICKED_UP: ['IN_TRANSIT'],
  IN_TRANSIT: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: []
}

export const IN_PROGRESS: OrderStatus[] = ['ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'IN_TRANSIT']
export const ON_THE_ROAD: OrderStatus[] = ['ACCEPTED', 'PICKED_UP', 'IN_TRANSIT']
export const ASSIGNABLE: OrderStatus[] = ['PENDING', 'ASSIGNED', 'ACCEPTED']

export function isClosed(status: OrderStatus) {
  return status === 'DELIVERED' || status === 'CANCELLED'
}

export function countByStatus(orders: Order[]) {
  const counts = Object.fromEntries(ALL_STATUSES.map(s => [s, 0])) as Record<OrderStatus, number>
  for (const order of orders) counts[order.status]++
  return counts
}

export function formatDateTime(iso: string | null | undefined, fallback = 'Not set') {
  if (!iso) return fallback
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

export function formatDate(iso: string | null | undefined, fallback = '—') {
  if (!iso) return fallback
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString(undefined, { dateStyle: 'medium' })
}

export function matchesSearch(order: Order, query: string) {
  const q = query.trim().toLowerCase().replace(/^#/, '')
  if (!q) return true
  return String(order.id) === q || String(order.id).includes(q) ||
    [order.package_details, order.pickup_location, order.dropoff_location, order.courier?.name]
      .some(value => (value || '').toLowerCase().includes(q))
}

/** Value for <input type="datetime-local"> at the current local time. */
export function localDateTimeInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
