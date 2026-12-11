import { Alert, PageHeader } from '../../components/ui'
import type { CourierPageProps } from './CourierApp'
import CourierTable from './CourierTable'

/** New assignments (status ASSIGNED) that the courier must accept or decline. */
export default function RespondOrders({ orders, loading, error, reload, busyOrderId, onAccept, onDecline }: CourierPageProps) {
  return (
    <>
      <PageHeader title="Accept / Decline Orders" actions={
        <button type="button" className="btn" disabled={loading} onClick={() => reload()}>Refresh Orders</button>
      } />
      {error && <Alert kind="error">{error}</Alert>}
      <CourierTable orders={orders.filter(o => o.status === 'ASSIGNED')} loading={loading}
        emptyText="No new orders are waiting for your answer."
        action={order => (
          <>
            <button type="button" className="btn btn-primary" disabled={busyOrderId !== null} onClick={() => onAccept(order.id)}>Accept Order</button>
            <button type="button" className="btn btn-danger" disabled={busyOrderId !== null} onClick={() => onDecline(order)}>Decline</button>
          </>
        )} />
    </>
  )
}
