import { Alert, PageHeader, Stats } from '../../components/ui'
import { ON_THE_ROAD } from '../../lib/format'
import type { CourierPageProps } from './CourierApp'
import CourierTable from './CourierTable'

export default function CourierOverview({ orders, loading, error, reload }: CourierPageProps) {
  const waiting = orders.filter(o => o.status === 'ASSIGNED')
  const onRoad = orders.filter(o => ON_THE_ROAD.includes(o.status))
  const delivered = orders.filter(o => o.status === 'DELIVERED')

  return (
    <>
      <PageHeader title="Dashboard" actions={
        <button type="button" className="btn" disabled={loading} onClick={() => reload()}>Refresh</button>
      } />
      {error && <Alert kind="error">{error}</Alert>}

      <Stats items={[
        { label: 'Waiting for my answer', value: waiting.length },
        { label: 'On delivery', value: onRoad.length },
        { label: 'Delivered', value: delivered.length }
      ]} />

      {waiting.length > 0 && <p><a href="#/respond">You have {waiting.length} new order(s) to accept or decline →</a></p>}

      <h2>My current orders</h2>
      <CourierTable orders={[...waiting, ...onRoad]} loading={loading} emptyText="You have no current orders." />
    </>
  )
}
