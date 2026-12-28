import { Suspense, lazy } from 'react'
import { useAuxiliarySurface } from './AuxiliarySurfaceContext'
import { lensesAuxDrawersEnabled } from '../util/lensesStudioFlags'

const LensesCopilotRail = lazy(() =>
  import('../components/LensesCopilotRail').then((m) => ({ default: m.LensesCopilotRail })),
)

/** Overlay drawer host for Copilot and other auxiliary surfaces (mutually exclusive). */
export function AuxiliarySurfaceHost() {
  const { surface, close } = useAuxiliarySurface()

  if (!lensesAuxDrawersEnabled() || surface.type === 'none') {
    return null
  }

  return (
    <div className="le-aux-surface-host" data-testid="auxiliary-surface-host">
      <button
        type="button"
        className="le-aux-surface-host__backdrop"
        aria-label="Close panel"
        onClick={close}
      />
      <aside
        className={`le-aux-surface-host__drawer le-aux-surface-host__drawer--${surface.type}`}
        role="complementary"
        aria-label={surface.type === 'copilot' ? 'Copilot' : surface.type}
      >
        <div className="le-aux-surface-host__header">
          <button type="button" className="le-aux-surface-host__close" onClick={close}>
            Close
          </button>
        </div>
        <div className="le-aux-surface-host__body">
          {surface.type === 'copilot' ? (
            <Suspense fallback={null}>
              <LensesCopilotRail />
            </Suspense>
          ) : null}
        </div>
      </aside>
    </div>
  )
}
