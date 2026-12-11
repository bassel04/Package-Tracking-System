import { Alert, Empty, Loading, PageHeader, Stats, StatusBadge } from '../../components/ui'
import { IN_PROGRESS, countByStatus, formatDate } from '../../lib/format'
import type { CustomerPageProps } from './CustomerApp'

export default function CustomerOverview({ userName, orders, loading, error, navigate }: CustomerPageProps & { userName: string }) {
  const counts = countByStatus(orders)
  const inProgress = IN_PROGRESS.reduce((sum, status) => sum + counts[status], 0)

  return (
    <>
      <PageHeader title="Dashboard" actions={
        <button type="button" className="btn btn-primary" onClick={() => navigate('/new')}>Create Order</button>
      } />
      <p className="muted">Welcome, {userName}.</p>
      {error && <Alert kind="error">{error}</Alert>}

      <Stats items={[
        { label: 'Total orders', value: orders.length },
        { label: 'Pending', value: counts.PENDING },
        { label: 'In progress', value: inProgress },
        { label: 'Delivered', value: counts.DELIVERED },
        { label: 'Cancelled', value: counts.CANCELLED }
      ]} />

      <h2>Recent orders</h2>
      {loading && orders.length === 0 ? <Loading /> : orders.length === 0 ? <Empty>You have no orders yet.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Order</th><th>Pickup</th><th>Drop-off</th><th>Status</th><th>Created</th><th></th></tr></thead>
            <tbody>
              {orders.slice(0, 5).map(order => (
                <tr key={order.id}>
                  <td>#{order.id}</td>
                  <td>{order.pickup_location}</td>
                  <td>{order.dropoff_location}</td>
                  <td><StatusBadge status={order.status} /></td>
                  <td>{formatDate(order.created_at)}</td>
                  <td className="actions"><a href={`#/track/${order.id}`}>Track</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
