import { useCallback, useEffect, useState } from 'react'
import { authApi, errorMessage, TOKEN_KEY } from './api/client'
import { useHashRoute } from './lib/useHashRoute'
import { Loading, NoticeProvider } from './components/ui'
import AuthPage from './pages/AuthPage'
import CustomerApp from './pages/customer/CustomerApp'
import AdminApp from './pages/admin/AdminApp'
import CourierApp from './pages/courier/CourierApp'
import type { User } from './types'

export interface RoleAppProps {
  user: User
  path: string
  navigate: (path: string) => void
  onSignOut: () => void
}

/** Session handling and role routing. Each role only ever mounts its own pages. */
export default function App() {
  const [user, setUser] = useState<User | null>(null)
  const [checking, setChecking] = useState(true)
  const [message, setMessage] = useState('')
  const [path, navigate] = useHashRoute()

  const signOut = useCallback((reason = '') => {
    localStorage.removeItem(TOKEN_KEY)
    setUser(null)
    setMessage(reason)
    navigate('/')
  }, [navigate])

  useEffect(() => {
    const expired = () => signOut('Your session expired. Sign in again.')
    window.addEventListener('session-expired', expired)
    if (localStorage.getItem(TOKEN_KEY)) {
      authApi.me().then(r => setUser(r.data)).catch(e => setMessage(errorMessage(e))).finally(() => setChecking(false))
    } else {
      setChecking(false)
    }
    return () => window.removeEventListener('session-expired', expired)
  }, [signOut])

  if (checking) return <Loading label="Loading your session..." />

  if (!user) {
    return <AuthPage key={message} initialMessage={message} onSignedIn={signedIn => { setMessage(''); setUser(signedIn); navigate('/') }} />
  }

  const props: RoleAppProps = { user, path, navigate, onSignOut: () => signOut() }
  return (
    <NoticeProvider key={user.id}>
      {user.role === 'ADMIN' ? <AdminApp {...props} /> : user.role === 'COURIER' ? <CourierApp {...props} /> : <CustomerApp {...props} />}
    </NoticeProvider>
  )
}
