import { Link, useLocation } from 'react-router-dom'
import { PageHeader, StatePanel } from '../components/page'
import { optionalSurfaceDef, surfaceIdForLocation } from '../features/surfaceCatalog'

export function FeatureDisabledPage() {
  const { pathname, search } = useLocation()
  const id = surfaceIdForLocation(pathname, search)
  const def = id ? optionalSurfaceDef(id) : undefined
  const title = def?.label ?? 'This area'
  const desc =
    def?.description ??
    'This Studio surface is off by default. Turn it on under Settings → Features when you need it.'

  return (
    <>
      <PageHeader title={title} purpose={desc} />
      <StatePanel
        variant="not_configured"
        title="Feature is turned off"
        description={desc}
        actions={
          <Link className="le-btn le-btn--primary" to="/settings/features">
            Open Settings → Features
          </Link>
        }
      />
    </>
  )
}