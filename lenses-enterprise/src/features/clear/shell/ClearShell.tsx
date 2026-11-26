import { STUDIO_EXPORT_ROOT_ID } from '../../../lib/studioPageExport'
import { StudioRouteListener } from '../../../components/StudioRouteListener'
import { SurfaceRouteGuard } from '../../../components/SurfaceRouteGuard'
import { PrimaryNav } from './PrimaryNav'
import { TopBar } from './TopBar'
import '../styles/clear-ui.css'

export function ClearShell() {
  return (
    <div className="lc-root" data-lc-theme="light" data-testid="clear-shell">
      <PrimaryNav />
      <div className="lc-main-wrap">
        <TopBar />
        <main id="lc-main" className="lc-main" tabIndex={-1}>
          <div id={STUDIO_EXPORT_ROOT_ID}>
            <StudioRouteListener />
            <SurfaceRouteGuard />
          </div>
        </main>
      </div>
    </div>
  )
}
