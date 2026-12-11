import { useState } from 'react'
import { Alert, ConfirmDialog, Empty, Loading, PageHeader, StatusBadge, useNotify } from '../../components/ui'
import { adminApi, errorMessage } from '../../api/client'
import { ALL_STATUSES, STATUS_LABEL, VALID_TRANSITIONS, formatDateTime, matchesSearch } from '../../lib/format'
import type { Order, OrderStatus } from '../../types'
import type { AdminPageProps } from './AdminApp'

const PAGE_SIZE = 15

/** Status drop-down + Update button for one table row (only legal next statuses are offered). */
function StatusUpdate({ order, reload }: { order: Order; reload: () => Promise<void> }) {
  const notify = useNotify()
  const [next, setNext] = useState<OrderStatus | ''>('')
  const [busy, setBusy] = useState(false)
  const options = VALID_TRANSITIONS[order.status]
  if (options.length === 0) return <span className="muted">-</span>

  async function apply() {
    if (!next) return
    setBusy(true)
    try {
      await adminApi.updateStatus(order.id, next)
      notify(`Order #${order.id} changed to ${STATUS_LABEL[next]}.`)
      setNext('')
      await reload()
    } catch (e) {
      notify(errorMessage(e), 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <span className="row-form">
      <select aria-label={`New status for order #${order.id}`} value={next} onChange={e => setNext(e.target.value as OrderStatus)}>
        <option value="">Change to...</option>
        {options.map(s => <option key={s} value={s}>{s === 'PENDING' ? 'Pending (remove courier)' : STATUS_LABEL[s]}</option>)}
      </select>
      <button type="button" className="btn" disabled={!next || busy} onClick={apply}>Update</button>
    </span>
  )
}

export default function AdminOrders({ orders, couriers, loading, error, reload }: AdminPageProps) {
  const notify = useNotify()
  const [deleteTarget, setDeleteTarget] = useState<Order | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('all')
  const [courier, setCourier] = useState('all')
  const [page, setPage] = useState(1)

  const filtered = orders.filter(order =>
    (status === 'all' || order.status === status) &&
    (courier === 'all' || (courier === 'none' ? order.courier_id === null : order.courier_id === Number(courier))) &&
    matchesSearch(order, search))
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pages)
  const rows = filtered.slice((current - 1) * PAGE_SIZE, current * PAGE_SIZE)

  async function confirmDelete() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await adminApi.deleteOrder(deleteTarget.id)
      notify(`Order #${deleteTarget.id} was deleted.`)
      await reload()
    } catch (e) {
      notify(errorMessage(e), 'error')
    } finally {
      setDeleting(false)
      setDeleteTarget(null)
    }
  }

  return (
    <>
      <PageHeader title="All Orders" actions={
        <button type="button" className="btn" disabled={loading} onClick={() => reload()}>Refresh orders</button>
      } />
      {error && <Alert kind="error">{error}</Alert>}

      <div className="filters">
        <label>Search
          <input type="search" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }} placeholder="Order #, address, package, courier" />
        </label>
        <label>Status
          <select value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}>
            <option value="all">All statuses</option>
            {ALL_STATUSES.map(s => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
          </select>
        </label>
        <label>Courier
          <select value={courier} onChange={e => { setCourier(e.target.value); setPage(1) }}>
            <option value="all">All couriers</option>
            <option value="none">Not assigned</option>
            {couriers.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      </div>

      {loading && orders.length === 0 ? <Loading /> : rows.length === 0 ? <Empty>No orders found.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Order</th><th>Package</th><th>Pickup</th><th>Drop-off</th><th>Status</th><th>Courier</th><th>Delivery time</th><th>Update status</th><th>Actions</th></tr>
            </thead>
            <tbody>
              {rows.map(order => (
                <tr key={order.id}>
                  <td>#{order.id}</td>
                  <td>{order.package_details || '-'}</td>
                  <td>{order.pickup_location}</td>
                  <td>{order.dropoff_location}</td>
                  <td><StatusBadge status={order.status} /></td>
                  <td>{order.courier?.name || '-'}</td>
                  <td>{formatDateTime(order.delivery_time)}</td>
                  <td><StatusUpdate order={order} reload={reload} /></td>
                  <td className="actions">
                    <a href={`#/order/${order.id}`}>Details</a>
                    <button type="button" className="link-button danger" onClick={() => setDeleteTarget(order)}>Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {filtered.length > PAGE_SIZE && (
        <div className="pagination">
          <button type="button" className="btn" disabled={current <= 1} onClick={() => setPage(current - 1)}>Previous</button>
          <span>Page {current} of {pages} ({filtered.length} orders)</span>
          <button type="button" className="btn" disabled={current >= pages} onClick={() => setPage(current + 1)}>Next</button>
        </div>
      )}

      {deleteTarget && (
        <ConfirmDialog title={`Delete order #${deleteTarget.id}?`} confirmLabel="Delete" busy={deleting}
          onCancel={() => setDeleteTarget(null)} onConfirm={confirmDelete}
          message={<p>The order and its status history will be permanently removed.</p>} />
      )}
    </>
  )
}
