/**
 * Forge Lenses Studio — reference ribbon configuration.
 *
 * This file is intentionally framework-agnostic. Adapt route/link/icon types to the
 * actual repository instead of copying it blindly. The important contracts are:
 *   - route-changing section items are navigation links;
 *   - a command has one stable identity across ribbon, overflow, palette and telemetry;
 *   - planning scope is preserved centrally;
 *   - contextual modes replace the section command panel only when the route requires it;
 *   - local filters, row actions and selection-only actions do not become permanent ribbon noise.
 */

export type StudioSectionId =
  | 'home'
  | 'work'
  | 'projects'
  | 'knowledge'
  | 'publish'

export type GlobalRibbonTabId = 'view' | 'help'

export type ContextualRibbonModeId =
  | 'search'
  | 'copilot'
  | 'ai-setup'
  | 'fleet'
  | 'diagnostics'

export type RibbonModeId = StudioSectionId | GlobalRibbonTabId | ContextualRibbonModeId

export type StudioRouteId =
  | 'home.overview'
  | 'work.today'
  | 'work.plan'
  | 'work.story'
  | 'work.sources'
  | 'work.readiness'
  | 'work.boards'
  | 'work.timeline'
  | 'work.matrix'
  | 'work.wbs'
  | 'work.wbs-view'
  | 'work.roadmap-section'
  | 'work.roadmaps-summary'
  | 'projects.index'
  | 'projects.dashboard'
  | 'projects.charts'
  | 'projects.strategy'
  | 'projects.notes'
  | 'knowledge.tutorials'
  | 'knowledge.reference-docs'
  | 'knowledge.workspace-notes'
  | 'knowledge.evidence'
  | 'knowledge.decisions'
  | 'knowledge.agentic-bridge'
  | 'knowledge.readiness'
  | 'knowledge.foundry'
  | 'knowledge.autonomy-maturity'
  | 'knowledge.blueprints'
  | 'publish.sites'
  | 'publish.browse'
  | 'publish.blog'
  | 'publish.delivery'
  | 'publish.environments'
  | 'publish.doc-management'
  | 'global.search'
  | 'global.copilot'
  | 'setup.ai'
  | 'setup.fleet'
  | 'diagnostics.ux'
  | 'diagnostics.agent-runtime'
  | 'governance.connectors'
  | 'governance.audit'
  | 'reports.portfolio'

export type StudioIconToken =
  | 'home'
  | 'calendar'
  | 'clipboard'
  | 'board'
  | 'timeline'
  | 'grid'
  | 'tree'
  | 'roadmap'
  | 'folder'
  | 'project'
  | 'chart'
  | 'strategy'
  | 'note'
  | 'book'
  | 'evidence'
  | 'decision'
  | 'agent'
  | 'readiness'
  | 'blueprint'
  | 'lab'
  | 'globe'
  | 'preview'
  | 'copy'
  | 'pipeline'
  | 'environment'
  | 'document'
  | 'refresh'
  | 'search'
  | 'filter'
  | 'compare'
  | 'open'
  | 'download'
  | 'upload'
  | 'plus'
  | 'sparkle'
  | 'copilot'
  | 'panel-left'
  | 'panel-right'
  | 'density'
  | 'table'
  | 'cards'
  | 'fit'
  | 'fullscreen'
  | 'reset'
  | 'accessibility'
  | 'keyboard'
  | 'health'
  | 'diagnostics'
  | 'info'
  | 'source'
  | 'model'
  | 'route'
  | 'save'
  | 'test'
  | 'server'
  | 'scan'
  | 'warning'
  | 'trash'
  | 'more'

export type StudioCommandId =
  | 'workspace.rescan'
  | 'workspace.refreshData'
  | 'workspace.openHealth'
  | 'home.openToday'
  | 'home.openAttention'
  | 'home.openProjects'
  | 'home.openSearch'
  | 'home.openPortfolioHealth'
  | 'home.openActivity'
  | 'home.exportSnapshot'
  | 'work.selectProject'
  | 'work.selectBacklog'
  | 'work.refreshScope'
  | 'work.openToday'
  | 'work.openPlan'
  | 'work.openStory'
  | 'work.openSources'
  | 'work.openReadiness'
  | 'work.openBoards'
  | 'work.openTimeline'
  | 'work.openMatrix'
  | 'work.openWbs'
  | 'work.openRoadmaps'
  | 'work.compareScenarios'
  | 'work.newBoard'
  | 'work.openSelectedSource'
  | 'projects.openAll'
  | 'projects.openFavorites'
  | 'projects.refresh'
  | 'projects.setActive'
  | 'projects.clearActive'
  | 'projects.openDashboard'
  | 'projects.openCharts'
  | 'projects.openStrategy'
  | 'projects.openNotes'
  | 'projects.compare'
  | 'projects.openEvidence'
  | 'projects.openRepository'
  | 'projects.copyPath'
  | 'knowledge.openTutorials'
  | 'knowledge.openReferenceDocs'
  | 'knowledge.continueLearning'
  | 'knowledge.openWorkspaceNotes'
  | 'knowledge.openEvidence'
  | 'knowledge.scanEvidence'
  | 'knowledge.openDecisions'
  | 'knowledge.openAgents'
  | 'knowledge.openReadiness'
  | 'knowledge.openBlueprints'
  | 'knowledge.openFoundry'
  | 'publish.openSites'
  | 'publish.browseSite'
  | 'publish.refreshOutputs'
  | 'publish.openPreview'
  | 'publish.copyUrl'
  | 'publish.openOutputFolder'
  | 'publish.openPosts'
  | 'publish.draftReleaseNote'
  | 'publish.openPipeline'
  | 'publish.openEnvironments'
  | 'publish.openDocManagement'
  | 'publish.newHydrationSession'
  | 'assist.askWorkspace'
  | 'assist.askPlan'
  | 'assist.askProject'
  | 'assist.askEvidence'
  | 'assist.draftFromSelection'
  | 'assist.openCopilot'
  | 'view.toggleNavigationPane'
  | 'view.toggleDetailsPane'
  | 'view.toggleCopilot'
  | 'view.setComfortableDensity'
  | 'view.setCompactDensity'
  | 'view.setTable'
  | 'view.setCards'
  | 'view.groupByStatus'
  | 'view.fitWidth'
  | 'view.toggleFullScreen'
  | 'view.resetLayout'
  | 'view.toggleReducedMotion'
  | 'help.openTutorials'
  | 'help.openKeyboardShortcuts'
  | 'help.openReferenceDocs'
  | 'help.openWorkspaceHealth'
  | 'help.openConnectorStatus'
  | 'help.openDocsHealth'
  | 'help.openUxDiagnostics'
  | 'help.openAgentRuntime'
  | 'help.copySupportBundle'
  | 'help.openVersion'
  | 'help.openReleaseNotes'
  | 'help.openLicenses'
  | 'search.setScope'
  | 'search.setType'
  | 'search.setFreshness'
  | 'search.setSort'
  | 'search.toggleSnippets'
  | 'search.openPreview'
  | 'search.copyPath'
  | 'search.openContainingFolder'
  | 'search.askAboutResults'
  | 'copilot.newThread'
  | 'copilot.searchThreads'
  | 'copilot.exportThread'
  | 'copilot.addCurrentPage'
  | 'copilot.addSelection'
  | 'copilot.clearContext'
  | 'copilot.selectProviderModel'
  | 'copilot.openGroundingStatus'
  | 'copilot.openCitations'
  | 'copilot.copyResponse'
  | 'copilot.saveSnapshot'
  | 'ai.addSource'
  | 'ai.toggleSource'
  | 'ai.reorderSources'
  | 'ai.discoverModels'
  | 'ai.testConnection'
  | 'ai.tryChat'
  | 'ai.openDefaults'
  | 'ai.openTaskRoutes'
  | 'ai.openAdvancedOverrides'
  | 'ai.saveChanges'
  | 'ai.resetChanges'
  | 'ai.reviewChanges'
  | 'fleet.scanLan'
  | 'fleet.addServer'
  | 'fleet.refreshHealth'
  | 'fleet.probeSelected'
  | 'fleet.loadSnapshot'
  | 'fleet.toggleSelected'
  | 'fleet.setPriority'
  | 'fleet.editResourceLimits'
  | 'fleet.saveChanges'
  | 'fleet.reload'
  | 'diagnostics.refresh'
  | 'diagnostics.captureSupportBundle'
  | 'diagnostics.copyJson'
  | 'diagnostics.downloadJson'
  | 'diagnostics.showOverview'
  | 'diagnostics.showNavigation'
  | 'diagnostics.showState'
  | 'diagnostics.showErrors'
  | 'diagnostics.clearBuffer'

export type FeatureFlagId =
  | 'autonomyMaturity'
  | 'blueprintsWizard'
  | 'deployOrchestration'
  | 'docManagement'
  | 'environments'
  | 'ribbonNav'
  | 'auxDrawers'

export type PermissionId =
  | 'workspace.refresh'
  | 'workspace.export'
  | 'board.create'
  | 'project.scope.change'
  | 'site.publish'
  | 'docSession.create'
  | 'ai.configure'
  | 'fleet.configure'
  | 'diagnostics.clear'

export type EntitySelectionKind =
  | 'project'
  | 'site'
  | 'board'
  | 'milestone'
  | 'evidence'
  | 'search-result'
  | 'doc-session'
  | 'copilot-response'

export type CommandKind = 'route' | 'action' | 'toggle' | 'menu' | 'select'

export type RouteTarget = {
  path: string
  preservePlanningScope?: boolean
  external?: boolean
}

export type CommandAvailability = {
  flagsAll?: FeatureFlagId[]
  permissionsAll?: PermissionId[]
  requiresActiveProject?: boolean
  requiresSelectedSite?: boolean
  requiresSelection?: EntitySelectionKind | EntitySelectionKind[]
  routeIds?: StudioRouteId[]
}

export type RibbonCommandDefinition = {
  id: StudioCommandId
  label: string
  shortLabel?: string
  icon: StudioIconToken
  kind: CommandKind
  target?: RouteTarget
  shortcut?: string
  priority: number
  compact: 'keep' | 'short-label' | 'group-menu' | 'ribbon-overflow'
  availability?: CommandAvailability
  dangerous?: boolean
  confirm?: {
    title: string
    body: string
    confirmLabel: string
  }
  telemetryId: string
  testId: string
}

export type RibbonGroupDefinition = {
  id: string
  label: string
  priority: number
  compact: 'keep' | 'menu' | 'overflow'
  commands: RibbonCommandDefinition[]
}

export type RibbonDefinition = {
  id: RibbonModeId
  label: string
  kind: 'section' | 'global' | 'contextual'
  groups: RibbonGroupDefinition[]
}

export type SectionDefinition = {
  id: StudioSectionId
  label: string
  target: RouteTarget
  priority: number
}

export type RouteMatch = {
  path: string
  exact?: boolean
  query?: Record<string, string>
}

export type RouteMeta = {
  id: StudioRouteId
  matches: RouteMatch[]
  section: StudioSectionId | null
  ribbonMode: RibbonModeId
  h1: string
  preservePlanningScope?: boolean
  navigationPane?: 'project-list' | 'knowledge-tree' | 'tutorial-categories' | 'work-outline'
  suppressGlobalCopilot?: boolean
}

const route = (
  id: StudioCommandId,
  label: string,
  icon: StudioIconToken,
  path: string,
  priority: number,
  options: Partial<Omit<RibbonCommandDefinition, 'id' | 'label' | 'icon' | 'kind' | 'target' | 'priority' | 'telemetryId' | 'testId'>> &
    Partial<RouteTarget> = {},
): RibbonCommandDefinition => ({
  id,
  label,
  icon,
  kind: 'route',
  target: {
    path,
    preservePlanningScope: options.preservePlanningScope,
    external: options.external,
  },
  shortLabel: options.shortLabel,
  shortcut: options.shortcut,
  priority,
  compact: options.compact ?? 'group-menu',
  availability: options.availability,
  dangerous: options.dangerous,
  confirm: options.confirm,
  telemetryId: `studio.command.${id}`,
  testId: `ribbon-command-${id.replaceAll('.', '-')}`,
})

const action = (
  id: StudioCommandId,
  label: string,
  icon: StudioIconToken,
  priority: number,
  options: Partial<Omit<RibbonCommandDefinition, 'id' | 'label' | 'icon' | 'priority' | 'telemetryId' | 'testId'>> = {},
): RibbonCommandDefinition => ({
  id,
  label,
  icon,
  kind: options.kind ?? 'action',
  shortLabel: options.shortLabel,
  shortcut: options.shortcut,
  priority,
  compact: options.compact ?? 'group-menu',
  availability: options.availability,
  dangerous: options.dangerous,
  confirm: options.confirm,
  telemetryId: `studio.command.${id}`,
  testId: `ribbon-command-${id.replaceAll('.', '-')}`,
})

const group = (
  id: string,
  label: string,
  priority: number,
  commands: RibbonCommandDefinition[],
  compact: RibbonGroupDefinition['compact'] = 'menu',
): RibbonGroupDefinition => ({ id, label, priority, compact, commands })

export const studioSections: SectionDefinition[] = [
  { id: 'home', label: 'Home', target: { path: '/' }, priority: 100 },
  { id: 'work', label: 'Work', target: { path: '/plan', preservePlanningScope: true }, priority: 95 },
  { id: 'projects', label: 'Projects', target: { path: '/projects' }, priority: 90 },
  { id: 'knowledge', label: 'Knowledge', target: { path: '/tutorials' }, priority: 80 },
  { id: 'publish', label: 'Publish', target: { path: '/websites' }, priority: 75 },
]

const homeRibbon: RibbonDefinition = {
  id: 'home', label: 'Home', kind: 'section', groups: [
    group('home.workspace', 'Workspace', 100, [
      action('workspace.rescan', 'Rescan workspace', 'scan', 100, {
        compact: 'keep', availability: { permissionsAll: ['workspace.refresh'] },
      }),
      action('workspace.refreshData', 'Refresh data', 'refresh', 85),
    ], 'keep'),
    group('home.attention', 'Attention', 95, [
      route('home.openToday', 'Today', 'calendar', '/plan?tab=today', 100, { compact: 'keep', preservePlanningScope: true }),
      route('home.openAttention', 'Needs attention', 'warning', '/?view=attention', 95, { compact: 'short-label', shortLabel: 'Attention' }),
    ], 'keep'),
    group('home.navigate', 'Navigate', 80, [
      route('home.openProjects', 'Projects', 'project', '/projects', 90),
      route('home.openSearch', 'Search', 'search', '/search', 85, { shortcut: 'Ctrl/Cmd+K' }),
    ]),
    group('home.reports', 'Reports', 55, [
      route('home.openPortfolioHealth', 'Portfolio health', 'health', '/overview/charts', 60, { compact: 'ribbon-overflow' }),
      route('home.openActivity', 'Activity', 'timeline', '/?view=activity', 50, { compact: 'ribbon-overflow' }),
      action('home.exportSnapshot', 'Export snapshot', 'download', 40, {
        compact: 'ribbon-overflow', availability: { permissionsAll: ['workspace.export'] },
      }),
    ], 'overflow'),
    group('home.assist', 'Assist', 90, [
      action('assist.askWorkspace', 'Ask about workspace', 'sparkle', 90, { compact: 'short-label', shortLabel: 'Ask' }),
      action('assist.openCopilot', 'Open Copilot', 'copilot', 85, { kind: 'toggle', compact: 'keep' }),
    ], 'keep'),
  ],
}

const workRibbon: RibbonDefinition = {
  id: 'work', label: 'Work', kind: 'section', groups: [
    group('work.scope', 'Scope', 100, [
      action('work.selectProject', 'Project', 'project', 100, { kind: 'select', compact: 'keep' }),
      action('work.selectBacklog', 'Backlog', 'clipboard', 95, { kind: 'select', compact: 'keep' }),
      action('work.refreshScope', 'Refresh scope', 'refresh', 80),
    ], 'keep'),
    group('work.plan', 'Plan', 100, [
      route('work.openToday', 'Today', 'calendar', '/plan?tab=today', 100, { compact: 'keep', preservePlanningScope: true }),
      route('work.openPlan', 'Plan summary', 'clipboard', '/plan', 100, { compact: 'keep', shortLabel: 'Summary', preservePlanningScope: true }),
      route('work.openStory', 'Story', 'book', '/plan?tab=story', 75, { preservePlanningScope: true }),
      route('work.openSources', 'Sources', 'source', '/plan?tab=source', 70, { preservePlanningScope: true }),
      route('work.openReadiness', 'Readiness', 'readiness', '/knowledge/methodology/readiness', 65, { compact: 'ribbon-overflow' }),
    ], 'keep'),
    group('work.execute', 'Execute', 95, [
      route('work.openBoards', 'Boards', 'board', '/board', 100, { compact: 'keep', preservePlanningScope: true }),
      route('work.openTimeline', 'Timeline', 'timeline', '/timeline', 100, { compact: 'keep', preservePlanningScope: true }),
    ], 'keep'),
    group('work.analyze', 'Analyze', 70, [
      route('work.openMatrix', 'Matrix', 'grid', '/plan/matrix', 85, { preservePlanningScope: true }),
      route('work.openWbs', 'WBS', 'tree', '/wbs', 60, { compact: 'ribbon-overflow', preservePlanningScope: true }),
      route('work.openRoadmaps', 'Roadmaps', 'roadmap', '/roadmap-section', 55, { compact: 'ribbon-overflow', preservePlanningScope: true }),
      action('work.compareScenarios', 'Compare scenarios', 'compare', 70, {
        compact: 'ribbon-overflow', availability: { routeIds: ['work.plan', 'work.timeline', 'work.matrix'] },
      }),
    ], 'overflow'),
    group('work.actions', 'Actions', 60, [
      action('work.newBoard', 'New board', 'plus', 80, {
        availability: { permissionsAll: ['board.create'], routeIds: ['work.boards'] }, compact: 'ribbon-overflow',
      }),
      action('work.openSelectedSource', 'Open source', 'open', 65, {
        availability: { requiresSelection: ['milestone', 'board', 'evidence'] }, compact: 'ribbon-overflow',
      }),
    ], 'overflow'),
    group('work.assist', 'Assist', 90, [
      action('assist.askPlan', 'Ask about plan', 'sparkle', 90, { compact: 'short-label', shortLabel: 'Ask' }),
      action('assist.openCopilot', 'Open Copilot', 'copilot', 85, { kind: 'toggle', compact: 'keep' }),
    ], 'keep'),
  ],
}

const projectsRibbon: RibbonDefinition = {
  id: 'projects', label: 'Projects', kind: 'section', groups: [
    group('projects.portfolio', 'Portfolio', 100, [
      route('projects.openAll', 'All projects', 'project', '/projects', 100, { compact: 'keep' }),
      action('projects.openFavorites', 'Favorites', 'project', 70),
      action('projects.refresh', 'Refresh', 'refresh', 80),
    ], 'keep'),
    group('projects.scope', 'Scope', 95, [
      action('projects.setActive', 'Set active project', 'project', 100, {
        availability: { permissionsAll: ['project.scope.change'], requiresSelection: 'project' }, compact: 'short-label', shortLabel: 'Set active',
      }),
      action('projects.clearActive', 'Clear active project', 'reset', 65, {
        availability: { permissionsAll: ['project.scope.change'], requiresActiveProject: true }, compact: 'ribbon-overflow',
      }),
    ], 'keep'),
    group('projects.explore', 'Explore', 90, [
      action('projects.openDashboard', 'Dashboard', 'home', 95, { availability: { requiresSelection: 'project' }, compact: 'keep' }),
      action('projects.openCharts', 'Charts', 'chart', 80, { availability: { requiresSelection: 'project' } }),
      action('projects.openStrategy', 'Strategy', 'strategy', 75, { availability: { requiresSelection: 'project' } }),
      action('projects.openNotes', 'Notes', 'note', 70, { availability: { requiresSelection: 'project' } }),
    ], 'keep'),
    group('projects.analyze', 'Analyze', 60, [
      action('projects.compare', 'Compare projects', 'compare', 70, { compact: 'ribbon-overflow', availability: { requiresSelection: 'project' } }),
      action('projects.openEvidence', 'Evidence', 'evidence', 65, { compact: 'ribbon-overflow', availability: { requiresSelection: 'project' } }),
    ], 'overflow'),
    group('projects.open', 'Open', 50, [
      action('projects.openRepository', 'Open repository', 'open', 65, { compact: 'ribbon-overflow', availability: { requiresSelection: 'project' } }),
      action('projects.copyPath', 'Copy path', 'copy', 55, { compact: 'ribbon-overflow', availability: { requiresSelection: 'project' } }),
    ], 'overflow'),
    group('projects.assist', 'Assist', 85, [
      action('assist.askProject', 'Ask about project', 'sparkle', 90, { compact: 'short-label', shortLabel: 'Ask', availability: { requiresSelection: 'project' } }),
      action('assist.openCopilot', 'Open Copilot', 'copilot', 85, { kind: 'toggle', compact: 'keep' }),
    ], 'keep'),
  ],
}

const knowledgeRibbon: RibbonDefinition = {
  id: 'knowledge', label: 'Knowledge', kind: 'section', groups: [
    group('knowledge.learn', 'Learn', 100, [
      route('knowledge.openTutorials', 'Tutorials', 'book', '/tutorials', 100, { compact: 'keep' }),
      route('knowledge.openReferenceDocs', 'Reference docs', 'document', '/docs', 80, { external: true }),
      action('knowledge.continueLearning', 'Continue learning', 'open', 65, { compact: 'ribbon-overflow' }),
    ], 'keep'),
    group('knowledge.evidence', 'Evidence', 100, [
      route('knowledge.openWorkspaceNotes', 'Workspace notes', 'note', '/workspace-md', 85, { compact: 'keep' }),
      route('knowledge.openEvidence', 'Evidence registry', 'evidence', '/knowledge/methodology/evidence', 100, { compact: 'keep', shortLabel: 'Registry' }),
      action('knowledge.scanEvidence', 'Scan evidence', 'scan', 75, { compact: 'ribbon-overflow' }),
    ], 'keep'),
    group('knowledge.govern', 'Govern', 90, [
      route('knowledge.openDecisions', 'Decisions', 'decision', '/knowledge/methodology/decisions', 85),
      route('knowledge.openAgents', 'AI agents', 'agent', '/knowledge/agentic-bridge', 70),
      route('knowledge.openReadiness', 'Release readiness', 'readiness', '/knowledge/methodology/readiness', 80, { shortLabel: 'Readiness' }),
    ], 'keep'),
    group('knowledge.build', 'Build', 55, [
      route('knowledge.openBlueprints', 'Blueprints Wizard', 'blueprint', '/blueprints/wizard', 65, {
        compact: 'ribbon-overflow', availability: { flagsAll: ['blueprintsWizard'] },
      }),
    ], 'overflow'),
    group('knowledge.labs', 'Labs', 35, [
      route('knowledge.openFoundry', 'Foundry', 'lab', '/foundry', 45, { compact: 'ribbon-overflow' }),
    ], 'overflow'),
    group('knowledge.assist', 'Assist', 85, [
      action('assist.askEvidence', 'Ask with evidence', 'sparkle', 90, { compact: 'short-label', shortLabel: 'Ask', availability: { requiresSelection: 'evidence' } }),
      action('assist.openCopilot', 'Open Copilot', 'copilot', 85, { kind: 'toggle', compact: 'keep' }),
    ], 'keep'),
  ],
}

const publishRibbon: RibbonDefinition = {
  id: 'publish', label: 'Publish', kind: 'section', groups: [
    group('publish.sites', 'Sites', 100, [
      route('publish.openSites', 'All sites', 'globe', '/websites', 100, { compact: 'keep' }),
      action('publish.browseSite', 'Browse', 'open', 85, { availability: { requiresSelectedSite: true }, compact: 'keep' }),
      action('publish.refreshOutputs', 'Refresh outputs', 'refresh', 80),
    ], 'keep'),
    group('publish.preview', 'Preview', 90, [
      action('publish.openPreview', 'Open preview', 'preview', 100, { availability: { requiresSelection: 'site' }, compact: 'keep' }),
      action('publish.copyUrl', 'Copy URL', 'copy', 80, { availability: { requiresSelection: 'site' } }),
      action('publish.openOutputFolder', 'Open output folder', 'folder', 65, { availability: { requiresSelection: 'site' }, compact: 'ribbon-overflow' }),
    ], 'keep'),
    group('publish.stories', 'Stories', 65, [
      route('publish.openPosts', 'All posts', 'document', '/blog', 75),
      action('publish.draftReleaseNote', 'Draft release note', 'sparkle', 60, { compact: 'ribbon-overflow' }),
    ], 'overflow'),
    group('publish.delivery', 'Delivery', 55, [
      route('publish.openPipeline', 'Pipeline', 'pipeline', '/deploy', 65, { compact: 'ribbon-overflow', availability: { flagsAll: ['deployOrchestration'] } }),
      route('publish.openEnvironments', 'Environments', 'environment', '/environments', 60, { compact: 'ribbon-overflow', availability: { flagsAll: ['environments'] } }),
    ], 'overflow'),
    group('publish.documents', 'Documents', 85, [
      route('publish.openDocManagement', 'Doc management', 'document', '/doc-management', 90, {
        compact: 'keep', availability: { flagsAll: ['docManagement'] },
      }),
      action('publish.newHydrationSession', 'New session', 'plus', 80, {
        availability: { flagsAll: ['docManagement'], permissionsAll: ['docSession.create'], routeIds: ['publish.doc-management'] },
      }),
    ], 'keep'),
    group('publish.assist', 'Assist', 80, [
      action('assist.draftFromSelection', 'Draft from selection', 'sparkle', 85, {
        compact: 'short-label', shortLabel: 'Draft', availability: { requiresSelection: ['site', 'evidence', 'doc-session'] },
      }),
      action('assist.openCopilot', 'Open Copilot', 'copilot', 80, { kind: 'toggle', compact: 'keep' }),
    ], 'keep'),
  ],
}

const viewRibbon: RibbonDefinition = {
  id: 'view', label: 'View', kind: 'global', groups: [
    group('view.panes', 'Panes', 100, [
      action('view.toggleNavigationPane', 'Navigation pane', 'panel-left', 90, { kind: 'toggle', compact: 'keep' }),
      action('view.toggleDetailsPane', 'Details / evidence', 'panel-right', 90, { kind: 'toggle', compact: 'keep' }),
      action('view.toggleCopilot', 'Copilot', 'copilot', 95, { kind: 'toggle', compact: 'keep' }),
    ], 'keep'),
    group('view.density', 'Density', 90, [
      action('view.setComfortableDensity', 'Comfortable', 'density', 85, { kind: 'toggle' }),
      action('view.setCompactDensity', 'Compact', 'density', 85, { kind: 'toggle' }),
    ], 'keep'),
    group('view.collection', 'Collection', 70, [
      action('view.setTable', 'Table', 'table', 80, { kind: 'toggle' }),
      action('view.setCards', 'Cards', 'cards', 70, { kind: 'toggle' }),
      action('view.groupByStatus', 'Group by status', 'filter', 60, { kind: 'toggle', compact: 'ribbon-overflow' }),
    ], 'overflow'),
    group('view.canvas', 'Canvas', 65, [
      action('view.fitWidth', 'Fit width', 'fit', 75),
      action('view.toggleFullScreen', 'Full screen', 'fullscreen', 70),
      action('view.resetLayout', 'Reset layout', 'reset', 60, { compact: 'ribbon-overflow' }),
    ], 'overflow'),
    group('view.accessibility', 'Accessibility', 50, [
      action('view.toggleReducedMotion', 'Reduce motion', 'accessibility', 60, { kind: 'toggle', compact: 'ribbon-overflow' }),
    ], 'overflow'),
  ],
}

const helpRibbon: RibbonDefinition = {
  id: 'help', label: 'Help', kind: 'global', groups: [
    group('help.learn', 'Learn', 100, [
      route('help.openTutorials', 'Tutorials', 'book', '/tutorials', 100, { compact: 'keep' }),
      action('help.openKeyboardShortcuts', 'Keyboard shortcuts', 'keyboard', 85),
      route('help.openReferenceDocs', 'Reference docs', 'document', '/docs', 75, { external: true }),
    ], 'keep'),
    group('help.health', 'Health', 90, [
      action('help.openWorkspaceHealth', 'Workspace health', 'health', 90),
      route('help.openConnectorStatus', 'Connector status', 'source', '/governance/connectors', 80),
      action('help.openDocsHealth', 'Docs health', 'document', 75),
    ], 'keep'),
    group('help.diagnostics', 'Diagnostics', 80, [
      route('help.openUxDiagnostics', 'UX diagnostics', 'diagnostics', '/settings/ux-insights', 85),
      route('help.openAgentRuntime', 'Agent runtime', 'agent', '/settings/agent-runtime', 70),
      action('help.copySupportBundle', 'Copy support bundle', 'copy', 65, { compact: 'ribbon-overflow' }),
    ], 'keep'),
    group('help.about', 'About', 45, [
      action('help.openVersion', 'Version', 'info', 55, { compact: 'ribbon-overflow' }),
      action('help.openReleaseNotes', 'Release notes', 'document', 50, { compact: 'ribbon-overflow' }),
      action('help.openLicenses', 'Licenses', 'document', 45, { compact: 'ribbon-overflow' }),
    ], 'overflow'),
  ],
}

const searchRibbon: RibbonDefinition = {
  id: 'search', label: 'Search', kind: 'contextual', groups: [
    group('search.scope', 'Scope', 100, [
      action('search.setScope', 'Search scope', 'project', 100, { kind: 'select', compact: 'keep' }),
      action('search.setType', 'Artifact type', 'filter', 90, { kind: 'select', compact: 'keep' }),
      action('search.setFreshness', 'Freshness', 'timeline', 75, { kind: 'select' }),
    ], 'keep'),
    group('search.results', 'Results', 95, [
      action('search.setSort', 'Sort', 'filter', 90, { kind: 'select', compact: 'keep' }),
      action('search.toggleSnippets', 'Show snippets', 'document', 70, { kind: 'toggle' }),
      action('search.openPreview', 'Open preview', 'preview', 85, { availability: { requiresSelection: 'search-result' }, compact: 'keep' }),
    ], 'keep'),
    group('search.actions', 'Actions', 80, [
      action('search.copyPath', 'Copy path', 'copy', 75, { availability: { requiresSelection: 'search-result' } }),
      action('search.openContainingFolder', 'Open containing folder', 'folder', 65, { compact: 'ribbon-overflow', availability: { requiresSelection: 'search-result' } }),
      action('search.askAboutResults', 'Ask about results', 'sparkle', 90, { compact: 'keep' }),
    ], 'keep'),
  ],
}

const copilotRibbon: RibbonDefinition = {
  id: 'copilot', label: 'Copilot', kind: 'contextual', groups: [
    group('copilot.thread', 'Thread', 100, [
      action('copilot.newThread', 'New thread', 'plus', 100, { compact: 'keep' }),
      action('copilot.searchThreads', 'Search threads', 'search', 85),
      action('copilot.exportThread', 'Export', 'download', 55, { compact: 'ribbon-overflow' }),
    ], 'keep'),
    group('copilot.context', 'Context', 95, [
      action('copilot.addCurrentPage', 'Add current page', 'document', 95, { compact: 'keep' }),
      action('copilot.addSelection', 'Add selection', 'plus', 90, { availability: { requiresSelection: ['project', 'site', 'board', 'milestone', 'evidence', 'search-result', 'doc-session'] } }),
      action('copilot.clearContext', 'Clear context', 'reset', 60, { compact: 'ribbon-overflow' }),
    ], 'keep'),
    group('copilot.model', 'Model', 80, [
      action('copilot.selectProviderModel', 'Provider and model', 'model', 85, { kind: 'select', compact: 'keep' }),
      action('copilot.openGroundingStatus', 'Grounding status', 'evidence', 75),
    ], 'keep'),
    group('copilot.review', 'Review', 70, [
      action('copilot.openCitations', 'Citations', 'evidence', 80),
      action('copilot.copyResponse', 'Copy response', 'copy', 75, { availability: { requiresSelection: 'copilot-response' } }),
      action('copilot.saveSnapshot', 'Save snapshot', 'save', 60, { compact: 'ribbon-overflow' }),
    ], 'overflow'),
  ],
}

const aiSetupRibbon: RibbonDefinition = {
  id: 'ai-setup', label: 'AI Setup', kind: 'contextual', groups: [
    group('ai.sources', 'Sources', 100, [
      action('ai.addSource', 'Add source', 'plus', 100, { compact: 'keep', availability: { permissionsAll: ['ai.configure'] } }),
      action('ai.toggleSource', 'Enable / disable', 'source', 85, { availability: { permissionsAll: ['ai.configure'] } }),
      action('ai.reorderSources', 'Reorder', 'route', 60, { compact: 'ribbon-overflow', availability: { permissionsAll: ['ai.configure'] } }),
    ], 'keep'),
    group('ai.test', 'Test', 95, [
      action('ai.discoverModels', 'Discover models', 'scan', 100, { compact: 'keep' }),
      action('ai.testConnection', 'Test connection', 'test', 100, { compact: 'keep' }),
      action('ai.tryChat', 'Try Chat', 'copilot', 80),
    ], 'keep'),
    group('ai.routing', 'Routing', 75, [
      action('ai.openDefaults', 'Defaults', 'model', 80),
      action('ai.openTaskRoutes', 'Task routes', 'route', 75),
      action('ai.openAdvancedOverrides', 'Advanced overrides', 'more', 50, { compact: 'ribbon-overflow' }),
    ], 'overflow'),
    group('ai.changes', 'Changes', 100, [
      action('ai.saveChanges', 'Save', 'save', 100, { compact: 'keep', availability: { permissionsAll: ['ai.configure'] } }),
      action('ai.resetChanges', 'Reset', 'reset', 65, { availability: { permissionsAll: ['ai.configure'] } }),
      action('ai.reviewChanges', 'Review changes', 'compare', 85, { compact: 'keep' }),
    ], 'keep'),
  ],
}

const fleetRibbon: RibbonDefinition = {
  id: 'fleet', label: 'Fleet', kind: 'contextual', groups: [
    group('fleet.discovery', 'Discovery', 100, [
      action('fleet.scanLan', 'Scan LAN', 'scan', 90, { compact: 'keep' }),
      action('fleet.addServer', 'Add server', 'plus', 100, { compact: 'keep', availability: { permissionsAll: ['fleet.configure'] } }),
    ], 'keep'),
    group('fleet.health', 'Health', 95, [
      action('fleet.refreshHealth', 'Refresh', 'refresh', 90, { compact: 'keep' }),
      action('fleet.probeSelected', 'Probe selected', 'test', 100, { compact: 'keep' }),
      action('fleet.loadSnapshot', 'Load snapshot', 'upload', 65, { compact: 'ribbon-overflow' }),
    ], 'keep'),
    group('fleet.manage', 'Manage', 75, [
      action('fleet.toggleSelected', 'Enable / disable', 'server', 80, { availability: { permissionsAll: ['fleet.configure'] } }),
      action('fleet.setPriority', 'Priority', 'route', 70, { kind: 'select', availability: { permissionsAll: ['fleet.configure'] } }),
      action('fleet.editResourceLimits', 'Resource limits', 'more', 55, { compact: 'ribbon-overflow', availability: { permissionsAll: ['fleet.configure'] } }),
    ], 'overflow'),
    group('fleet.changes', 'Changes', 100, [
      action('fleet.saveChanges', 'Save', 'save', 100, { compact: 'keep', availability: { permissionsAll: ['fleet.configure'] } }),
      action('fleet.reload', 'Reload', 'refresh', 75),
    ], 'keep'),
  ],
}

const diagnosticsRibbon: RibbonDefinition = {
  id: 'diagnostics', label: 'Diagnostics', kind: 'contextual', groups: [
    group('diagnostics.capture', 'Capture', 100, [
      action('diagnostics.refresh', 'Refresh', 'refresh', 100, { compact: 'keep' }),
      action('diagnostics.captureSupportBundle', 'Capture support bundle', 'diagnostics', 90, { compact: 'keep', shortLabel: 'Capture bundle' }),
    ], 'keep'),
    group('diagnostics.export', 'Export', 75, [
      action('diagnostics.copyJson', 'Copy JSON', 'copy', 80),
      action('diagnostics.downloadJson', 'Download JSON', 'download', 70),
    ], 'overflow'),
    group('diagnostics.view', 'View', 90, [
      action('diagnostics.showOverview', 'Overview', 'home', 90, { kind: 'toggle', compact: 'keep' }),
      action('diagnostics.showNavigation', 'Navigation', 'route', 75, { kind: 'toggle' }),
      action('diagnostics.showState', 'State', 'source', 75, { kind: 'toggle' }),
      action('diagnostics.showErrors', 'Errors', 'warning', 80, { kind: 'toggle' }),
    ], 'keep'),
    group('diagnostics.danger', 'Danger', 20, [
      action('diagnostics.clearBuffer', 'Clear diagnostic buffer', 'trash', 20, {
        compact: 'ribbon-overflow', dangerous: true, availability: { permissionsAll: ['diagnostics.clear'] },
        confirm: {
          title: 'Clear diagnostic buffer?',
          body: 'This removes locally buffered diagnostic events. It does not change workspace content.',
          confirmLabel: 'Clear diagnostic buffer',
        },
      }),
    ], 'overflow'),
  ],
}

export const ribbonDefinitions: Record<RibbonModeId, RibbonDefinition> = {
  home: homeRibbon,
  work: workRibbon,
  projects: projectsRibbon,
  knowledge: knowledgeRibbon,
  publish: publishRibbon,
  view: viewRibbon,
  help: helpRibbon,
  search: searchRibbon,
  copilot: copilotRibbon,
  'ai-setup': aiSetupRibbon,
  fleet: fleetRibbon,
  diagnostics: diagnosticsRibbon,
}

export const routeMeta: RouteMeta[] = [
  { id: 'home.overview', matches: [{ path: '/', exact: true }], section: 'home', ribbonMode: 'home', h1: 'Workspace overview' },
  { id: 'work.today', matches: [{ path: '/plan', exact: true, query: { tab: 'today' } }], section: 'work', ribbonMode: 'work', h1: 'Today', preservePlanningScope: true },
  { id: 'work.story', matches: [{ path: '/plan', exact: true, query: { tab: 'story' } }], section: 'work', ribbonMode: 'work', h1: 'Plan story', preservePlanningScope: true },
  { id: 'work.sources', matches: [{ path: '/plan', exact: true, query: { tab: 'source' } }], section: 'work', ribbonMode: 'work', h1: 'Plan sources', preservePlanningScope: true },
  { id: 'work.plan', matches: [{ path: '/plan', exact: true }], section: 'work', ribbonMode: 'work', h1: 'Plan summary', preservePlanningScope: true },
  { id: 'work.boards', matches: [{ path: '/board', exact: true }], section: 'work', ribbonMode: 'work', h1: 'Boards', preservePlanningScope: true },
  { id: 'work.timeline', matches: [{ path: '/timeline', exact: true }], section: 'work', ribbonMode: 'work', h1: 'Timeline', preservePlanningScope: true },
  { id: 'work.matrix', matches: [{ path: '/plan/matrix', exact: true }], section: 'work', ribbonMode: 'work', h1: 'Roadmap matrix', preservePlanningScope: true },
  { id: 'work.wbs', matches: [{ path: '/wbs', exact: true }], section: 'work', ribbonMode: 'work', h1: 'Work breakdown structure', preservePlanningScope: true, navigationPane: 'work-outline' },
  { id: 'work.wbs-view', matches: [{ path: '/wbs/view', exact: true }], section: 'work', ribbonMode: 'work', h1: 'WBS view', preservePlanningScope: true, navigationPane: 'work-outline' },
  { id: 'work.roadmap-section', matches: [{ path: '/roadmap-section', exact: true }], section: 'work', ribbonMode: 'work', h1: 'Roadmap', preservePlanningScope: true, navigationPane: 'work-outline' },
  { id: 'work.roadmaps-summary', matches: [{ path: '/roadmaps/summary', exact: true }], section: 'work', ribbonMode: 'work', h1: 'Roadmaps summary', preservePlanningScope: true },
  { id: 'projects.index', matches: [{ path: '/projects', exact: true }], section: 'projects', ribbonMode: 'projects', h1: 'Projects' },
  { id: 'projects.dashboard', matches: [{ path: '/projects/:project', exact: true }], section: 'projects', ribbonMode: 'projects', h1: 'Project dashboard', navigationPane: 'project-list' },
  { id: 'projects.charts', matches: [{ path: '/projects/:project/charts', exact: true }], section: 'projects', ribbonMode: 'projects', h1: 'Project charts', navigationPane: 'project-list' },
  { id: 'projects.strategy', matches: [{ path: '/projects/:project/strategy', exact: true }], section: 'projects', ribbonMode: 'projects', h1: 'Project strategy', navigationPane: 'project-list' },
  { id: 'projects.notes', matches: [{ path: '/workspace-md', query: { contextProject: '*' } }], section: 'projects', ribbonMode: 'projects', h1: 'Project notes', navigationPane: 'project-list' },
  { id: 'knowledge.tutorials', matches: [{ path: '/tutorials', exact: true }], section: 'knowledge', ribbonMode: 'knowledge', h1: 'Tutorials and handbooks', navigationPane: 'tutorial-categories' },
  { id: 'knowledge.workspace-notes', matches: [{ path: '/workspace-md', exact: true }], section: 'knowledge', ribbonMode: 'knowledge', h1: 'Workspace notes', navigationPane: 'knowledge-tree' },
  { id: 'knowledge.evidence', matches: [{ path: '/knowledge/methodology/evidence', exact: true }], section: 'knowledge', ribbonMode: 'knowledge', h1: 'Evidence registry', navigationPane: 'knowledge-tree' },
  { id: 'knowledge.decisions', matches: [{ path: '/knowledge/methodology/decisions', exact: true }], section: 'knowledge', ribbonMode: 'knowledge', h1: 'Methodology decisions', navigationPane: 'knowledge-tree' },
  { id: 'knowledge.agentic-bridge', matches: [{ path: '/knowledge/agentic-bridge', exact: true }], section: 'knowledge', ribbonMode: 'knowledge', h1: 'Agentic bridge', navigationPane: 'knowledge-tree' },
  { id: 'knowledge.readiness', matches: [{ path: '/knowledge/methodology/readiness', exact: true }], section: 'knowledge', ribbonMode: 'knowledge', h1: 'Release readiness', navigationPane: 'knowledge-tree' },
  { id: 'knowledge.foundry', matches: [{ path: '/foundry', exact: true }], section: 'knowledge', ribbonMode: 'knowledge', h1: 'Foundry' },
  { id: 'knowledge.autonomy-maturity', matches: [{ path: '/autonomy-maturity', exact: true }], section: 'knowledge', ribbonMode: 'knowledge', h1: 'Autonomy maturity' },
  { id: 'knowledge.blueprints', matches: [{ path: '/blueprints/wizard' }], section: 'knowledge', ribbonMode: 'knowledge', h1: 'Blueprints Wizard' },
  { id: 'publish.sites', matches: [{ path: '/websites', exact: true }], section: 'publish', ribbonMode: 'publish', h1: 'Sites' },
  { id: 'publish.browse', matches: [{ path: '/websites/browse/:site' }], section: 'publish', ribbonMode: 'publish', h1: 'Browse site' },
  { id: 'publish.blog', matches: [{ path: '/blog' }], section: 'publish', ribbonMode: 'publish', h1: 'Stories' },
  { id: 'publish.delivery', matches: [{ path: '/deploy' }], section: 'publish', ribbonMode: 'publish', h1: 'Delivery pipeline' },
  { id: 'publish.environments', matches: [{ path: '/environments' }], section: 'publish', ribbonMode: 'publish', h1: 'Environments' },
  { id: 'publish.doc-management', matches: [{ path: '/doc-management' }], section: 'publish', ribbonMode: 'publish', h1: 'Doc management' },
  { id: 'global.search', matches: [{ path: '/search', exact: true }], section: null, ribbonMode: 'search', h1: 'Search' },
  { id: 'global.copilot', matches: [{ path: '/chat', exact: true }], section: null, ribbonMode: 'copilot', h1: 'Lenses Copilot', suppressGlobalCopilot: true },
  { id: 'setup.ai', matches: [{ path: '/settings/llm', exact: true }], section: null, ribbonMode: 'ai-setup', h1: 'AI Setup' },
  { id: 'setup.fleet', matches: [{ path: '/settings/fleet', exact: true }], section: null, ribbonMode: 'fleet', h1: 'Forge Fleet' },
  { id: 'diagnostics.ux', matches: [{ path: '/settings/ux-insights', exact: true }], section: null, ribbonMode: 'diagnostics', h1: 'UX diagnostics' },
  { id: 'diagnostics.agent-runtime', matches: [{ path: '/settings/agent-runtime', exact: true }], section: null, ribbonMode: 'diagnostics', h1: 'Agent runtime' },
  { id: 'governance.connectors', matches: [{ path: '/governance/connectors', exact: true }], section: null, ribbonMode: 'help', h1: 'Connector status' },
  { id: 'governance.audit', matches: [{ path: '/governance/audit', exact: true }], section: null, ribbonMode: 'help', h1: 'Audit log' },
  { id: 'reports.portfolio', matches: [{ path: '/overview/charts', exact: true }], section: 'home', ribbonMode: 'home', h1: 'Portfolio health' },
]

export type RibbonResolutionContext = {
  routeId: StudioRouteId
  flags: ReadonlySet<FeatureFlagId>
  permissions: ReadonlySet<PermissionId>
  activeProject: string | null
  selectedSite: string | null
  selectionKinds: ReadonlySet<EntitySelectionKind>
}

export function commandIsAvailable(
  command: RibbonCommandDefinition,
  context: RibbonResolutionContext,
): boolean {
  const rule = command.availability
  if (!rule) return true

  if (rule.flagsAll?.some((flag) => !context.flags.has(flag))) return false
  if (rule.permissionsAll?.some((permission) => !context.permissions.has(permission))) return false
  if (rule.requiresActiveProject && !context.activeProject) return false
  if (rule.requiresSelectedSite && !context.selectedSite) return false
  if (rule.routeIds && !rule.routeIds.includes(context.routeId)) return false

  const requiredSelection = rule.requiresSelection
  if (requiredSelection) {
    const required = Array.isArray(requiredSelection) ? requiredSelection : [requiredSelection]
    if (!required.some((kind) => context.selectionKinds.has(kind))) return false
  }

  return true
}

export function resolveRibbon(
  mode: RibbonModeId,
  context: RibbonResolutionContext,
): RibbonDefinition {
  const definition = ribbonDefinitions[mode]
  return {
    ...definition,
    groups: definition.groups
      .map((ribbonGroup) => ({
        ...ribbonGroup,
        commands: ribbonGroup.commands.filter((command) => commandIsAvailable(command, context)),
      }))
      .filter((ribbonGroup) => ribbonGroup.commands.length > 0),
  }
}

/**
 * Stable sort helper for responsive packing. A renderer can keep high-priority
 * groups/commands in the visible panel and move the rest to overflow without
 * changing identity or handler.
 */
export function commandsByResponsivePriority(
  commands: readonly RibbonCommandDefinition[],
): RibbonCommandDefinition[] {
  return [...commands].sort((a, b) => b.priority - a.priority || a.label.localeCompare(b.label))
}

/**
 * Guard used in development and tests. Adaptive representations should pass only
 * the set that is simultaneously visible; the same command in a closed overflow
 * menu is not considered visible.
 */
export function assertNoVisibleCommandDuplicates(commandIds: readonly StudioCommandId[]): void {
  const seen = new Set<StudioCommandId>()
  const duplicates = new Set<StudioCommandId>()
  for (const id of commandIds) {
    if (seen.has(id)) duplicates.add(id)
    seen.add(id)
  }
  if (duplicates.size > 0) {
    throw new Error(`Duplicate visible Studio commands: ${[...duplicates].join(', ')}`)
  }
}
