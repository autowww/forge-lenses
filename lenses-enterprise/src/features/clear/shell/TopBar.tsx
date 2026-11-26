import { Link, useLocation } from 'react-router-dom'
import { SETTINGS_DESTINATION, currentDestination } from './clearNav'

function SettingsIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21" />
    </svg>
  )
}

export function TopBar() {
  const { pathname } = useLocation()
  const current = currentDestination(pathname)
  const settingsCurrent = current?.id === SETTINGS_DESTINATION.id
  return (
    <header className="lc-topbar">
      <p className="lc-topbar__context">{current?.label ?? ''}</p>
      <div className="lc-topbar__actions">
        <Link
          to={SETTINGS_DESTINATION.to}
          className="lc-topbar__mobile-settings"
          aria-label={SETTINGS_DESTINATION.label}
          aria-current={settingsCurrent ? 'page' : undefined}
        >
          <SettingsIcon />
        </Link>
      </div>
    </header>
  )
}
