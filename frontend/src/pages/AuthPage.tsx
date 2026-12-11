import React, { useState } from 'react'
import { Alert } from '../components/ui'
import { authApi, errorMessage, TOKEN_KEY } from '../api/client'
import type { Role, User } from '../types'

const ROLES: { value: Role; label: string }[] = [
  { value: 'USER', label: 'Customer' },
  { value: 'ADMIN', label: 'Admin' },
  { value: 'COURIER', label: 'Courier' }
]

/** Sign in and customer registration. Staff accounts are created by the CLI, never here. */
export default function AuthPage({ onSignedIn, initialMessage = '' }: { onSignedIn: (user: User) => void; initialMessage?: string }) {
  const [registering, setRegistering] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(initialMessage)
  const [role, setRole] = useState<Role>('USER')

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const field = (name: string) => String(form.get(name) ?? '')
    setBusy(true); setError(''); setNotice('')
    try {
      if (registering) {
        await authApi.register({ name: field('name'), email: field('email'), phone: field('phone'), password: field('password') })
        setRegistering(false)
        setNotice('Account created. Sign in to continue.')
      } else {
        const { data } = await authApi.login(field('email'), field('password'))
        // The role always comes from the server; the chosen type must match the account.
        if (data.user.role !== role) {
          const actual = ROLES.find(r => r.value === data.user.role)?.label
          const chosen = ROLES.find(r => r.value === role)?.label
          setError(`This account is registered as ${actual}, not ${chosen}. Choose "${actual}" and sign in again.`)
          return
        }
        localStorage.setItem(TOKEN_KEY, data.access_token)
        onSignedIn(data.user)
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth">
      <p className="auth-project">Package Tracking System</p>
      <h1>{registering ? 'Create an account' : 'Sign in'}</h1>
      {notice && <Alert kind="success">{notice}</Alert>}
      {error && <Alert kind="error">{error}</Alert>}

      <form key={String(registering)} className="form" onSubmit={submit}>
        {!registering && (
          <fieldset className="role-choice">
            <legend>Sign in as</legend>
            {ROLES.map(r => (
              <label key={r.value}>
                <input type="radio" name="role" value={r.value} checked={role === r.value} onChange={() => setRole(r.value)} />
                {r.label}
              </label>
            ))}
          </fieldset>
        )}
        {registering && (
          <label>Full name<input name="name" maxLength={120} required autoComplete="name" /></label>
        )}
        <label>Email<input name="email" type="email" required autoComplete="email" /></label>
        {registering && (
          <label>Phone<input name="phone" type="tel" maxLength={20} required autoComplete="tel" /></label>
        )}
        <label>Password<input name="password" type="password" minLength={registering ? 8 : 1} maxLength={128} required
          autoComplete={registering ? 'new-password' : 'current-password'} /></label>
        <button className="btn btn-primary" disabled={busy}>
          {busy ? 'Please wait...' : registering ? 'Register' : 'Sign in'}
        </button>
      </form>

      <p className="auth-switch">
        {registering ? 'Already have an account? ' : "Don't have an account? "}
        <button type="button" className="link-button" disabled={busy}
          onClick={() => { setRegistering(!registering); setError(''); setNotice('') }}>
          {registering ? 'Back to sign in' : 'Create an account'}
        </button>
      </p>
      {registering && <p className="muted small">Registration creates a customer account. Admin and courier accounts are created by the system administrator.</p>}
    </main>
  )
}
