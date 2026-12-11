import { Alert, PageHeader } from '../../components/ui'
import { isClosed } from '../../lib/format'
import type { CourierPageProps } from './CourierApp'
import CourierTable from './CourierTable'

/** Delivered orders, plus assignments the admin cancelled. */
export default function DeliveryHistory({ orders, loading, error }: CourierPageProps) {
  const closed = orders.filter(o => isClosed(o.status)).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
  return (
    <>
      <PageHeader title="Delivery History" />
      {error && <Alert kind="error">{error}</Alert>}
      <CourierTable orders={closed} loading={loading} emptyText="No completed deliveries yet." />
    </>
  )
}
