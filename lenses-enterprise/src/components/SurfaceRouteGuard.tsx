import { Outlet, useLocation } from 'react-router-dom'
import { FeatureDisabledPage } from '../pages/FeatureDisabledPage'
import { useSurfaceFlags } from '../features/useSurfaceFlags'

export function SurfaceRouteGuard() {
  const { pathname, search } = useLocation()
  const { locationAllowed } = useSurfaceFlags()
  if (!locationAllowed(pathname, search)) return <FeatureDisabledPage />
  return <Outlet />
}