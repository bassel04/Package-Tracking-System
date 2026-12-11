import { Alert, Empty, Loading, PageHeader } from '../../components/ui'
import { formatDate, isClosed } from '../../lib/format'
import type { AdminPageProps } from './AdminApp'

export default function CourierManagement({ couriers, orders, loading, error, reload, workload }: AdminPageProps) {
  return (
    <>
      <PageHeader title="Couriers" actions={
        <button type="button" className="btn" disabled={loading} onClick={() => reload()}>Refresh</button>
      } />
      {error && <Alert kind="error">{error}</Alert>}

      {loading && couriers.length === 0 ? <Loading /> : couriers.length === 0 ? <Empty>No couriers yet.</Empty> : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>ID</th><th>Name</th><th>Email</th><th>Phone</th><th>Joined</th><th>Waiting acceptance</th><th>On delivery</th><th>Delivered</th><th>Current assignments</th></tr>
            </thead>
            <tbody>
              {couriers.map(courier => {
                const load = workload(courier.id)
                const current = orders.filter(o => o.courier_id === courier.id && !isClosed(o.status))
                return (
                  <tr key={courier.id}>
                    <td>{courier.id}</td>
                    <td>{courier.name}</td>
                    <td>{courier.email}</td>
                    <td>{courier.phone || '-'}</td>
                    <td>{formatDate(courier.created_at)}</td>
                    <td>{load.awaiting}</td>
                    <td>{load.active}</td>
                    <td>{load.delivered}</td>
                    <td className="actions">
                      {current.length === 0 ? '-' : current.map(o => <a key={o.id} href={`#/order/${o.id}`}>#{o.id}</a>)}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <h2>Adding a courier</h2>
      <p className="muted">
        Public registration only creates customer accounts. Courier accounts are created on the server with this command
        (it asks for the password):
      </p>
      <pre className="code">podman compose exec backend python -m app.create_user --role COURIER --email courier@example.com --name "Courier Name" --phone 01000000000</pre>
    </>
  )
}
