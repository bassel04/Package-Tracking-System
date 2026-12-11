import React, { useState } from 'react'
import { Alert, PageHeader, useNotify } from '../../components/ui'
import { errorMessage, ordersApi } from '../../api/client'
import { localDateTimeInput } from '../../lib/format'
import type { CustomerPageProps } from './CustomerApp'

export default function CreateOrder({ reload, navigate }: CustomerPageProps) {
  const notify = useNotify()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const field = (name: string) => String(form.get(name) ?? '').trim()
    const deliveryTime = new Date(field('delivery_time'))
    if (Number.isNaN(deliveryTime.getTime()) || deliveryTime <= new Date()) {
      setError('Delivery time must be in the future.')
      return
    }
    setBusy(true); setError('')
    try {
      const { data } = await ordersApi.create({
        pickup_location: field('pickup_location'),
        dropoff_location: field('dropoff_location'),
        package_details: field('package_details'),
        delivery_time: deliveryTime.toISOString()
      })
      notify(`Order #${data.id} created.`)
      await reload()
      navigate(`/track/${data.id}`)
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <PageHeader title="Create Order" />
      {error && <Alert kind="error">{error}</Alert>}
      <form className="form form-narrow" onSubmit={submit}>
        <label>Pickup location<input name="pickup_location" maxLength={255} required /></label>
        <label>Drop-off location<input name="dropoff_location" maxLength={255} required /></label>
        <label>Package details<textarea name="package_details" maxLength={2000} required rows={3} /></label>
        <label>Delivery time<input type="datetime-local" name="delivery_time" min={localDateTimeInput(new Date())} required /></label>
        <div>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Submitting...' : 'Submit order'}</button>
        </div>
      </form>
    </>
  )
}
