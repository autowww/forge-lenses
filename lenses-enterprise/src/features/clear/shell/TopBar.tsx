import { useLocation } from 'react-router-dom'
import { currentDestination } from './clearNav'

export function TopBar() {
  const { pathname } = useLocation()
  const current = currentDestination(pathname)
  return (
    <header className="lc-topbar">
      <p className="lc-topbar__context">{current?.label ?? ''}</p>
      <div className="lc-topbar__actions" />
    </header>
  )
}
