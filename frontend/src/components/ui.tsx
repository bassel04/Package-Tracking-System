import React, { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { STATUS_LABEL } from '../lib/format'
import type { OrderStatus } from '../types'

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`status-badge status-${status.toLowerCase()}`}>{STATUS_LABEL[status] || status}</span>
}

export function PageHeader({ title, actions }: { title: string; actions?: React.ReactNode }) {
  return (
    <div className="page-header">
      <h1>{title}</h1>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  )
}

/** A row of simple numbers, e.g. order counts. */
export function Stats({ items }: { items: { label: string; value: React.ReactNode }[] }) {
  return (
    <div className="stats">
      {items.map(item => (
        <div key={item.label} className="stat">
          <span className="stat-value">{item.value}</span>
          <span className="stat-label">{item.label}</span>
        </div>
      ))}
    </div>
  )
}

export function Alert({ kind = 'info', children, onDismiss }: {
  kind?: 'info' | 'success' | 'error'; children: React.ReactNode; onDismiss?: () => void
}) {
  return (
    <div className={`alert alert-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      <span>{children}</span>
      {onDismiss && <button type="button" className="link-button" onClick={onDismiss} aria-label="Dismiss message">×</button>}
    </div>
  )
}

export function Loading({ label = 'Loading...' }: { label?: string }) {
  return <p className="loading" role="status">{label}</p>
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="empty">{children}</p>
}

/** Small centered dialog used for confirmations. Escape or the backdrop closes it. */
export function ConfirmDialog({ title, message, confirmLabel, cancelLabel = 'Go back', busy = false, onConfirm, onCancel }: {
  title: string; message: React.ReactNode; confirmLabel: string; cancelLabel?: string
  busy?: boolean; onConfirm: () => void; onCancel: () => void
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !busy) onCancel() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [busy, onCancel])

  return (
    <div className="overlay" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onCancel() }}>
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
        <h2 id="dialog-title">{title}</h2>
        <div className="dialog-body">{message}</div>
        <div className="dialog-actions">
          <button type="button" className="btn" disabled={busy} onClick={onCancel}>{cancelLabel}</button>
          <button type="button" className="btn btn-danger" disabled={busy} onClick={onConfirm} autoFocus>
            {busy ? 'Please wait...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  )
}

type NoticeKind = 'success' | 'error'
interface NoticeState { notice: { message: string; kind: NoticeKind } | null; notify: (message: string, kind?: NoticeKind) => void; clear: () => void }
const NoticeContext = createContext<NoticeState>({ notice: null, notify: () => {}, clear: () => {} })

/** One message at a time, shown above the page content (e.g. "Order #5 created."). */
export function NoticeProvider({ children }: { children: React.ReactNode }) {
  const [notice, setNotice] = useState<NoticeState['notice']>(null)
  const notify = useCallback((message: string, kind: NoticeKind = 'success') => setNotice({ message, kind }), [])
  const clear = useCallback(() => setNotice(null), [])
  return <NoticeContext.Provider value={{ notice, notify, clear }}>{children}</NoticeContext.Provider>
}

export const useNotify = () => useContext(NoticeContext).notify
export const useNotice = () => useContext(NoticeContext)

export function NoticeBar() {
  const { notice, clear } = useNotice()
  if (!notice) return null
  return <Alert kind={notice.kind} onDismiss={clear}>{notice.message}</Alert>
}
