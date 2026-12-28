/**
 * Ribbon / shell metadata keyed by studio route id — avoids bloating studioRouteRegistry.
 */
import type { StudioRouteId } from './studioRouteRegistry'

export type RibbonModeId =
  | 'home'
  | 'today'
  | 'work'
  | 'projects'
  | 'knowledge'
  | 'deploy'
  | 'sites'
  | 'publish'
  | 'search'
  | 'copilot'
  | 'ai-setup'
  | 'fleet'
  | 'diagnostics'
  | 'help'

export type RouteIntegrationPattern = 'P' | 'S' | 'C' | 'L' | 'X'

export type StudioRouteIdentity = {
  ribbonMode: RibbonModeId
  packRouteId?: string
  pattern: RouteIntegrationPattern
  suppressGlobalCopilot?: boolean
  preservePlanningScope?: boolean
}

const BY_ROUTE: Partial<Record<StudioRouteId, StudioRouteIdentity>> = {
  'sr.home.overview': { ribbonMode: 'home', packRouteId: 'home.overview', pattern: 'P' },
  'sr.plan.today': { ribbonMode: 'today', packRouteId: 'work.today', pattern: 'S', preservePlanningScope: true },
  'sr.plan.default': { ribbonMode: 'work', packRouteId: 'work.plan', pattern: 'P', preservePlanningScope: true },
  'sr.plan.story': { ribbonMode: 'work', packRouteId: 'work.story', pattern: 'S', preservePlanningScope: true },
  'sr.plan.source': { ribbonMode: 'work', packRouteId: 'work.sources', pattern: 'S', preservePlanningScope: true },
  'sr.plan.specBoard': { ribbonMode: 'work', pattern: 'S', preservePlanningScope: true },
  'sr.delivery.boardsHub': { ribbonMode: 'work', packRouteId: 'work.boards', pattern: 'P', preservePlanningScope: true },
  'sr.delivery.boardEditor': { ribbonMode: 'work', pattern: 'C', preservePlanningScope: true },
  'sr.plans.timeline': { ribbonMode: 'work', packRouteId: 'work.timeline', pattern: 'P', preservePlanningScope: true },
  'sr.projects.index': { ribbonMode: 'projects', packRouteId: 'projects.index', pattern: 'P' },
  'sr.projects.dashboard': { ribbonMode: 'projects', packRouteId: 'projects.dashboard', pattern: 'S' },
  'sr.projects.charts': { ribbonMode: 'projects', packRouteId: 'projects.charts', pattern: 'S' },
  'sr.projects.strategy': { ribbonMode: 'projects', packRouteId: 'projects.strategy', pattern: 'S' },
  'sr.projects.branching': { ribbonMode: 'projects', pattern: 'S' },
  'sr.projects.forgeRun': { ribbonMode: 'projects', pattern: 'S' },
  'sr.projects.docsHealth': { ribbonMode: 'projects', pattern: 'S' },
  'sr.projects.docsHealthMaster': { ribbonMode: 'projects', pattern: 'C' },
  'sr.projects.docsHealthSession': { ribbonMode: 'projects', pattern: 'C' },
  'sr.utilities.search': { ribbonMode: 'search', packRouteId: 'global.search', pattern: 'P' },
  'sr.utilities.chat': { ribbonMode: 'copilot', packRouteId: 'global.copilot', pattern: 'P', suppressGlobalCopilot: true },
  'sr.workspace.llmSettings': { ribbonMode: 'ai-setup', packRouteId: 'setup.ai', pattern: 'P' },
  'sr.workspace.fleetSettings': { ribbonMode: 'fleet', packRouteId: 'setup.fleet', pattern: 'P' },
  'sr.workspace.uxInsights': { ribbonMode: 'diagnostics', packRouteId: 'diagnostics.ux', pattern: 'P' },
  'sr.workspace.agentRuntimeInspect': { ribbonMode: 'diagnostics', pattern: 'S' },
  'sr.knowledge.methodologyEvidence': { ribbonMode: 'knowledge', packRouteId: 'knowledge.evidence', pattern: 'P' },
  'sr.knowledge.tutorials': { ribbonMode: 'knowledge', packRouteId: 'knowledge.tutorials', pattern: 'P' },
  'sr.sites.index': { ribbonMode: 'sites', packRouteId: 'publish.sites', pattern: 'P' },
  'sr.publish.docManagementHub': { ribbonMode: 'help', packRouteId: 'publish.doc-management', pattern: 'P' },
  'sr.publish.docManagementSession': { ribbonMode: 'help', pattern: 'C' },
  'sr.publish.deliveryPipeline': { ribbonMode: 'deploy', packRouteId: 'publish.delivery', pattern: 'S' },
  'sr.publish.environments': { ribbonMode: 'deploy', packRouteId: 'publish.environments', pattern: 'S' },
  'sr.plans.matrix': { ribbonMode: 'help', packRouteId: 'work.matrix', pattern: 'P', preservePlanningScope: true },
  'sr.plans.wbs': { ribbonMode: 'help', packRouteId: 'work.wbs', pattern: 'S', preservePlanningScope: true },
  'sr.plans.wbsView': { ribbonMode: 'help', packRouteId: 'work.wbs-view', pattern: 'S', preservePlanningScope: true },
  'sr.roadmaps.sectionPreview': { ribbonMode: 'help', packRouteId: 'work.roadmap-section', pattern: 'S', preservePlanningScope: true },
  'sr.labs.virtualCamera': { ribbonMode: 'help', pattern: 'L' },
  'sr.governance.connectors': { ribbonMode: 'help', pattern: 'S' },
  'sr.governance.audit': { ribbonMode: 'help', pattern: 'S' },
  'sr.workspace.charts': { ribbonMode: 'home', packRouteId: 'reports.portfolio', pattern: 'S' },
}

export function getStudioRouteIdentity(routeId: StudioRouteId): StudioRouteIdentity {
  return (
    BY_ROUTE[routeId] ?? {
      ribbonMode: 'home',
      pattern: 'S',
    }
  )
}
