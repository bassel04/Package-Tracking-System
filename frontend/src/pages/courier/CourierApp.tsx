import { useCallback, useEffect, useState } from 'react'
import type { RoleAppProps } from '../../App'
import Layout, { NavItem } from '../../components/Layout'
import OrderView from '../../components/OrderView'
import { ConfirmDialog, PageHeader, useNotify } from '../../components/ui'
import { courierApi, CourierNextStatus, CourierOrder } from '../../api/courier'
import { errorMessage } from '../../api/client'
import { parseRoute } from '../../lib/useHashRoute'
import { STATUS_LABEL } from '../../lib/format'
import CourierOverview from './CourierOverview'
import AssignedOrders from './AssignedOrders'
import RespondOrders from './RespondOrders'
import UpdateStatus from './UpdateStatus'
import DeliveryHistory from './DeliveryHistory'

export interface CourierPageProps {
  orders: CourierOrder[]
  loading: boolean
  error: string
  reload: () => Promise<void>
  busyOrderId: number | null
  onAccept: (orderId: number) => void
  onDecline: (order: CourierOrder) => void
  onAdvance: (orderId: number, next: CourierNextStatus) => void
}

const NAV: NavItem[] = [
  { path: '/', label: 'Dashboard' },
  { path: '/assigned', label: 'Assigned Orders' },
  { path: '/respond', label: 'Accept / Decline Orders' },
  { path: '/status', label: 'Update Delivery Status' },
  { path: '/history', label: 'Delivery History' }
]

export default function CourierApp({ user, path, onSignOut }: RoleAppProps) {
  const notify = useNotify()
  const [orders, setOrders] = useState<CourierOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [busyOrderId, setBusyOrderId] = useState<number | null>(null)
  const [declineTarget, setDeclineTarget] = useState<CourierOrder | null>(null)

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setOrders((await courierApi.getOrders()).data)
      setError('')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { reload() }, [reload])

  const replace = (updated: CourierOrder) => setOrders(prev => prev.map(o => (o.id === updated.id ? updated : o)))

  async function run(orderId: number, action: () => Promise<void>) {
    setBusyOrderId(orderId)
    try {
      await action()
    } catch (e) {
      notify(errorMessage(e), 'error')
      reload()
    } finally {
      setBusyOrderId(null)
    }
  }

  const onAccept = (orderId: number) => run(orderId, async () => {
    replace((await courierApi.acceptOrder(orderId)).data)
    notify(`Order #${orderId} accepted.`)
  })

  const onAdvance = (orderId: number, next: CourierNextStatus) => run(orderId, async () => {
    replace((await courierApi.updateStatus(orderId, next)).data)
    notify(`Order #${orderId} marked as ${STATUS_LABEL[next]}.`)
  })

  async function confirmDecline() {
    if (!declineTarget) return
    const id = declineTarget.id
    await run(id, async () => {
      await courierApi.declineOrder(id)
      setOrders(prev => prev.filter(o => o.id !== id))
      notify(`Order #${id} declined. It is back to Pending for the admin to reassign.`)
    })
    setDeclineTarget(null)
  }

  const { pathname, segments } = parseRoute(path)
  const page: CourierPageProps = { orders, loading, error, reload, busyOrderId, onAccept, onDecline: setDeclineTarget, onAdvance }

  let content
  if (pathname === '/assigned') content = <AssignedOrders {...page} />
  else if (pathname === '/respond') content = <RespondOrders {...page} />
  else if (pathname === '/status') content = <UpdateStatus {...page} />
  else if (pathname === '/history') content = <DeliveryHistory {...page} />
  else if (segments[0] === 'order' && segments[1]) {
    const id = Number(segments[1])
    const version = orders.find(o => o.id === id)?.updated_at ?? ''
    content = <><PageHeader title="Order Details" /><OrderView key={`${id}-${version}`} role="COURIER" orderId={id} /></>
  } else content = <CourierOverview {...page} />

  return (
    <Layout user={user} nav={NAV} path={pathname} onSignOut={onSignOut}>
      {content}
      {declineTarget && (
        <ConfirmDialog title={`Decline order #${declineTarget.id}?`} confirmLabel="Confirm Decline" cancelLabel="Keep Order"
          busy={busyOrderId === declineTarget.id} onCancel={() => setDeclineTarget(null)} onConfirm={confirmDecline}
          message={<p>The order will be removed from your list and returned to <strong>Pending</strong> so the admin can assign another courier.</p>} />
      )}
    </Layout>
  )
}
