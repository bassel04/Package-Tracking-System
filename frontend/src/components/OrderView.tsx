import React, { useCallback, useEffect, useState } from 'react'
import { errorMessage, getOrderForRole, ordersApi } from '../api/client'
import { LIFECYCLE, LIFECYCLE_LABEL, STATUS_LABEL, formatDateTime } from '../lib/format'
import { Alert, Loading, StatusBadge } from './ui'
import type { Order, Role, StatusEvent } from '../types'

/** Index of the furthest lifecycle stage the order reached (before a cancellation, if any). */
function reachedIndex(order: Order, history: StatusEvent[]) {
  if (order.status !== 'CANCELLED') return LIFECYCLE.indexOf(order.status)
  const cancel = [...history].reverse().find(e => e.new_status === 'CANCELLED')
  return cancel?.old_status ? LIFECYCLE.indexOf(cancel.old_status) : 0
}

/**
 * Order details, delivery progress and status history for one order.
 * Used by the customer Track page, the admin Order Details page and the courier order page.
 */
export default function OrderView({ role, orderId, actions }: {
  role: Role
  orderId: number
  actions?: (order: Order, reload: () => Promise<void>) => React.ReactNode
}) {
  const [order, setOrder] = useState<Order | null>(null)
  const [history, setHistory] = useState<StatusEvent[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const [details, events] = await Promise.all([getOrderForRole(role, orderId), ordersApi.history(orderId)])
      setOrder(details.data)
      setHistory(events.data)
      setError('')
    } catch (e: any) {
      setOrder(null)
      setError(e?.response?.status === 404 ? `Order #${orderId} was not found.` : errorMessage(e))
    }
  }, [role, orderId])

  useEffect(() => { setOrder(null); load() }, [load])

  if (error) return <Alert kind="error">{error}</Alert>
  if (!order) return <Loading label="Loading order..." />

  const reached = reachedIndex(order, history)
  return (
    <section className="order-view">
      <h2>Order #{order.id} <StatusBadge status={order.status} /></h2>

      <table className="details-table">
        <tbody>
          <tr><th>Pickup location</th><td>{order.pickup_location}</td></tr>
          <tr><th>Drop-off location</th><td>{order.dropoff_location}</td></tr>
          <tr><th>Package details</th><td>{order.package_details || '-'}</td></tr>
          <tr><th>Delivery time</th><td>{formatDateTime(order.delivery_time)}</td></tr>
          <tr><th>Courier</th><td>{order.courier ? `${order.courier.name} (${order.courier.phone || 'no phone'})` : 'Not assigned yet'}</td></tr>
          <tr><th>Created</th><td>{formatDateTime(order.created_at)}</td></tr>
          <tr><th>Last updated</th><td>{formatDateTime(order.updated_at)}</td></tr>
        </tbody>
      </table>

      {actions && <div className="actions-box">{actions(order, load)}</div>}

      <h3>Delivery progress</h3>
      <ol className="progress">
        {LIFECYCLE.map((stage, index) => (
          <li key={stage} className={index <= reached ? 'done' : order.status !== 'CANCELLED' && index === reached + 1 ? 'next' : undefined}>
            {index <= reached ? '✓' : '○'} {LIFECYCLE_LABEL[stage]}
          </li>
        ))}
        {order.status === 'CANCELLED' && <li className="cancelled">✕ Cancelled</li>}
      </ol>

      <h3>Status history</h3>
      <div className="table-wrap">
        <table className="table history-table">
          <thead><tr><th>Status</th><th>Previous</th><th>Note</th><th>Time</th></tr></thead>
          <tbody>
            {history.map(event => (
              <tr key={event.id}>
                <td><StatusBadge status={event.new_status} /></td>
                <td>{event.old_status ? STATUS_LABEL[event.old_status] : '-'}</td>
                <td>{event.note || '-'}</td>
                <td>{formatDateTime(event.changed_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
