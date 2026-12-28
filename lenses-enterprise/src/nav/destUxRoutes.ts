/** Destination UX routes from lenses-studio.to-be.json. Redirects old essential URLs. */

const SCOPE_KEYS = ['wbs_p', 'repo', 'roadmap_p', 'linkRun'] as const

export function essentialRedirectTarget(pathname: string, search: string): string | null {
  const path = pathname.replace(/\/+$/, '') || '/'
  const raw = search.startsWith('?') ? search.slice(1) : search
  const q = new URLSearchParams(raw)

  if (path === '/') return '/requirements'
  if (path === '/projects') return '/repos'
  if (path === '/environments') return '/ship'
  if (path === '/deploy') return '/ship?panel=pipeline'
  if (path === '/flows') return '/ship?panel=flows'
  if (path === '/settings/agent-runtime') return '/agents'

  const project = path.match(/^\/projects\/([^/]+)$/)
  if (project) {
    let name = project[1]
    try {
      name = decodeURIComponent(name)
    } catch {
      /* keep the raw segment */
    }
    return `/repos/${encodeURIComponent(name)}`
  }

  if (path === '/plan') {
    const tab = q.get('tab')
    if (tab && tab !== 'spec-board') return null
    const next = new URLSearchParams()
    for (const key of SCOPE_KEYS) {
      const value = q.get(key)
      if (value) next.set(key, value)
    }
    const id = q.get('id')?.trim()
    const suffix = next.toString()
    const base = id ? `/requirements/${encodeURIComponent(id)}` : '/requirements'
    return suffix ? `${base}?${suffix}` : base
  }

  return null
}

export function nextElementReply(input: {
  column?: string
  overlays?: string[]
  workcellResult?: Record<string, unknown> | null
}): string {
  const result = input.workcellResult
  if (result) {
    for (const key of ['next_reply', 'suggested_reply', 'element_reply']) {
      const value = result[key]
      if (typeof value === 'string' && value.trim()) return value.trim()
    }
  }
  const overlays = input.overlays ?? []
  if (overlays.includes('blocked') || overlays.includes('wiki_stale')) return 'audit'
  const column = (input.column || '').toLowerCase()
  if (column === 'charged') return 'approved'
  if (column === 'apply') return 'test'
  if (column === 'verify') return 'deploy'
  return ''
}

const LINK_KEY = 'lenses.linkedRuns.v1'

export function readLinkedRuns(): Record<string, string> {
  try {
    const raw = sessionStorage.getItem(LINK_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : {}
    if (!parsed || typeof parsed !== 'object') return {}
    const out: Record<string, string> = {}
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'string' && value) out[key] = value
    }
    return out
  } catch {
    return {}
  }
}

export function linkRunToRequirement(runId: string, requirementId: string): void {
  const run = runId.trim()
  const requirement = requirementId.trim()
  if (!run || !requirement) return
  const all = readLinkedRuns()
  all[run] = requirement
  sessionStorage.setItem(LINK_KEY, JSON.stringify(all))
}

export function requirementIdFromRecord(record: Record<string, unknown> | null | undefined): string {
  if (!record) return ''
  for (const key of ['epic_id', 'requirement_id', 'requirement', 'change_slug']) {
    const value = record[key]
    if (typeof value === 'string' && value.trim()) return value.trim()
  }
  return ''
}
