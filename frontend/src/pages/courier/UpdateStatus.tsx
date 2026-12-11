import { Alert, PageHeader } from '../../components/ui'
import type { CourierNextStatus } from '../../api/courier'
import { ON_THE_ROAD } from '../../lib/format'
import type { CourierPageProps } from './CourierApp'
import CourierTable from './CourierTable'

/** The single next step a courier can take for each delivery stage. */
export const NEXT_STEP: Record<string, { next: CourierNextStatus; label: string }> = {
  ACCEPTED: { next: 'PICKED_UP', label: 'Mark as Picked Up' },
  PICKED_UP: { next: 'IN_TRANSIT', label: 'Start Transit' },
  IN_TRANSIT: { next: 'DELIVERED', label: 'Confirm Delivered' }
}

export default function UpdateStatus({ orders, loading, error, reload, busyOrderId, onAdvance }: CourierPageProps) {
  return (
    <>
      <PageHeader title="Update Delivery Status" actions={
        <button type="button" className="btn" disabled={loading} onClick={() => reload()}>Refresh Orders</button>
      } />
      <p className="muted">Steps: Accepted → Picked Up → In Transit → Delivered.</p>
      {error && <Alert kind="error">{error}</Alert>}
      <CourierTable orders={orders.filter(o => ON_THE_ROAD.includes(o.status))} loading={loading}
        emptyText="No accepted orders to update. Accept an order first."
        action={order => {
          const step = NEXT_STEP[order.status]
          return step && (
            <button type="button" className="btn btn-primary" disabled={busyOrderId !== null} onClick={() => onAdvance(order.id, step.next)}>
              {busyOrderId === order.id ? 'Saving...' : step.label}
            </button>
          )
        }} />
    </>
  )
}
