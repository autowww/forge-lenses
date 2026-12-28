import { Outlet, useLocation } from 'react-router-dom'
import { Suspense, lazy } from 'react'
import { TopNavigation } from '../components/TopNavigation'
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
import { StudioRibbon } from './StudioRibbon'
import '../styles/studio-shell-v2.css'

const LensesCopilotRail = lazy(() =>
  import('../components/LensesCopilotRail').then((m) => ({ default: m.LensesCopilotRail })),
)

const RIBBON_SIDEBAR_HIDDEN_SECTIONS = new Set(['home', 'work', 'publish'])

export type StudioShellV2Props = {
  electronShell?: boolean
}

/** Hybrid ribbon shell (app bar + section strip + command panel) behind ``lensesRibbonNavEnabled``. */
export function StudioShellV2({ electronShell = false }: StudioShellV2Props) {
  const location = useLocation()
  const { mode } = useNavigationMode()
  const section = resolveTopSection(location.pathname, location.search, mode)
  const hideSectionSidebar = RIBBON_SIDEBAR_HIDDEN_SECTIONS.has(section)
  const auxDrawers = lensesAuxDrawersEnabled()

  return (
    <AuxiliarySurfaceProvider>
      <div className="le-shell-v2" data-testid="studio-shell-v2">
        <StudioAppBar electronShell={electronShell} />
        <nav className="le-shell-v2__section-nav" aria-label="Studio sections">
          <TopNavigation />
        </nav>
        <StudioRibbon />
        <StudioContextLine />
        <div className="le-shell le-shell-v2__body">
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
