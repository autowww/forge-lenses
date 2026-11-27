import { Link, useLocation } from 'react-router-dom'
import { Guide } from '../guide/Guide'
import { GlobalSearch } from '../search/GlobalSearch'
import { SETTINGS_DESTINATION, currentDestination } from './clearNav'
import { DestinationIcon } from './DestinationIcon'
import type { ClearTheme } from './useClearTheme'

function ThemeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24">
      <path d="M21 14.5A8.5 8.5 0 1 1 9.5 3a7 7 0 0 0 11.5 11.5z" />
    </svg>
  )
}

export function TopBar({ theme, onToggleTheme }: { theme: ClearTheme; onToggleTheme: () => void }) {
  const { pathname } = useLocation()
  const current = currentDestination(pathname)
  const settingsCurrent = current?.id === SETTINGS_DESTINATION.id
  return (
    <header className="lc-topbar">
      <p className="lc-topbar__context">{current?.label ?? ''}</p>
      <div className="lc-topbar__actions">
        <GlobalSearch />
        <Guide />
        <button
          type="button"
          className="lc-icon-button"
          aria-label="Dark theme"
          aria-pressed={theme === 'dark'}
          onClick={onToggleTheme}
        >
          <ThemeIcon />
        </button>
        <Link
          to={SETTINGS_DESTINATION.to}
          className="lc-topbar__mobile-settings"
          aria-label={SETTINGS_DESTINATION.label}
          aria-current={settingsCurrent ? 'page' : undefined}
        >
          <DestinationIcon id={SETTINGS_DESTINATION.id} />
        </Link>
      </div>
    </header>
  )
}
