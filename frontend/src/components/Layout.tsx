import React, { useEffect } from 'react'
import { NoticeBar, useNotice } from './ui'
import type { Role, User } from '../types'

export interface NavItem {
  path: string
  label: string
}

const ROLE_LABEL: Record<Role, string> = { USER: 'Customer', ADMIN: 'Admin', COURIER: 'Courier' }

function isActive(itemPath: string, current: string) {
  return itemPath === '/' ? current === '/' : current === itemPath || current.startsWith(`${itemPath}/`)
}

/** Header with the signed-in user, a navigation list and the page content. */
export default function Layout({ user, nav, path, onSignOut, children }: {
  user: User; nav: NavItem[]; path: string; onSignOut: () => void; children: React.ReactNode
}) {
  const { clear } = useNotice()
  const current = nav.find(item => isActive(item.path, path))

  useEffect(() => {
    document.title = `${current?.label ?? 'Order'} - Package Tracking System`
  }, [current?.label])

  return (
    <div className="app">
      <header className="header">
        <strong className="header-title">Package Tracking System</strong>
        <span className="header-user">{user.name} ({ROLE_LABEL[user.role]})</span>
        <button type="button" className="btn" onClick={onSignOut}>Sign out</button>
      </header>
      <div className="app-body">
        <nav className="nav" aria-label="Main navigation">
          {nav.map(item => (
            <a key={item.path} href={`#${item.path}`} onClick={clear}
              className={isActive(item.path, path) ? 'active' : undefined}
              aria-current={isActive(item.path, path) ? 'page' : undefined}>
              {item.label}
            </a>
          ))}
        </nav>
        <main className="main">
          <NoticeBar />
          {children}
        </main>
      </div>
    </div>
  )
}
