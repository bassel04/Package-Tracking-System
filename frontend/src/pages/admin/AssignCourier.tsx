import { useState } from 'react'
import { Alert, Empty, Loading, PageHeader, StatusBadge } from '../../components/ui'
import { ASSIGNABLE } from '../../lib/format'
import type { Order, User } from '../../types'
import type { AdminPageProps } from './AdminApp'
import type { Workload } from './workload'

/** One order with a courier drop-down and an Assign / Reassign button. */
function AssignRow({ order, couriers, workload, assign }: {
  order: Order; couriers: User[]; workload: (id: number) => Workload; assign: AdminPageProps['assign']
}) {
  const [courierId, setCourierId] = useState('')
  const [busy, setBusy] = useState(false)
  const action = order.courier_id ? 'Reassign' : 'Assign'

  async function submit() {
    setBusy(true)
    if (await assign(order, Number(courierId))) setCourierId('')
    setBusy(false)
  }

  return (
    <tr>
      <td><a href={`#/order/${order.id}`}>#{order.id}</a></td>
      <td>{order.pickup_location}</td>
      <td>{order.dropoff_location}</td>
      <td><StatusBadge status={order.status} /></td>
      <td>{order.courier?.name || '-'}</td>
      <td>
        <select aria-label={`Courier for order #${order.id}`} value={courierId} onChange={e => setCourierId(e.target.value)}>
          <option value="">Choose courier...</option>
          {couriers.map(c => {
            const load = workload(c.id)
            return (
              <option key={c.id} value={c.id} disabled={c.id === order.courier_id}>
                {c.name} ({load.awaiting + load.active} active){c.id === order.courier_id ? ' - current' : ''}
              </option>
            )
          })}
        </select>
      </td>
      <td className="actions">
        <button type="button" className="btn btn-primary" disabled={!courierId || busy} onClick={submit}>
          {busy ? 'Saving...' : action}
        </button>
      </td>
    </tr>
  )
}

export default function AssignCourier({ orders, couriers, loading, error, reload, workload, assign }: AdminPageProps) {
  // Couriers can be (re)assigned until the package is picked up.
  const assignable = orders.filter(o => ASSIGNABLE.includes(o.status))
    .sort((a, b) => Number(a.courier_id !== null) - Number(b.courier_id !== null) || a.id - b.id)

  return (
    <>
      <PageHeader title="Assign Courier" actions={
        <button type="button" className="btn" disabled={loading} onClick={() => reload()}>Refresh orders</button>
      } />
      <p className="muted">Orders can be assigned or reassigned until the courier picks up the package. A reassigned order must be accepted again by the new courier.</p>
      {error && <Alert kind="error">{error}</Alert>}
      {couriers.length === 0 && !loading && <Alert kind="error">No courier accounts exist yet. See the Couriers page.</Alert>}

      {loading && orders.length === 0 ? <Loading /> : assignable.length === 0 ? <Empty>No orders need a courier right now.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Order</th><th>Pickup</th><th>Drop-off</th><th>Status</th><th>Current courier</th><th>New courier</th><th></th></tr></thead>
            <tbody>
              {assignable.map(order => <AssignRow key={order.id} order={order} couriers={couriers} workload={workload} assign={assign} />)}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
