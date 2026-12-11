import { ON_THE_ROAD } from '../../lib/format'
import type { Order } from '../../types'

export interface Workload {
  awaiting: number
  active: number
  delivered: number
  total: number
}

/** Per-courier counts derived from the admin order list. */
export function courierWorkload(orders: Order[]) {
  const map = new Map<number, Workload>()
  for (const order of orders) {
    if (order.courier_id === null) continue
    const load = map.get(order.courier_id) ?? { awaiting: 0, active: 0, delivered: 0, total: 0 }
    load.total++
    if (order.status === 'ASSIGNED') load.awaiting++
    else if (ON_THE_ROAD.includes(order.status)) load.active++
    else if (order.status === 'DELIVERED') load.delivered++
    map.set(order.courier_id, load)
  }
  return (courierId: number): Workload => map.get(courierId) ?? { awaiting: 0, active: 0, delivered: 0, total: 0 }
}
