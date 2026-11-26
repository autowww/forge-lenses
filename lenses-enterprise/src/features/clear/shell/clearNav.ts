export type ClearDestination = {
  id: 'requirements' | 'agents' | 'repos' | 'ship' | 'settings'
  label: string
  to: string
  match: string
}

export const PRIMARY_DESTINATIONS: readonly ClearDestination[] = [
  { id: 'requirements', label: 'Requirements', to: '/requirements', match: '/requirements' },
  { id: 'agents', label: 'Agents', to: '/agents', match: '/agents' },
  { id: 'repos', label: 'Repos', to: '/repos', match: '/repos' },
  { id: 'ship', label: 'Ship', to: '/ship/environments', match: '/ship' },
]

export const SETTINGS_DESTINATION: ClearDestination = {
  id: 'settings',
  label: 'Settings',
  to: '/settings/models',
  match: '/settings',
}

const DESTINATIONS: readonly ClearDestination[] = [...PRIMARY_DESTINATIONS, SETTINGS_DESTINATION]

function normalizedPath(pathname: string): string {
  const stripped = pathname.replace(/\/+$/, '')
  return stripped.length > 0 ? stripped : '/'
}

export function currentDestination(pathname: string): ClearDestination | null {
  const path = normalizedPath(pathname)
  for (const destination of DESTINATIONS) {
    if (path === destination.match || path.startsWith(`${destination.match}/`)) return destination
  }
  return null
}
