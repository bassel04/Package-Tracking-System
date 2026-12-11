import React from 'react'
import { Empty, Loading, StatusBadge } from '../../components/ui'
import { formatDateTime } from '../../lib/format'
import type { CourierOrder } from '../../api/courier'

/** The courier's orders as a table; `action` renders the buttons for each row. */
export default function CourierTable({ orders, loading, emptyText, action }: {
  orders: CourierOrder[]; loading: boolean; emptyText: string; action?: (order: CourierOrder) => React.ReactNode
}) {
  if (loading && orders.length === 0) return <Loading />
  if (orders.length === 0) return <Empty>{emptyText}</Empty>
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr><th>Order</th><th>Pickup</th><th>Drop-off</th><th>Package</th><th>Delivery time</th><th>Status</th><th>Actions</th></tr>
        </thead>
        <tbody>
          {orders.map(order => (
            <tr key={order.id}>
              <td>#{order.id}</td>
              <td>{order.pickup_location}</td>
              <td>{order.dropoff_location}</td>
              <td>{order.package_details || '-'}</td>
              <td>{formatDateTime(order.delivery_time)}</td>
              <td><StatusBadge status={order.status} /></td>
              <td className="actions">
                <a href={`#/order/${order.id}`}>Details</a>
                {action?.(order)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
