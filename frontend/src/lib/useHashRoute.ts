import { useCallback, useEffect, useState } from 'react'

/** Splits "/orders?status=PENDING" into its path and query parameters. */
export function parseRoute(path: string) {
  const [pathname, search = ''] = path.split('?')
  return { pathname: pathname || '/', segments: pathname.split('/').filter(Boolean), query: new URLSearchParams(search) }
}

function currentPath() {
  return window.location.hash.replace(/^#/, '') || '/'
}

/**
 * Minimal hash router: pages survive refresh and the browser back button
 * works, without adding a routing dependency. Nginx needs no extra config.
 */
export function useHashRoute(): [string, (path: string) => void] {
  const [path, setPath] = useState(currentPath)

  useEffect(() => {
    const onChange = () => setPath(currentPath())
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])

  const navigate = useCallback((next: string) => {
    if (currentPath() === next) return
    window.location.hash = next
    window.scrollTo({ top: 0 })
  }, [])

  return [path, navigate]
}
