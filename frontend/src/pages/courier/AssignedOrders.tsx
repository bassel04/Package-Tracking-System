import { Alert, PageHeader } from '../../components/ui'
import { isClosed } from '../../lib/format'
import type { CourierPageProps } from './CourierApp'
import CourierTable from './CourierTable'

/** All open orders assigned to this courier, whatever their stage. */
export default function AssignedOrders({ orders, loading, error, reload }: CourierPageProps) {
  return (
    <>
      <PageHeader title="Assigned Orders" actions={
        <button type="button" className="btn" disabled={loading} onClick={() => reload()}>Refresh Orders</button>
      } />
      {error && <Alert kind="error">{error}</Alert>}
      <CourierTable orders={orders.filter(o => !isClosed(o.status))} loading={loading} emptyText="No orders are assigned to you." />
    </>
  )
}
