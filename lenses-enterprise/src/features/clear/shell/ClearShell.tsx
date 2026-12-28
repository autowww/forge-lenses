import type { MouseEvent } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { STUDIO_EXPORT_ROOT_ID } from '../../../lib/studioPageExport'
import { StudioRouteListener } from '../../../components/StudioRouteListener'
import { SurfaceRouteGuard } from '../../../components/SurfaceRouteGuard'
import { clearRedirectTarget } from './clearRoutes'
import { MobileNav } from './MobileNav'
import { PrimaryNav } from './PrimaryNav'
import { TopBar } from './TopBar'
import { FocusModeContext } from './focusModeContext'
import { useClearTheme } from './useClearTheme'
import { useFocusModeState } from './useFocusModeState'
import { useHideLegacySetupBar } from './useHideLegacySetupBar'
import '../styles/clear-ui.css'

function focusMain(event: MouseEvent<HTMLAnchorElement>) {
  event.preventDefault()
  document.getElementById('lc-main')?.focus()
}

export function ClearShell() {
  const { theme, toggleTheme } = useClearTheme()
  useHideLegacySetupBar()
  const { pathname, search, hash } = useLocation()
  const target = clearRedirectTarget(pathname, search, hash)
  const focusMode = useFocusModeState(pathname)
  const focusProps = focusMode.focused ? { 'data-lc-focus': 'true' } : {}
  return (
    <FocusModeContext.Provider value={focusMode}>
      <div className="lc-root" data-lc-theme={theme} data-testid="clear-shell" {...focusProps}>
        <a className="lc-skip-link" href="#lc-main" onClick={focusMain}>
          Skip to content
        </a>
        <PrimaryNav />
        <div className="lc-main-wrap">
          <TopBar theme={theme} onToggleTheme={toggleTheme} />
          <main id="lc-main" className="lc-main" tabIndex={-1}>
            <div id={STUDIO_EXPORT_ROOT_ID}>
              <StudioRouteListener />
              {target !== null ? <Navigate to={target} replace /> : <SurfaceRouteGuard />}
            </div>
          </main>
        </div>
        <MobileNav />
      </div>
    </FocusModeContext.Provider>
  )
}
