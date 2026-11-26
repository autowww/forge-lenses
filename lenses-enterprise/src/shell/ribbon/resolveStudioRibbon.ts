import type { NavMode } from '../../nav/workspaceLensCookie'
import { mergePlanningScopeIntoTo } from '../../lib/planningClusterScope'
import { getStudioRouteIdentity } from '../../nav/studioRouteIdentity'
import { matchStudioRoute, type StudioRouteId } from '../../nav/studioRouteRegistry'
import type { ResolvedRibbonCommand, ResolvedRibbonGroup, ResolvedRibbonModel } from './types'
import type { RibbonIconToken } from './ribbonIcons'
import { ribbonIconGlyph } from './ribbonIcons'

type CommandDef = {
  id: string
  label: string
  icon?: RibbonIconToken
  to: string
  priority: number
  preservePlanningScope?: boolean
  match?: (pathname: string, search: string) => boolean
}

function navCmd(def: CommandDef, pathname: string, search: string): ResolvedRibbonCommand {
  const href = def.preservePlanningScope ? mergePlanningScopeIntoTo(def.to, search) : def.to
  const selected = def.match ? def.match(pathname, search) : pathname + search === href
  return {
    id: def.id,
    label: def.label,
    icon: ribbonIconGlyph(def.icon),
    kind: 'route',
    href,
    selected,
    priority: def.priority,
    telemetryId: `studio_command_${def.id.replace(/\./g, '_')}`,
    testId: `ribbon-cmd-${def.id}`,
    preservePlanningScope: def.preservePlanningScope,
  }
}

function group(id: string, label: string, priority: number, commands: ResolvedRibbonCommand[]): ResolvedRibbonGroup {
  return { id, label, priority, commands }
}

const WORK_PLAN: CommandDef[] = [
  { id: 'work.openToday', label: 'Today', icon: 'calendar', to: '/plan?tab=today', priority: 100, preservePlanningScope: true,
    match: (p, s) => p === '/plan' && new URLSearchParams(s).get('tab') === 'today' },
  { id: 'work.openPlan', label: 'Summary', icon: 'plan', to: '/plan', priority: 95, preservePlanningScope: true,
    match: (p, s) => p === '/plan' && (!new URLSearchParams(s).get('tab') || new URLSearchParams(s).get('tab') === 'plan') },
  { id: 'work.openSpecFlow', label: 'Spec Flow', icon: 'blueprint', to: '/plan?tab=spec-board', priority: 92, preservePlanningScope: true,
    match: (p, s) => p === '/plan' && new URLSearchParams(s).get('tab') === 'spec-board' },
  { id: 'work.openReadiness', label: 'Readiness', icon: 'readiness', to: '/knowledge/methodology/readiness', priority: 86, preservePlanningScope: true,
    match: (p) => p === '/knowledge/methodology/readiness' },
  { id: 'work.openStory', label: 'Story', icon: 'story', to: '/plan?tab=story', priority: 90, preservePlanningScope: true,
    match: (p, s) => p === '/plan' && new URLSearchParams(s).get('tab') === 'story' },
  { id: 'work.openSources', label: 'Sources', icon: 'source', to: '/plan?tab=source', priority: 88, preservePlanningScope: true,
    match: (p, s) => p === '/plan' && new URLSearchParams(s).get('tab') === 'source' },
]

const WORK_EXECUTE: CommandDef[] = [
  { id: 'work.openBoards', label: 'Boards', icon: 'board', to: '/board', priority: 100, preservePlanningScope: true,
    match: (p) => p === '/board' || p.startsWith('/board/') },
  { id: 'work.openTimeline', label: 'Timeline', icon: 'timeline', to: '/timeline', priority: 95, preservePlanningScope: true,
    match: (p) => p === '/timeline' },
]

const WORK_ANALYZE: CommandDef[] = [
  { id: 'work.openMatrix', label: 'Matrix', icon: 'matrix', to: '/plan/matrix', priority: 100, preservePlanningScope: true,
    match: (p) => p === '/plan/matrix' },
  { id: 'work.openWbs', label: 'WBS', icon: 'tree', to: '/wbs', priority: 80, preservePlanningScope: true, match: (p) => p === '/wbs' },
  { id: 'work.openWbsView', label: 'WBS view', icon: 'open', to: '/wbs/view', priority: 75, preservePlanningScope: true, match: (p) => p === '/wbs/view' },
  { id: 'work.openRoadmapSection', label: 'Roadmap section', icon: 'roadmap', to: '/roadmap-section', priority: 70, preservePlanningScope: true,
    match: (p) => p === '/roadmap-section' },
]

function workGroups(pathname: string, search: string): ResolvedRibbonGroup[] {
  return [
    group('plan', 'Plan', 10, WORK_PLAN.map((d) => navCmd(d, pathname, search))),
    group('execute', 'Execute', 20, WORK_EXECUTE.map((d) => navCmd(d, pathname, search))),
    group('analyze', 'Analyze', 30, WORK_ANALYZE.map((d) => navCmd(d, pathname, search))),
  ]
}

function homeGroups(pathname: string, search: string): ResolvedRibbonGroup[] {
  return [
    group('navigate', 'Navigate', 10, [
      navCmd({ id: 'home.openOverview', label: 'Overview', icon: 'home', to: '/', priority: 100, match: (p) => p === '/' }, pathname, search),
      navCmd({ id: 'home.openProjects', label: 'Projects', icon: 'project', to: '/projects', priority: 90, match: (p) => p === '/projects' }, pathname, search),
      navCmd({ id: 'home.openSearch', label: 'Search', icon: 'search', to: '/search', priority: 85, match: (p) => p === '/search' }, pathname, search),
    ]),
  ]
}

function projectsGroups(pathname: string, search: string, projectName?: string): ResolvedRibbonGroup[] {
  const base = `/projects${projectName ? `/${encodeURIComponent(projectName)}` : ''}`
  const cmds: CommandDef[] = [
    { id: 'projects.openAll', label: 'All projects', icon: 'project', to: '/projects', priority: 100, match: (p) => p === '/projects' },
  ]
  if (projectName) {
    cmds.push(
      { id: 'projects.openDashboard', label: 'Dashboard', icon: 'open', to: base, priority: 95, match: (p) => p === base },
      { id: 'projects.openCharts', label: 'Charts', icon: 'chart', to: `${base}/charts`, priority: 90, match: (p) => p.endsWith('/charts') },
      { id: 'projects.openStrategy', label: 'Strategy', icon: 'strategy', to: `${base}/strategy`, priority: 85, match: (p) => p.endsWith('/strategy') },
      { id: 'projects.openDocsHealth', label: 'Docs Health', icon: 'document', to: `${base}/docs-health`, priority: 92, match: (p) => p.includes('/docs-health') && !p.includes('/session/') },
      { id: 'projects.openNotes', label: 'Notes', icon: 'note', to: `/workspace-md?contextProject=${encodeURIComponent(projectName)}`, priority: 82,
        match: (p, s) => p.startsWith('/workspace-md') && new URLSearchParams(s).get('contextProject') === projectName },
      { id: 'projects.openBranching', label: 'Branching', icon: 'roadmap', to: `${base}/branching`, priority: 70, match: (p) => p.endsWith('/branching') },
      { id: 'projects.openForgeRun', label: 'Forge Run', icon: 'pipeline', to: `${base}/forge-run`, priority: 65, match: (p) => p.endsWith('/forge-run') },
    )
  }
  return [group('portfolio', 'Portfolio', 10, cmds.map((d) => navCmd(d, pathname, search)))]
}

function publishGroups(pathname: string, search: string): ResolvedRibbonGroup[] {
  return [
    group('sites', 'Sites', 10, [
      navCmd({ id: 'publish.openSites', label: 'Sites', icon: 'globe', to: '/websites', priority: 100, match: (p) => p === '/websites' }, pathname, search),
      navCmd({ id: 'publish.openBlog', label: 'Stories', icon: 'document', to: '/blog', priority: 88, match: (p) => p === '/blog' || p.startsWith('/blog/') }, pathname, search),
      navCmd({ id: 'publish.openDocMgmt', label: 'Doc management', icon: 'document', to: '/doc-management', priority: 90, match: (p) => p.startsWith('/doc-management') }, pathname, search),
    ]),
    group('delivery', 'Delivery', 20, [
      navCmd({ id: 'publish.openDelivery', label: 'Delivery', icon: 'pipeline', to: '/deploy', priority: 85, match: (p) => p === '/deploy' }, pathname, search),
      navCmd({ id: 'publish.openEnvironments', label: 'Environments', icon: 'environment', to: '/environments', priority: 80, match: (p) => p === '/environments' }, pathname, search),
    ]),
  ]
}

function knowledgeGroups(pathname: string, search: string): ResolvedRibbonGroup[] {
  return [
    group('learn', 'Learn', 10, [
      navCmd({ id: 'knowledge.openTutorials', label: 'Tutorials', icon: 'book', to: '/tutorials', priority: 100, match: (p) => p === '/tutorials' }, pathname, search),
      navCmd({ id: 'knowledge.openReferenceDocs', label: 'Reference docs', icon: 'document', to: '/view/docs', priority: 85, match: (p) => p.startsWith('/view/docs') }, pathname, search),
    ]),
    group('evidence', 'Evidence', 20, [
      navCmd({ id: 'knowledge.openEvidence', label: 'Evidence', icon: 'evidence', to: '/knowledge/methodology/evidence', priority: 100,
        match: (p) => p === '/knowledge/methodology/evidence' }, pathname, search),
      navCmd({ id: 'knowledge.openDecisions', label: 'Decisions', icon: 'decision', to: '/knowledge/methodology/decisions', priority: 90,
        match: (p) => p === '/knowledge/methodology/decisions' }, pathname, search),
      navCmd({ id: 'knowledge.openReadiness', label: 'Readiness', icon: 'readiness', to: '/knowledge/methodology/readiness', priority: 88,
        match: (p) => p === '/knowledge/methodology/readiness' }, pathname, search),
    ]),
    group('build', 'Build', 30, [
      navCmd({ id: 'knowledge.openFoundry', label: 'Foundry', icon: 'lab', to: '/foundry', priority: 80, match: (p) => p.startsWith('/foundry') }, pathname, search),
      navCmd({ id: 'knowledge.openNotes', label: 'Notes', icon: 'note', to: '/workspace-md', priority: 75, match: (p) => p.startsWith('/workspace-md') }, pathname, search),
    ]),
  ]
}

function helpGroups(pathname: string, search: string): ResolvedRibbonGroup[] {
  return [
    group('setup', 'Setup', 10, [
      navCmd({ id: 'help.openAiSetup', label: 'AI Setup', icon: 'sparkle', to: '/settings/llm', priority: 100, match: (p) => p === '/settings/llm' }, pathname, search),
      navCmd({ id: 'help.openFleet', label: 'Fleet', icon: 'environment', to: '/settings/fleet', priority: 95, match: (p) => p === '/settings/fleet' }, pathname, search),
      navCmd({ id: 'help.openUxInsights', label: 'UX diagnostics', icon: 'search', to: '/settings/ux-insights', priority: 90, match: (p) => p === '/settings/ux-insights' }, pathname, search),
    ]),
  ]
}

function extractProjectName(pathname: string): string | undefined {
  const m = pathname.match(/^\/projects\/([^/]+)/)
  return m?.[1] ? decodeURIComponent(m[1]) : undefined
}

export function resolveStudioRibbon(
  pathname: string,
  search: string,
  _mode: NavMode,
  collapsed = false,
): ResolvedRibbonModel {
  void _mode
  const route = matchStudioRoute(pathname, search)
  const identity = getStudioRouteIdentity(route.definition.id as StudioRouteId)
  const mode = identity.ribbonMode
  const projectName = extractProjectName(pathname)

  let groups: ResolvedRibbonGroup[]
  switch (mode) {
    case 'today':
      groups = workGroups(pathname, search)
      break
    case 'work':
      groups = workGroups(pathname, search)
      break
    case 'projects':
      groups = projectsGroups(pathname, search, projectName)
      break
    case 'knowledge':
      groups = knowledgeGroups(pathname, search)
      break
    case 'deploy':
    case 'sites':
    case 'publish':
      groups = publishGroups(pathname, search)
      break
    case 'ai-setup':
    case 'fleet':
    case 'diagnostics':
    case 'search':
    case 'copilot':
      groups = helpGroups(pathname, search)
      break
    default:
      groups = homeGroups(pathname, search)
  }

  return { mode, groups, collapsed }
}

/** Collect visible command ids for duplicate detection. */
export function collectRibbonCommandIds(model: ResolvedRibbonModel): string[] {
  return model.groups.flatMap((g) => g.commands.map((c) => c.id))
}
