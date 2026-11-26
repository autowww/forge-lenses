import { Outlet, useLocation } from 'react-router-dom'
import { Suspense, lazy } from 'react'
import { SectionSidebar } from '../components/SectionSidebar'
import { StudioShellChrome } from '../components/shell/StudioShellChrome'
import { StudioRouteListener } from '../components/StudioRouteListener'
import { TraceabilityDrawer } from '../components/traceability/TraceabilityDrawer'
import { STUDIO_EXPORT_ROOT_ID } from '../lib/studioPageExport'
import { useNavigationMode } from '../nav/useNavigationMode'
import { resolveTopSection } from '../nav/resolveNavSection'
import { lensesAuxDrawersEnabled } from '../util/lensesStudioFlags'
import { AuxiliarySurfaceProvider } from './AuxiliarySurfaceContext'
import { AuxiliarySurfaceHost } from './AuxiliarySurfaceHost'
import { StudioAppBar } from './StudioAppBar'
import { StudioContextLine } from './StudioContextLine'
import { StudioIconRail } from './StudioIconRail'
import { StudioSectionTabs } from './StudioSectionTabs'
import { SquareScopeLine } from '../components/square/SquareScopeLine'
import { useSquareRailExpanded } from '../hooks/useSquareRailExpanded'
import '../styles/square-ui.css'

const LensesCopilotRail = lazy(() =>
  import('../components/LensesCopilotRail').then((m) => ({ default: m.LensesCopilotRail })),
)

const RIBBON_SIDEBAR_HIDDEN_SECTIONS = new Set(['home', 'today', 'work', 'deploy', 'sites'])

export type StudioShellV3Props = {
  electronShell?: boolean
}

/** Square progressive UI shell — icon rail + tile-first navigation. */
export function StudioShellV3({ electronShell = false }: StudioShellV3Props) {
  const location = useLocation()
  const { mode } = useNavigationMode()
  const section = resolveTopSection(location.pathname, location.search, mode)
  const hideSectionSidebar = RIBBON_SIDEBAR_HIDDEN_SECTIONS.has(section)
  const auxDrawers = lensesAuxDrawersEnabled()
  const hideSectionTabs = section === 'home'
  const [railExpanded, toggleRailExpanded] = useSquareRailExpanded()

  return (
    <AuxiliarySurfaceProvider>
      <div
        className={`le-shell-v3${railExpanded ? ' le-shell-v3--rail-expanded' : ''}`}
        data-testid="studio-shell-v3"
      >
        <StudioIconRail expanded={railExpanded} onToggleExpanded={toggleRailExpanded} />
        <StudioAppBar electronShell={electronShell} squareUi />
        <nav
          className={`le-shell-v3__section-tabs${hideSectionTabs ? ' le-shell-v3__section-tabs--hidden' : ''}`}
          aria-label="Section tabs"
        >
          <StudioSectionTabs />
        </nav>
        <div className="le-shell-v3__context">
          <SquareScopeLine />
          <StudioContextLine />
        </div>
        <div className="le-shell-v3__body le-shell">
          {hideSectionSidebar ? null : <SectionSidebar />}
          <div className="le-shell__workspace">
            <div className="le-shell__main-column" id={STUDIO_EXPORT_ROOT_ID}>
              <StudioShellChrome>
                <StudioRouteListener />
                <Outlet />
              </StudioShellChrome>
            </div>
            {auxDrawers ? (
              <AuxiliarySurfaceHost />
            ) : (
              <Suspense fallback={null}>
                <LensesCopilotRail />
              </Suspense>
            )}
          </div>
        </div>
        <TraceabilityDrawer />
      </div>
    </AuxiliarySurfaceProvider>
  )
}
