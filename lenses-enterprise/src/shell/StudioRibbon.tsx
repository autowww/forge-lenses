import { useLocation } from 'react-router-dom'
import { StudioCommandRibbon } from './ribbon/StudioCommandRibbon'

/** Thin wrapper — resolves route and renders the v2 command ribbon panel. */
export function StudioRibbon() {
  const { pathname, search } = useLocation()
  return <StudioCommandRibbon pathname={pathname} search={search} />
}
