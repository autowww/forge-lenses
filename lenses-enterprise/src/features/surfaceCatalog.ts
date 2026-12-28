/**
 * Studio surface catalog — essential spine vs optional toggles (Settings → Features).
 * Essential surfaces are always on; optional default off (`lenses.surfaceFlags.v1`).
 */

export type SurfaceGroup = 'Plan' | 'Project' | 'Knowledge' | 'Publish' | 'Home' | 'Settings' | 'Labs'

export type OptionalSurfaceDef = {
  id: string
  label: string
  group: SurfaceGroup
  description: string
  /** Path prefixes (no basename) that require this surface when not essential. */
  routePrefixes: string[]
  /** Query hints: if set, pathname must match and search must include tab=value */
  planTab?: 'today' | 'plan' | 'story' | 'source'
}

/** Optional surfaces — listed in Settings; default off in storage. */
export const OPTIONAL_SURFACES: OptionalSurfaceDef[] = [
  {
    id: 'plan_today',
    label: 'Today / Charge',
    group: 'Plan',
    description: 'Dedicated Today page and Charge-focused plan tab.',
    routePrefixes: ['/today'],
    planTab: 'today',
  },
  {
    id: 'plan_extras',
    label: 'Plan extras',
    group: 'Plan',
    description: 'Backlog plan tab, story/source, timeline, boards, WBS, plan matrix, roadmaps.',
    routePrefixes: [
      '/timeline',
      '/board',
      '/wbs',
      '/plan/matrix',
      '/roadmap-section',
      '/roadmaps',
    ],
    planTab: 'plan',
  },
  {
    id: 'plan_story_source',
    label: 'Plan story & source',
    group: 'Plan',
    description: 'Story hub and source trace tabs on Plan.',
    routePrefixes: [],
  },
  {
    id: 'project_analytics',
    label: 'Project charts & strategy',
    group: 'Project',
    description: 'Per-project charts and strategy pages.',
    routePrefixes: ['/projects/'],
  },
  {
    id: 'project_docs_health',
    label: 'Docs Health',
    group: 'Project',
    description: 'Docs Health sessions and remediation on projects.',
    routePrefixes: ['/docs-health'],
  },
  {
    id: 'home_dashboard',
    label: 'Extended home dashboard',
    group: 'Home',
    description: 'Portfolio charts, docs-health bands, and decision dashboard on Home.',
    routePrefixes: ['/overview/charts'],
  },
  {
    id: 'search',
    label: 'Unified search',
    group: 'Knowledge',
    description: 'Workspace search across repos and docs.',
    routePrefixes: ['/search'],
  },
  {
    id: 'chat',
    label: 'LLM chat',
    group: 'Knowledge',
    description: 'Ad-hoc chat against workspace context.',
    routePrefixes: ['/chat'],
  },
  {
    id: 'tutorials',
    label: 'Tutorials',
    group: 'Knowledge',
    description: 'Tutorial hub and embedded handbook browse.',
    routePrefixes: ['/tutorials', '/view/docs', '/view/local-site', '/wiki'],
  },
  {
    id: 'workspace_md',
    label: 'Workspace notes',
    group: 'Knowledge',
    description: 'Linked Markdown notes across repos.',
    routePrefixes: ['/workspace-md'],
  },
  {
    id: 'methodology_bridge',
    label: 'Methodology registries',
    group: 'Knowledge',
    description: 'Evidence, decisions, readiness, and graph records.',
    routePrefixes: ['/knowledge/methodology'],
  },
  {
    id: 'agentic_bridge',
    label: 'Agentic Bridge',
    group: 'Knowledge',
    description: 'Bridge registry and orchestration knowledge surface.',
    routePrefixes: ['/knowledge/agentic-bridge'],
  },
  {
    id: 'foundry',
    label: 'Foundry',
    group: 'Labs',
    description: 'Dark Factory foundry runs and plans.',
    routePrefixes: ['/foundry'],
  },
  {
    id: 'blueprints_wizard',
    label: 'Blueprints Wizard',
    group: 'Labs',
    description: 'Blueprint adoption wizard sessions.',
    routePrefixes: ['/blueprints/wizard'],
  },
  {
    id: 'doc_management',
    label: 'Doc Management',
    group: 'Publish',
    description: 'Hydration / doc-management campaign sessions.',
    routePrefixes: ['/doc-management'],
  },
  {
    id: 'websites',
    label: 'Websites & blog',
    group: 'Publish',
    description: 'Site portfolio, browse previews, and product blog.',
    routePrefixes: ['/websites', '/blog'],
  },
  {
    id: 'virtual_camera',
    label: 'Virtual Camera Studio',
    group: 'Labs',
    description: 'Virtual camera lab surface.',
    routePrefixes: ['/labs/virtual-camera'],
  },
  {
    id: 'autonomy_maturity',
    label: 'Autonomy maturity',
    group: 'Labs',
    description: 'Autonomy ladder scoring panels.',
    routePrefixes: ['/autonomy-maturity'],
  },
  {
    id: 'ux_insights',
    label: 'UX insights',
    group: 'Settings',
    description: 'UX audit insights settings and history.',
    routePrefixes: ['/settings/ux-insights'],
  },
  {
    id: 'toolset',
    label: 'Toolset',
    group: 'Labs',
    description: 'Workspace automation toolset runner.',
    routePrefixes: ['/toolset'],
  },
  {
    id: 'feature_showcase',
    label: 'Feature showcase',
    group: 'Labs',
    description: 'Internal UI showcase demo.',
    routePrefixes: ['/feature-showcase'],
  },
  {
    id: 'governance',
    label: 'Governance connectors & audit',
    group: 'Settings',
    description: 'Connector health and audit log.',
    routePrefixes: ['/governance'],
  },
  {
    id: 'knowledge_rail',
    label: 'Knowledge rail section',
    group: 'Knowledge',
    description: 'Knowledge icon in the Studio rail.',
    routePrefixes: [],
  },
  {
    id: 'sites_rail',
    label: 'Sites rail section',
    group: 'Publish',
    description: 'Sites icon in the Studio rail.',
    routePrefixes: [],
  },
]

const OPTIONAL_BY_ID = new Map(OPTIONAL_SURFACES.map((s) => [s.id, s]))

export function optionalSurfaceDef(id: string): OptionalSurfaceDef | undefined {
  return OPTIONAL_BY_ID.get(id)
}

export function defaultOptionalEnabled(_id: string): boolean {
  return false
}

/** Paths that are always allowed (agentic spine). */
const ESSENTIAL_PREFIXES = [
  '/requirements',
  '/agents',
  '/repos',
  '/ship',
  '/wizards',
  '/settings/llm',
  '/settings/fleet',
  '/settings/features',
  '/settings/agent-runtime',
  '/projects',
  '/environments',
  '/deploy',
  '/flows',
  '/rollouts',
] as const

export function isEssentialPath(pathname: string, search: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (path === '/' || path === '/settings') return true
  for (const p of ESSENTIAL_PREFIXES) {
    if (path === p || path.startsWith(`${p}/`)) return true
  }
  if (path === '/plan') {
    const tab = new URLSearchParams(search).get('tab')
    if (!tab || tab === 'spec-board') return true
  }
  if (path.startsWith('/projects/') && path.endsWith('/branching')) return true
  if (path.startsWith('/projects/') && path.endsWith('/forge-run')) return true
  if (path.match(/^\/projects\/[^/]+$/)) return true
  if (path === '/projects') return true
  return false
}

function projectAnalyticsPath(path: string): boolean {
  return /\/charts$/.test(path) || /\/strategy$/.test(path)
}

function projectDocsHealthPath(path: string): boolean {
  return path.includes('/docs-health')
}

/**
 * Resolve which optional surface gates a URL, or null if essential / ungated.
 */
export function surfaceIdForLocation(pathname: string, search: string): string | null {
  if (isEssentialPath(pathname, search)) return null
  const path = pathname.replace(/\/+$/, '') || '/'

  if (path === '/plan') {
    const tab = new URLSearchParams(search).get('tab') ?? 'plan'
    if (tab === 'spec-board') return null
    if (tab === 'today') return 'plan_today'
    if (tab === 'story' || tab === 'source') return 'plan_story_source'
    return 'plan_extras'
  }

  if (path.startsWith('/projects/')) {
    if (projectDocsHealthPath(path)) return 'project_docs_health'
    if (projectAnalyticsPath(path)) return 'project_analytics'
    return null
  }

  for (const def of OPTIONAL_SURFACES) {
    if (def.id === 'project_analytics') continue
    for (const prefix of def.routePrefixes) {
      if (path === prefix || path.startsWith(`${prefix}/`)) return def.id
    }
  }

  return null
}

export const SURFACE_STORAGE_KEY = 'lenses.surfaceFlags.v1'