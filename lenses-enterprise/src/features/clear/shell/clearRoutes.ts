import { essentialRedirectTarget } from '../../../nav/destUxRoutes'

export const SHIP_PANELS = ['environments', 'pipeline', 'flows'] as const
export const RECORD_SECTIONS = ['overview', 'plan', 'agent', 'evidence', 'release'] as const

type ShipPanel = (typeof SHIP_PANELS)[number]

function normalizePath(pathname: string): string {
  return pathname.replace(/\/+$/, '') || '/'
}

function readSearch(search: string): URLSearchParams {
  const raw = search.startsWith('?') ? search.slice(1) : search
  return new URLSearchParams(raw)
}

function isShipPanel(value: string | null): value is ShipPanel {
  return value !== null && (SHIP_PANELS as readonly string[]).includes(value)
}

function isRecordSection(value: string): boolean {
  return (RECORD_SECTIONS as readonly string[]).includes(value)
}

function withHash(target: string, hash?: string): string {
  if (!hash) return target
  return `${target}${hash}`
}

function assemble(path: string, params: URLSearchParams, hash?: string): string {
  const query = params.toString()
  const target = query.length > 0 ? `${path}?${query}` : path
  return withHash(target, hash)
}

export function clearRedirectTarget(pathname: string, search: string, hash?: string): string | null {
  const path = normalizePath(pathname)
  const params = readSearch(search)

  if (path === '/') return assemble('/requirements', params, hash)

  if (path === '/ship') {
    const requested = params.get('panel')
    const panel = isShipPanel(requested) ? requested : 'environments'
    params.delete('panel')
    return assemble(`/ship/${panel}`, params, hash)
  }

  const shipPanel = path.match(/^\/ship\/([^/]+)$/)
  if (shipPanel && !isShipPanel(shipPanel[1])) {
    return assemble('/ship/environments', params, hash)
  }

  if (path === '/environments') return assemble('/ship/environments', params, hash)
  if (path === '/deploy') return assemble('/ship/pipeline', params, hash)
  if (path === '/flows') return assemble('/ship/flows', params, hash)

  if (path === '/settings' || path === '/settings/llm') {
    return assemble('/settings/models', params, hash)
  }
  if (path === '/settings/agent-runtime') return assemble('/agents', params, hash)
  if (path === '/projects') return assemble('/repos', params, hash)

  const project = path.match(/^\/projects\/([^/]+)$/)
  if (project) {
    const delegated = essentialRedirectTarget(path, '')
    if (delegated) return assemble(delegated, params, hash)
  }

  if (path === '/today') return assemble('/requirements', params, hash)

  if (path === '/plan') {
    const tab = params.get('tab')
    if (tab === 'today') {
      params.delete('tab')
      return assemble('/requirements', params, hash)
    }
    if (tab === null || tab === 'spec-board') {
      const delegated = essentialRedirectTarget(path, search)
      if (!delegated) return null
      return withHash(delegated, hash)
    }
    return null
  }

  const record = path.match(/^\/requirements\/([^/]+)\/([^/]+)$/)
  if (record && !isRecordSection(record[2])) {
    return assemble(`/requirements/${record[1]}`, params, hash)
  }

  if (path === '/wizards' || path.startsWith('/wizards/')) {
    return assemble('/settings/setup', params, hash)
  }

  return null
}
