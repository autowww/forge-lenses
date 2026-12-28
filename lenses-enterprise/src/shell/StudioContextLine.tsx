import { useLocation } from 'react-router-dom'
import { BreadcrumbBar } from '../components/BreadcrumbBar'
import { useNavigationMode } from '../nav/useNavigationMode'
import { getNavMeta } from '../nav/routeMeta'
import { lensesRibbonNavEnabled } from '../util/lensesStudioFlags'

export function StudioContextLine() {
  const { pathname, search } = useLocation()
  const { mode } = useNavigationMode()
  if (!lensesRibbonNavEnabled()) return null

  const meta = getNavMeta(pathname, search, mode)
  const crumbs = meta.breadcrumbs.filter(Boolean)

  return (
    <div className="le-context-line" data-testid="studio-context-line">
      <BreadcrumbBar />
      {crumbs.length > 0 ? (
        <span className="le-context-line__scope" aria-live="polite">
          {crumbs[crumbs.length - 1]}
        </span>
      ) : null}
    </div>
  )
}
