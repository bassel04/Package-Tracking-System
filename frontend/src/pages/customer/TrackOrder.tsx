import { useEffect, useState } from 'react'
import OrderView from '../../components/OrderView'
import { PageHeader } from '../../components/ui'
import type { CustomerPageProps } from './CustomerApp'

export default function TrackOrder({ orderId, orders, navigate, requestCancel }: CustomerPageProps & { orderId: number | null }) {
  const [input, setInput] = useState(orderId ? String(orderId) : '')
  useEffect(() => { setInput(orderId ? String(orderId) : '') }, [orderId])

  // Reload the view when the order changes in the list (e.g. after cancelling it).
  const version = orders.find(o => o.id === orderId)?.updated_at ?? ''

  return (
    <>
      <PageHeader title="Track Order" />
      <form className="inline-form" onSubmit={event => { event.preventDefault(); if (input) navigate(`/track/${input}`) }}>
        <label>Order number
          <input inputMode="numeric" value={input} onChange={e => setInput(e.target.value.replace(/\D/g, ''))} />
        </label>
        <button className="btn btn-primary" disabled={!input}>Track</button>
      </form>

      {orderId ? (
        <OrderView key={`${orderId}-${version}`} role="USER" orderId={orderId}
          actions={order => order.status === 'PENDING' ? (
            <button type="button" className="btn btn-danger" onClick={() => requestCancel(order)}>Cancel order</button>
          ) : null} />
      ) : (
        <p className="muted">Enter the order number shown on My Orders.</p>
      )}
    </>
  )
}
