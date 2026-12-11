import { useState } from 'react'
import { Alert, Empty, Loading, PageHeader, StatusBadge } from '../../components/ui'
import { formatDate, isClosed, matchesSearch } from '../../lib/format'
import type { CustomerPageProps } from './CustomerApp'

type Filter = 'ALL' | 'ACTIVE' | 'DELIVERED' | 'CANCELLED'

export default function MyOrders({ orders, loading, error, reload, requestCancel }: CustomerPageProps) {
  const [filter, setFilter] = useState<Filter>('ALL')
  const [query, setQuery] = useState('')

  const visible = orders.filter(order => {
    if (filter === 'ACTIVE' && isClosed(order.status)) return false
    if ((filter === 'DELIVERED' || filter === 'CANCELLED') && order.status !== filter) return false
    return matchesSearch(order, query)
  })

  return (
    <>
      <PageHeader title="My Orders" actions={
        <button type="button" className="btn" disabled={loading} onClick={() => reload()}>Refresh orders</button>
      } />
      {error && <Alert kind="error">{error}</Alert>}

      <div className="filters">
        <label>Show
          <select value={filter} onChange={e => setFilter(e.target.value as Filter)}>
            <option value="ALL">All orders</option>
            <option value="ACTIVE">Active</option>
            <option value="DELIVERED">Delivered</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </label>
        <label>Search<input type="search" value={query} onChange={e => setQuery(e.target.value)} placeholder="Order #, address or package" /></label>
      </div>

      {loading && orders.length === 0 ? <Loading /> : visible.length === 0 ? (
        <Empty>{orders.length === 0 ? 'You have no orders yet.' : 'No orders match your filters.'}</Empty>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Order</th><th>Package</th><th>Pickup</th><th>Drop-off</th><th>Status</th><th>Courier</th><th>Created</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {visible.map(order => (
                <tr key={order.id}>
                  <td>#{order.id}</td>
                  <td>{order.package_details}</td>
                  <td>{order.pickup_location}</td>
                  <td>{order.dropoff_location}</td>
                  <td><StatusBadge status={order.status} /></td>
                  <td>{order.courier?.name || '-'}</td>
                  <td>{formatDate(order.created_at)}</td>
                  <td className="actions">
                    <a href={`#/track/${order.id}`}>Track</a>
                    {order.status === 'PENDING' && (
                      <button type="button" className="link-button danger" onClick={() => requestCancel(order)}>Cancel order</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
