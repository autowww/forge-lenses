import { Link, useLocation } from 'react-router-dom'
import { HeaderUtilities } from '../components/HeaderUtilities'
import { WindowChrome } from '../components/WindowChrome'
import { getPrimarySectionLabel } from '../nav/studioVisibleCopy'
import { resolveTopSection } from '../nav/resolveNavSection'
import { useNavigationMode } from '../nav/useNavigationMode'
import { useStudioCommandBar } from '../context/StudioCommandBarContext'

export type StudioAppBarProps = {
  electronShell?: boolean
  squareUi?: boolean
}

/** Compact app bar for shell v2/v3. */
export function StudioAppBar({ electronShell = false, squareUi = false }: StudioAppBarProps) {
  const { pathname, search } = useLocation()
  const { mode } = useNavigationMode()
  const section = resolveTopSection(pathname, search, mode)
  const sectionLabel = getPrimarySectionLabel(section)
  const { open } = useStudioCommandBar()

  if (squareUi) {
    return (
      <header
        className={`le-app-bar le-shell-v3__app-bar le-app-bar--square${electronShell ? ' le-app-bar--electron' : ''}`}
        data-testid="studio-app-bar"
      >
        <div className="le-app-bar__row">
          <div className="le-app-bar__crumb">
            Forge Studio <span className="le-app-bar__crumb-muted">/ {sectionLabel}</span>
          </div>
          {electronShell ? (
            <div
              className="le-app-bar__drag"
              data-ks-hash="DLg"
              data-ks-type="chrome-region"
              data-ks-name="window-drag-pane"
              aria-label="Drag to move window"
              title="Drag to move window"
            />
          ) : null}
          <div className="le-app-bar__right">
            <button
              type="button"
              className="le-app-bar__search-link"
              onClick={() => open('find')}
            >
              ⌕ Search…
            </button>
            <span className="le-app-bar__live" aria-live="polite">● LIVE</span>
            {electronShell ? <WindowChrome /> : <HeaderUtilities />}
          </div>
        </div>
      </header>
    )
  }

  return (
    <header
      className={`le-app-bar le-shell-v2__app-bar${electronShell ? ' le-app-bar--electron' : ''}`}
      data-testid="studio-app-bar"
    >
      <div className="le-app-bar__row">
        <Link className="le-nav__brand le-nav__brand--lockup" to="/" title="Home" aria-label="Home">
          <span className="le-brand-icon" aria-hidden="true">F</span>
          <span className="le-brand-text">Forge Studio</span>
        </Link>
        {electronShell ? (
          <div className="le-header__drag" aria-label="Drag to move window" title="Drag to move window" />
        ) : null}
        <Link to="/search" className="le-app-bar__search-link" title="Search">
          Search
        </Link>
        <button
          type="button"
          className="le-app-bar__health"
          title="Workspace health summary"
          aria-label="Workspace health summary"
          disabled
        >
          Health
        </button>
        <HeaderUtilities />
      </div>
    </header>
  )
}
