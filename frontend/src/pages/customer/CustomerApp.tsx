import { useCallback, useEffect, useState } from 'react'
import type { RoleAppProps } from '../../App'
import Layout, { NavItem } from '../../components/Layout'
import { ConfirmDialog, useNotify } from '../../components/ui'
import { errorMessage, fetchAllMyOrders, ordersApi } from '../../api/client'
import { parseRoute } from '../../lib/useHashRoute'
import type { Order } from '../../types'
import CustomerOverview from './CustomerOverview'
import CreateOrder from './CreateOrder'
import MyOrders from './MyOrders'
import TrackOrder from './TrackOrder'
import OrderHistory from './OrderHistory'

export interface CustomerPageProps {
  orders: Order[]
  loading: boolean
  error: string
  reload: () => Promise<void>
  navigate: (path: string) => void
  requestCancel: (order: Order) => void
}

const NAV: NavItem[] = [
  { path: '/', label: 'Dashboard' },
  { path: '/new', label: 'Create Order' },
  { path: '/orders', label: 'My Orders' },
  { path: '/track', label: 'Track Order' },
  { path: '/history', label: 'Order History' }
]

export default function CustomerApp({ user, path, navigate, onSignOut }: RoleAppProps) {
  const notify = useNotify()
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [cancelTarget, setCancelTarget] = useState<Order | null>(null)
  const [cancelling, setCancelling] = useState(false)

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setOrders(await fetchAllMyOrders())
      setError('')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { reload() }, [reload])

  async function confirmCancel() {
    if (!cancelTarget) return
    setCancelling(true)
    try {
      await ordersApi.cancel(cancelTarget.id)
      notify(`Order #${cancelTarget.id} was cancelled.`)
      await reload()
    } catch (e) {
      notify(errorMessage(e), 'error')
    } finally {
      setCancelling(false)
      setCancelTarget(null)
    }
  }

  const { pathname, segments } = parseRoute(path)
  const page: CustomerPageProps = { orders, loading, error, reload, navigate, requestCancel: setCancelTarget }

  let content
  if (pathname === '/new') content = <CreateOrder {...page} />
  else if (pathname === '/orders') content = <MyOrders {...page} />
  else if (segments[0] === 'track') content = <TrackOrder {...page} orderId={segments[1] ? Number(segments[1]) : null} />
  else if (pathname === '/history') content = <OrderHistory {...page} />
  else content = <CustomerOverview {...page} userName={user.name} />

  return (
    <Layout user={user} nav={NAV} path={pathname} onSignOut={onSignOut}>
      {content}
      {cancelTarget && (
        <ConfirmDialog title={`Cancel order #${cancelTarget.id}?`} confirmLabel="Yes, cancel order" cancelLabel="Keep order"
          busy={cancelling} onCancel={() => setCancelTarget(null)} onConfirm={confirmCancel}
          message={<p>Only pending orders can be cancelled. This cannot be undone.</p>} />
      )}
    </Layout>
  )
}
