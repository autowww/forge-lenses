import type { NavMode } from './workspaceLensCookie'
import type { SideNavEntry, TopSectionId } from './navPlacementTypes'
import { mergePlanningScopeIntoTo } from '../lib/planningClusterScope'
import {
  ADMIN_INSPECT_COPY,
  REGISTRY,
  STUDIO_ONBOARDING,
  STUDIO_VOCAB as V,
} from './studioVisibleCopy'
import { SR, studioRouteSidebarLabel as lbl } from './studioRouteRegistry'
import { STUDIO_DOCS_HOME } from '../util/staticPreviewUrl'
import {
  blueprintsWizardFeatureEnabled,
  deployOrchestrationFeatureEnabled,
  docManagementFeatureEnabled,
  environmentsFeatureEnabled,
  squareUiEnabled,
} from '../util/experimentalFlags'
import { flowArtifactsHelpHomeTo } from './studioHelpQuery'
import { filterLegacyTopNav, filterSideNavBySurface, filterTopNavItems, surf } from './navSurfaceFilter'

export type { SideNavEntry, TopSectionId } from './navPlacementTypes'

/** @deprecated Lens is no longer switched from primary tabs; kept for TopNavItem typing. */
export type TopNavLens = NavMode

export type TopNavItem = {
  id: TopSectionId
  label: string
  /** Default entry when clicking the top tab */
  to: string
  /** Legacy field — primary tabs no longer drive lens changes (see Settings → Studio view). */
  lens: TopNavLens
}

const DOCS = STUDIO_DOCS_HOME

/** Labs section label — Foundry and experimental surfaces live here (FLS-007). */
export const LABS_SECTION_LABEL = 'Labs'

/** Browse URL: first workspace site when known, else all-sites list. */
export function browsePathForSite(siteName?: string | null): string {
  const n = siteName?.trim()
  if (!n) return '/websites'
  return `/websites/browse/${encodeURIComponent(n)}`
}

/** Legacy 5-tab primary strip. */
export const topNavLegacy: TopNavItem[] = [
  { id: 'home', label: 'Requirements', to: '/requirements', lens: 'flow' },
  { id: 'work', label: 'Agents', to: '/agents', lens: 'flow' },
  { id: 'projects', label: 'Repos', to: '/repos', lens: 'flow' },
  { id: 'knowledge', label: V.knowledge, to: '/tutorials', lens: 'flow' },
  { id: 'deploy', label: 'Ship', to: '/ship', lens: 'flow' },
  { id: 'publish', label: V.publish, to: '/websites', lens: 'flow' },
]

/** Square UI — 7-icon rail sections. */
export const topNavSquare: TopNavItem[] = [
  { id: 'home', label: 'Requirements', to: '/requirements', lens: 'flow' },
  { id: 'today', label: 'Today', to: '/today', lens: 'flow' },
  { id: 'work', label: 'Agents', to: '/agents', lens: 'flow' },
  { id: 'projects', label: 'Repos', to: '/repos', lens: 'flow' },
  { id: 'knowledge', label: V.knowledge, to: '/tutorials', lens: 'flow' },
  { id: 'deploy', label: 'Ship', to: '/ship', lens: 'flow' },
  { id: 'sites', label: 'Sites', to: '/websites', lens: 'flow' },
]

/** @deprecated Use getTopNav */
export const topNavPrimary = topNavLegacy

export function getTopNav(_mode: NavMode): TopNavItem[] {
  if (squareUiEnabled()) return filterTopNavItems(topNavSquare)
  return filterLegacyTopNav(topNavLegacy)
}

/** @deprecated Use {@link getTopNav} — returns the unified primary nav. */
export const topNavFlow = topNavPrimary
/** @deprecated Use {@link getTopNav}. */
export const topNavArtifacts = topNavPrimary

function sideNavForSection(
  section: TopSectionId,
  mode: NavMode,
  projectName?: string,
  browseSiteName?: string | null,
): SideNavEntry[] {
  const pn = projectName?.trim()
  switch (section) {
    case 'home':
      return [
        { label: 'Requirements', to: '/requirements' },
        { label: 'Agents', to: '/agents' },
        { label: 'Repos', to: '/repos' },
        { label: 'Ship', to: '/ship' },
        ...(surf('plan_today')
          ? [{ label: lbl(SR.planToday, mode, 'home'), to: squareUiEnabled() ? '/today' : '/plan?tab=today' }]
          : []),
        ...(surf('plan_extras') ? [{ label: lbl(SR.boardHub, mode, 'home'), to: '/board' }] : []),
        ...(surf('home_dashboard')
          ? [{ label: lbl(SR.overviewCharts, mode, 'home'), to: '/overview/charts' }]
          : []),
      ]
    case 'today':
      return [
        { label: lbl(SR.planToday, mode, 'work'), to: '/today' },
        { label: lbl(SR.planDefault, mode, 'work'), to: '/plan' },
        { label: lbl(SR.boardHub, mode, 'work'), to: '/board' },
      ]
    case 'work':
      if (squareUiEnabled()) {
        return [
          { label: 'Agents', to: '/agents' },
          { label: lbl(SR.planSpecBoard, mode, 'work'), to: '/plan?tab=spec-board' },
          ...(surf('plan_today') ? [{ label: lbl(SR.planToday, mode, 'work'), to: '/today' }] : []),
          ...(surf('plan_extras')
            ? [
                { label: lbl(SR.planDefault, mode, 'work'), to: '/plan' },
                { label: lbl(SR.boardHub, mode, 'work'), to: '/board' },
                { label: lbl(SR.timeline, mode, 'work'), to: '/timeline' },
              ]
            : []),
          ...(surf('plan_story_source') || surf('plan_extras')
            ? [
                { label: lbl(SR.planStory, mode, 'work'), to: '/plan?tab=story' },
                { label: lbl(SR.planSource, mode, 'work'), to: '/plan?tab=source' },
              ]
            : []),
        ]
      }
      return [
        { label: 'Agents', to: '/agents' },
        { label: lbl(SR.planSpecBoard, mode, 'work'), to: '/plan?tab=spec-board' },
        ...(surf('plan_today')
          ? [{ label: lbl(SR.planToday, mode, 'work'), to: '/plan?tab=today' }]
          : []),
        ...(surf('plan_extras')
          ? ([
              { label: lbl(SR.planDefault, mode, 'work'), to: '/plan' },
              { label: lbl(SR.boardHub, mode, 'work'), to: '/board' },
              { label: lbl(SR.timeline, mode, 'work'), to: '/timeline' },
              { label: lbl(SR.planMatrix, mode, 'work'), to: '/plan/matrix', sidebarGroup: 'work_advanced' as const },
              { label: lbl(SR.wbsIndex, mode, 'work'), to: '/wbs', sidebarGroup: 'work_advanced' as const },
              { label: lbl(SR.wbsView, mode, 'work'), to: '/wbs/view', sidebarGroup: 'work_advanced' as const },
              {
                label: lbl(SR.roadmapSection, mode, 'work'),
                to: '/roadmap-section',
                sidebarGroup: 'work_advanced' as const,
              },
              {
                label: 'Roadmaps summary (full workspace)',
                href: '/roadmaps/summary',
                sidebarGroup: 'work_advanced' as const,
              },
            ] satisfies SideNavEntry[])
          : []),
        ...(surf('plan_story_source') || surf('plan_extras')
          ? [
              { label: lbl(SR.planStory, mode, 'work'), to: '/plan?tab=story' },
              { label: lbl(SR.planSource, mode, 'work'), to: '/plan?tab=source' },
            ]
          : []),
      ]
    case 'projects':
      return [
        { label: 'Repos', to: '/repos' },
        {
          label: lbl(SR.projectDashboard, mode, 'projects'),
          to: pn ? `/repos/${encodeURIComponent(pn)}` : '/repos',
          disabled: !pn,
        },
        ...(surf('project_analytics')
          ? [
              {
                label: lbl(SR.projectCharts, mode, 'projects'),
                to: pn ? `/projects/${pn}/charts` : '/projects',
                disabled: !pn,
              },
              {
                label: lbl(SR.projectStrategy, mode, 'projects'),
                to: pn ? `/projects/${pn}/strategy` : '/projects',
                disabled: !pn,
              },
            ]
          : []),
        {
          label: REGISTRY.projectLinkedNotes,
          to: pn ? `/workspace-md?contextProject=${encodeURIComponent(pn)}` : '/workspace-md',
        },
      ]
    case 'knowledge':
      if (squareUiEnabled()) {
        return [
          { label: V.search, to: '/search', sidebarGroup: 'knowledge_learn' as const },
          { label: V.llmChat, to: '/chat', sidebarGroup: 'knowledge_learn' as const },
          { label: lbl(SR.tutorials, mode, 'knowledge'), to: '/tutorials', sidebarGroup: 'knowledge_learn' as const },
          { label: lbl(SR.docsEmbed, mode, 'knowledge'), to: DOCS, sidebarGroup: 'knowledge_learn' as const },
          { label: lbl(SR.workspaceMd, mode, 'knowledge'), to: '/workspace-md', sidebarGroup: 'knowledge_evidence' as const },
          {
            label: lbl(SR.methodologyEvidence, mode, 'knowledge'),
            to: '/knowledge/methodology/evidence',
            sidebarGroup: 'knowledge_evidence' as const,
          },
          {
            label: lbl(SR.methodologyDecisions, mode, 'knowledge'),
            to: '/knowledge/methodology/decisions',
            sidebarGroup: 'knowledge_govern' as const,
          },
          ...(blueprintsWizardFeatureEnabled()
            ? [
                {
                  label: lbl(SR.blueprintsWizard, mode, 'knowledge'),
                  to: '/blueprints/wizard',
                  sidebarGroup: 'knowledge_build' as const,
                },
              ]
            : []),
        ]
      }
      return [
        { label: lbl(SR.tutorials, mode, 'knowledge'), to: '/tutorials', sidebarGroup: 'knowledge_learn' as const },
        { label: lbl(SR.docsEmbed, mode, 'knowledge'), to: DOCS, sidebarGroup: 'knowledge_learn' as const },
        { label: lbl(SR.workspaceMd, mode, 'knowledge'), to: '/workspace-md', sidebarGroup: 'knowledge_evidence' as const },
        {
          label: lbl(SR.methodologyEvidence, mode, 'knowledge'),
          to: '/knowledge/methodology/evidence',
          sidebarGroup: 'knowledge_evidence' as const,
        },
        {
          label: lbl(SR.methodologyDecisions, mode, 'knowledge'),
          to: '/knowledge/methodology/decisions',
          sidebarGroup: 'knowledge_govern' as const,
        },
        {
          label: lbl(SR.agenticBridge, mode, 'knowledge'),
          to: '/knowledge/agentic-bridge',
          sidebarGroup: 'knowledge_govern' as const,
        },
        {
          label: lbl(SR.methodologyReadiness, mode, 'knowledge'),
          to: '/knowledge/methodology/readiness',
          sidebarGroup: 'knowledge_govern' as const,
        },
        {
          label: lbl(SR.foundry, mode, 'knowledge'),
          to: '/foundry',
          sidebarGroup: 'knowledge_labs' as const,
        },
        ...(blueprintsWizardFeatureEnabled()
          ? [
              {
                label: lbl(SR.blueprintsWizard, mode, 'knowledge'),
                to: '/blueprints/wizard',
                sidebarGroup: 'knowledge_build' as const,
              },
            ]
          : []),
      ]
    case 'deploy':
      return [
        { label: 'Environments', to: '/ship?panel=environments', sidebarGroup: 'publish_stories' as const },
        {
          label: lbl(SR.deliveryPipeline, mode, 'publish'),
          to: '/ship?panel=pipeline',
          sidebarGroup: 'publish_stories' as const,
        },
        { label: 'Flows', to: '/ship?panel=flows', sidebarGroup: 'publish_stories' as const },
      ]
    case 'sites':
      return [
        { label: lbl(SR.websitesIndex, mode, 'publish'), to: '/websites', sidebarGroup: 'publish_sites' as const },
        { label: 'Workspace sync', to: '/workspace-sync', sidebarGroup: 'publish_sites' as const },
        {
          label: lbl(SR.websitesBrowse, mode, 'publish'),
          to: browsePathForSite(browseSiteName),
          sidebarGroup: 'publish_sites' as const,
        },
      ]
    case 'publish':
      return [
        { label: lbl(SR.websitesIndex, mode, 'publish'), to: '/websites', sidebarGroup: 'publish_sites' as const },
        { label: 'Workspace sync', to: '/workspace-sync', sidebarGroup: 'publish_sites' as const },
        {
          label: lbl(SR.websitesBrowse, mode, 'publish'),
          to: browsePathForSite(browseSiteName),
          sidebarGroup: 'publish_sites' as const,
        },
        { label: lbl(SR.blogIndex, mode, 'publish'), to: '/blog', sidebarGroup: 'publish_stories' as const },
        ...(deployOrchestrationFeatureEnabled()
          ? [
              {
                label: lbl(SR.deliveryPipeline, mode, 'publish'),
                to: '/deploy',
                sidebarGroup: 'publish_stories' as const,
              },
            ]
          : []),
        ...(environmentsFeatureEnabled()
          ? [
              {
                label: 'Environments',
                to: '/environments',
                sidebarGroup: 'publish_stories' as const,
              },
            ]
          : []),
        ...(docManagementFeatureEnabled()
          ? [
              {
                label: lbl(SR.docManagementHub, mode, 'publish'),
                to: '/doc-management',
                sidebarGroup: 'publish_stories' as const,
              },
            ]
          : []),
        {
          label: 'Blog home (live)',
          href: 'https://forgesdlc.com/blog/index.html',
          external: true,
          sidebarGroup: 'publish_stories' as const,
        },
      ]
    default:
      return []
  }
}

export function getSideNavEntries(
  section: TopSectionId,
  mode: NavMode,
  projectName?: string,
  browseSiteName?: string | null,
): SideNavEntry[] {
  return filterSideNavBySurface(section, sideNavForSection(section, mode, projectName, browseSiteName))
}

/** Preserve planning scope (`repo`, `wbs_p`, `roadmap_p`, `id`) on in-app sidebar targets. */
export function withPlanningScopeOnSideNavEntries(
  entries: SideNavEntry[],
  currentSearch: string,
): SideNavEntry[] {
  if (!currentSearch || currentSearch === '?') return entries
  return entries.map((e) => {
    if (!e.to || e.href) return e
    return { ...e, to: mergePlanningScopeIntoTo(e.to, currentSearch) }
  })
}

/** Settings (gear) — grouped for Sprint UX7 (preferences vs admin vs inspect). */
export type SettingsGearSection = { heading: string; entries: SideNavEntry[] }

const gearSetup: SideNavEntry[] = [
  { label: V.llmPreferences, to: '/settings/llm' },
  { label: V.fleetPreferences, to: '/settings/fleet' },
  { label: 'Studio features', to: '/settings/features' },
  { label: 'Setup wizards', to: '/wizards' },
]

function buildGearGovernance(): SideNavEntry[] {
  return [
    { label: 'Workspace settings', href: DOCS, external: true },
    { label: 'Access & roles', href: DOCS, external: true },
    ...(surf('governance')
      ? [
          { label: 'Connector health', to: '/governance/connectors' },
          { label: 'Audit log', to: '/governance/audit' },
        ]
      : []),
    ...(surf('home_dashboard') ? [{ label: V.advancedReporting, to: '/overview/charts' }] : []),
  ]
}

function buildGearLabs(): SideNavEntry[] {
  const entries: SideNavEntry[] = [
    ...(surf('websites') ? [{ label: 'Blog / Stories', to: '/blog' }] : []),
    ...(surf('plan_extras')
      ? [
          { label: 'WBS', to: '/wbs' },
          { label: 'Plan Matrix', to: '/plan/matrix' },
          { label: 'Roadmap Matrix', to: '/roadmap-section' },
        ]
      : []),
    ...(surf('doc_management') ? [{ label: 'Doc Management', to: '/doc-management' }] : []),
    ...(surf('foundry') ? [{ label: V.foundry, to: '/foundry' }] : []),
    ...(surf('virtual_camera') ? [{ label: 'Virtual Camera Studio', to: '/labs/virtual-camera' }] : []),
    ...(surf('autonomy_maturity') ? [{ label: 'Autonomy Maturity', to: '/autonomy-maturity' }] : []),
    ...(surf('ux_insights') ? [{ label: V.uxInsights, to: '/settings/ux-insights' }] : []),
    { label: V.agentRuntimeInspect, to: '/settings/agent-runtime' },
    ...(surf('toolset') ? [{ label: V.toolset, to: '/toolset' }] : []),
    ...(surf('feature_showcase')
      ? [{ label: `${V.featureShowcase} (lab)`, to: '/feature-showcase' }]
      : []),
    ...(surf('methodology_bridge')
      ? [{ label: 'Methodology Readiness', to: '/knowledge/methodology/readiness' }]
      : []),
    ...(surf('agentic_bridge') ? [{ label: 'Agentic Bridge', to: '/knowledge/agentic-bridge' }] : []),
    ...(surf('tutorials') ? [{ label: 'Site preview (empty lab)', to: '/view/local-site/' }] : []),
    {
      label: `${STUDIO_ONBOARDING.flowArtifactsChipLabel} (overview deep link)`,
      to: flowArtifactsHelpHomeTo(),
    },
    ...(blueprintsWizardFeatureEnabled() && surf('blueprints_wizard')
      ? [
          {
            label: 'Blueprints Wizard session (probe)',
            to: '/blueprints/wizard/session/probe',
          },
        ]
      : []),
  ]
  return entries
}

/** @deprecated Prefer {@link getSettingsGearMenuSections}. */
export function getAdminSideNav(_mode: NavMode): SideNavEntry[] {
  void _mode
  return [...buildGearGovernance(), ...buildGearLabs()]
}

export const adminSideNavEntries: SideNavEntry[] = getAdminSideNav('flow')

export const adminSideNavArtifacts: SideNavEntry[] = adminSideNavEntries

export function getSettingsGearMenuSections(_mode: NavMode): SettingsGearSection[] {
  void _mode
  const labs = buildGearLabs()
  const sections: SettingsGearSection[] = [
    { heading: ADMIN_INSPECT_COPY.settingsSectionSetup, entries: gearSetup },
    { heading: ADMIN_INSPECT_COPY.settingsSectionGovernance, entries: buildGearGovernance() },
  ]
  if (labs.length > 0) sections.push({ heading: LABS_SECTION_LABEL, entries: labs })
  return sections
}
