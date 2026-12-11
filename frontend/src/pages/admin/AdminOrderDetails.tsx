import { useEffect, useState } from 'react'
import OrderView from '../../components/OrderView'
import { ConfirmDialog, PageHeader, useNotify } from '../../components/ui'
import { adminApi, errorMessage } from '../../api/client'
import { ASSIGNABLE, STATUS_LABEL, VALID_TRANSITIONS } from '../../lib/format'
import type { Order, OrderStatus } from '../../types'
import type { AdminPageProps } from './AdminApp'

/** Admin controls for one order: assign courier, change status, delete. */
function AdminActions({ order, reloadOrder, page }: { order: Order; reloadOrder: () => Promise<void>; page: AdminPageProps }) {
  const notify = useNotify()
  const [courierId, setCourierId] = useState('')
  const [status, setStatus] = useState<OrderStatus | ''>('')
  const [busy, setBusy] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const transitions = VALID_TRANSITIONS[order.status]

  async function assign() {
    setBusy(true)
    if (await page.assign(order, Number(courierId))) { setCourierId(''); await reloadOrder() }
    setBusy(false)
  }

  async function updateStatus() {
    if (!status) return
    setBusy(true)
    try {
      await adminApi.updateStatus(order.id, status)
      notify(`Order #${order.id} changed to ${STATUS_LABEL[status]}.`)
      setStatus('')
      await Promise.all([reloadOrder(), page.reload()])
    } catch (e) {
      notify(errorMessage(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  async function remove() {
    setBusy(true)
    try {
      await adminApi.deleteOrder(order.id)
      notify(`Order #${order.id} was deleted.`)
      await page.reload()
      page.navigate('/orders')
    } catch (e) {
      notify(errorMessage(e), 'error')
      setBusy(false)
      setConfirmDelete(false)
    }
  }

  return (
    <>
      {ASSIGNABLE.includes(order.status) && (
        <div className="inline-form">
          <label>{order.courier_id ? 'Reassign courier' : 'Assign courier'}
            <select value={courierId} onChange={e => setCourierId(e.target.value)}>
              <option value="">Choose courier...</option>
              {page.couriers.map(c => (
                <option key={c.id} value={c.id} disabled={c.id === order.courier_id}>{c.name}{c.id === order.courier_id ? ' - current' : ''}</option>
              ))}
            </select>
          </label>
          <button type="button" className="btn btn-primary" disabled={!courierId || busy} onClick={assign}>
            {order.courier_id ? 'Reassign' : 'Assign'}
          </button>
        </div>
      )}
      {transitions.length > 0 && (
        <div className="inline-form">
          <label>Change status
            <select value={status} onChange={e => setStatus(e.target.value as OrderStatus)}>
              <option value="">Choose status...</option>
              {transitions.map(s => <option key={s} value={s}>{s === 'PENDING' ? 'Pending (remove courier)' : STATUS_LABEL[s]}</option>)}
            </select>
          </label>
          <button type="button" className="btn" disabled={!status || busy} onClick={updateStatus}>Apply</button>
        </div>
      )}
      <div>
        <button type="button" className="btn btn-danger" disabled={busy} onClick={() => setConfirmDelete(true)}>Delete order</button>
      </div>
      {confirmDelete && (
        <ConfirmDialog title={`Delete order #${order.id}?`} confirmLabel="Delete" busy={busy}
          onCancel={() => setConfirmDelete(false)} onConfirm={remove}
          message={<p>The order and its status history will be permanently removed.</p>} />
      )}
    </>
  )
}

export default function AdminOrderDetails(props: AdminPageProps & { orderId: number | null }) {
  const { orderId, navigate } = props
  const [input, setInput] = useState(orderId ? String(orderId) : '')
  useEffect(() => { setInput(orderId ? String(orderId) : '') }, [orderId])

  return (
    <>
      <PageHeader title="Order Details" />
      <form className="inline-form" onSubmit={event => { event.preventDefault(); if (input) navigate(`/order/${input}`) }}>
        <label>Order number
          <input inputMode="numeric" value={input} onChange={e => setInput(e.target.value.replace(/\D/g, ''))} />
        </label>
        <button className="btn btn-primary" disabled={!input}>Open</button>
      </form>
      {orderId ? (
        <OrderView key={orderId} role="ADMIN" orderId={orderId}
          actions={(order, reloadOrder) => <AdminActions order={order} reloadOrder={reloadOrder} page={props} />} />
      ) : (
        <p className="muted">Enter an order number, or open an order from All Orders.</p>
      )}
    </>
  )
}
