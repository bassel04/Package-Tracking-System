import { Alert, Empty, Loading, PageHeader, Stats, StatusBadge } from '../../components/ui'
import { IN_PROGRESS, countByStatus, formatDate } from '../../lib/format'
import type { AdminPageProps } from './AdminApp'

export default function AdminOverview({ orders, couriers, loading, error, reload }: AdminPageProps) {
  const counts = countByStatus(orders)
  const inProgress = IN_PROGRESS.reduce((sum, s) => sum + counts[s], 0)

  return (
    <>
      <PageHeader title="Dashboard" actions={
        <button type="button" className="btn" disabled={loading} onClick={() => reload()}>Refresh</button>
      } />
      {error && <Alert kind="error">{error}</Alert>}

      <Stats items={[
        { label: 'Total orders', value: orders.length },
        { label: 'Waiting for courier', value: counts.PENDING },
        { label: 'In progress', value: inProgress },
        { label: 'Delivered', value: counts.DELIVERED },
        { label: 'Cancelled', value: counts.CANCELLED },
        { label: 'Couriers', value: couriers.length }
      ]} />

      <h2>Latest orders</h2>
      {loading && orders.length === 0 ? <Loading /> : orders.length === 0 ? <Empty>No orders yet.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Order</th><th>Pickup</th><th>Drop-off</th><th>Status</th><th>Courier</th><th>Created</th><th></th></tr></thead>
            <tbody>
              {orders.slice(0, 8).map(order => (
                <tr key={order.id}>
                  <td>#{order.id}</td>
                  <td>{order.pickup_location}</td>
                  <td>{order.dropoff_location}</td>
                  <td><StatusBadge status={order.status} /></td>
                  <td>{order.courier?.name || '-'}</td>
                  <td>{formatDate(order.created_at)}</td>
                  <td className="actions"><a href={`#/order/${order.id}`}>Details</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {counts.PENDING > 0 && <p><a href="#/assign">{counts.PENDING} order(s) are waiting for a courier →</a></p>}
    </>
  )
}
