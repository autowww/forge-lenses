import { NavLink, useLocation } from 'react-router-dom'
import { useNavigationMode } from '../nav/useNavigationMode'
import { getSideNavEntries, withPlanningScopeOnSideNavEntries } from '../nav/navigationConfig'
import { resolveTopSection } from '../nav/resolveNavSection'

export function StudioSectionTabs() {
  const { pathname, search } = useLocation()
  const { mode } = useNavigationMode()
  const section = resolveTopSection(pathname, search, mode)
  if (section === 'home') return null

  const entries = withPlanningScopeOnSideNavEntries(
    getSideNavEntries(section, mode),
    search,
  ).filter((e) => e.to && !e.disabled)

  if (!entries.length) return null

  return (
    <>
      {entries.slice(0, 8).map((entry) => (
        <NavLink
          key={entry.to}
          to={entry.to!}
          className={({ isActive }) =>
            `le-section-tab${isActive ? ' le-section-tab--active' : ''}`
          }
        >
          {entry.label}
        </NavLink>
      ))}
    </>
  )
}
