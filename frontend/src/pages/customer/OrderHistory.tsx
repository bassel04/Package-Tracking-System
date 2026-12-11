import { Alert, Empty, Loading, PageHeader, StatusBadge } from '../../components/ui'
import { formatDateTime, isClosed } from '../../lib/format'
import type { CustomerPageProps } from './CustomerApp'

/** Orders that are finished: delivered or cancelled. */
export default function OrderHistory({ orders, loading, error }: CustomerPageProps) {
  const closed = orders.filter(o => isClosed(o.status)).sort((a, b) => b.updated_at.localeCompare(a.updated_at))

  return (
    <>
      <PageHeader title="Order History" />
      {error && <Alert kind="error">{error}</Alert>}
      {loading && orders.length === 0 ? <Loading /> : closed.length === 0 ? <Empty>No delivered or cancelled orders yet.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Order</th><th>Package</th><th>Pickup</th><th>Drop-off</th><th>Status</th><th>Courier</th><th>Closed</th><th></th></tr></thead>
            <tbody>
              {closed.map(order => (
                <tr key={order.id}>
                  <td>#{order.id}</td>
                  <td>{order.package_details}</td>
                  <td>{order.pickup_location}</td>
                  <td>{order.dropoff_location}</td>
                  <td><StatusBadge status={order.status} /></td>
                  <td>{order.courier?.name || '-'}</td>
                  <td>{formatDateTime(order.updated_at)}</td>
                  <td className="actions"><a href={`#/track/${order.id}`}>Details</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
