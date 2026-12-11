import { useCallback, useEffect, useMemo, useState } from 'react'
import type { RoleAppProps } from '../../App'
import Layout, { NavItem } from '../../components/Layout'
import { useNotify } from '../../components/ui'
import { adminApi, errorMessage } from '../../api/client'
import { parseRoute } from '../../lib/useHashRoute'
import type { Order, User } from '../../types'
import { courierWorkload, Workload } from './workload'
import AdminOverview from './AdminOverview'
import AdminOrders from './AdminOrders'
import AssignCourier from './AssignCourier'
import CourierManagement from './CourierManagement'
import AdminOrderDetails from './AdminOrderDetails'

export interface AdminPageProps {
  orders: Order[]
  couriers: User[]
  loading: boolean
  error: string
  reload: () => Promise<void>
  navigate: (path: string) => void
  workload: (courierId: number) => Workload
  /** Assigns (or reassigns) a courier; returns true on success. */
  assign: (order: Order, courierId: number) => Promise<boolean>
}

const NAV: NavItem[] = [
  { path: '/', label: 'Dashboard' },
  { path: '/orders', label: 'All Orders' },
  { path: '/assign', label: 'Assign Courier' },
  { path: '/couriers', label: 'Couriers' },
  { path: '/order', label: 'Order Details' }
]

export default function AdminApp({ user, path, navigate, onSignOut }: RoleAppProps) {
  const notify = useNotify()
  const [orders, setOrders] = useState<Order[]>([])
  const [couriers, setCouriers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      const [ordersRes, couriersRes] = await Promise.all([adminApi.getOrders(), adminApi.getCouriers()])
      setOrders(ordersRes.data)
      setCouriers(couriersRes.data)
      setError('')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { reload() }, [reload])

  const workload = useMemo(() => courierWorkload(orders), [orders])

  async function assign(order: Order, courierId: number) {
    try {
      await adminApi.assignCourier(order.id, courierId)
      const courier = couriers.find(c => c.id === courierId)
      notify(`Order #${order.id} assigned to ${courier?.name ?? 'courier'}.`)
      await reload()
      return true
    } catch (e) {
      notify(errorMessage(e), 'error')
      return false
    }
  }

  const { pathname, segments } = parseRoute(path)
  const page: AdminPageProps = { orders, couriers, loading, error, reload, navigate, workload, assign }

  let content
  if (pathname === '/orders') content = <AdminOrders {...page} />
  else if (pathname === '/assign') content = <AssignCourier {...page} />
  else if (pathname === '/couriers') content = <CourierManagement {...page} />
  else if (segments[0] === 'order') content = <AdminOrderDetails {...page} orderId={segments[1] ? Number(segments[1]) : null} />
  else content = <AdminOverview {...page} />

  return (
    <Layout user={user} nav={NAV} path={pathname} onSignOut={onSignOut}>
      {content}
    </Layout>
  )
}
