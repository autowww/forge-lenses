import { NavLink, useLocation } from 'react-router-dom'
import { getTopNav } from '../nav/navigationConfig'
import { resolveTopSection } from '../nav/resolveNavSection'
import { useNavigationMode } from '../nav/useNavigationMode'
import { SquareRailIcon } from '../components/square/SquareRailIcon'

type RailIconId = 'home' | 'today' | 'work' | 'projects' | 'knowledge' | 'deploy' | 'sites'

export type StudioIconRailProps = {
  expanded: boolean
  onToggleExpanded: () => void
}

export function StudioIconRail({ expanded, onToggleExpanded }: StudioIconRailProps) {
  const { pathname, search } = useLocation()
  const { mode } = useNavigationMode()
  const active = resolveTopSection(pathname, search, mode)
  const items = getTopNav(mode)

  return (
    <aside
      className={`le-icon-rail${expanded ? ' le-icon-rail--expanded' : ''}`}
      aria-label="Studio sections"
    >
      <NavLink to="/requirements" className="le-icon-rail__logo" title="Requirements" aria-label="Requirements">
        <span className="le-icon-rail__logo-mark" aria-hidden="true">F</span>
        {expanded ? <span className="le-icon-rail__logo-text">Forge Studio</span> : null}
      </NavLink>
      <nav className="le-icon-rail__nav">
        {items.map((item) => (
          <NavLink
            key={item.id}
            to={item.to}
            end={item.id === 'home'}
            className={`le-icon-rail__btn${active === item.id ? ' le-icon-rail__btn--active' : ''}`}
            title={item.label}
            aria-label={item.label}
          >
            <SquareRailIcon id={item.id as RailIconId} />
            {expanded ? <span className="le-icon-rail__label">{item.label}</span> : null}
          </NavLink>
        ))}
      </nav>
      <div className="le-icon-rail__bottom">
        <button
          type="button"
          className="le-icon-rail__toggle"
          onClick={onToggleExpanded}
          aria-expanded={expanded}
          aria-label={expanded ? 'Collapse section labels' : 'Expand section labels'}
          title={expanded ? 'Collapse' : 'Expand labels'}
        >
          <span className="le-icon-rail__toggle-icon" aria-hidden="true">
            {expanded ? '‹' : '›'}
          </span>
          {expanded ? <span className="le-icon-rail__label">Collapse</span> : null}
        </button>
        <NavLink
          to="/settings/llm"
          className={`le-icon-rail__btn${pathname.startsWith('/settings') ? ' le-icon-rail__btn--active' : ''}`}
          title="Settings"
          aria-label="Settings"
        >
          <SquareRailIcon id="settings" />
          {expanded ? <span className="le-icon-rail__label">Settings</span> : null}
        </NavLink>
      </div>
    </aside>
  )
}
