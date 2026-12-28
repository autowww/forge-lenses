import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { essentialRedirectTarget } from './nav/destUxRoutes'
import { StatePanel } from './components/page'
import { WorkspaceProvider } from './context/WorkspaceContext'
import { DocsHealthLiveProvider } from './context/DocsHealthLiveContext'
import { OverviewTelemetryProvider } from './context/OverviewTelemetryContext'
import { ShellChromeProvider } from './context/ShellChromeContext'
import { NavModeProvider } from './context/NavModeProvider'
import { ForgesdlcBlogProvider } from './context/ForgesdlcBlogContext'
import { MainContentInertProvider } from './context/MainContentInertContext'
import { StudioCommandBarProvider } from './context/StudioCommandBarContext'
import { StudioNavigationTrailProvider } from './context/StudioNavigationTrailContext'
import { StudioBundleWatcher } from './components/StudioBundleWatcher'
import { blueprintsWizardFeatureEnabled } from './util/experimentalFlags'
import { lensesClearUiEnabled } from './util/lensesStudioFlags'
import { ConditionalDocsHealthSummary } from './components/ConditionalStudioProviders'

function LeaveToSetupWizards() {
  window.location.replace('/wizards')
  return null
}

function PlanRoute() {
  const { pathname, search } = useLocation()
  const target = essentialRedirectTarget(pathname, search)
  if (target) return <Navigate to={target} replace />
  return <PlanPage />
}

function ProjectNameRedirect() {
  const { name = '' } = useParams()
  return <Navigate to={`/repos/${encodeURIComponent(name)}`} replace />
}

const TodaySquarePage = lazy(() =>
  import('./pages/TodaySquarePage').then((m) => ({ default: m.TodaySquarePage })),
)

const OverviewChartsPage = lazy(() =>
  import('./pages/OverviewChartsPage').then((m) => ({ default: m.OverviewChartsPage })),
)
const PlanPage = lazy(() => import('./pages/PlanPage').then((m) => ({ default: m.PlanPage })))
const RequirementsPage = lazy(() =>
  import('./pages/RequirementsPage').then((m) => ({ default: m.RequirementsPage })),
)
const RequirementsFlowPage = lazy(() =>
  import('./features/clear/requirements/RequirementsFlowPage').then((m) => ({
    default: m.RequirementsFlowPage,
  })),
)
const RequirementPage = lazy(() =>
  import('./pages/RequirementPage').then((m) => ({ default: m.RequirementPage })),
)
const RequirementWorkspace = lazy(() =>
  import('./features/clear/requirement/RequirementWorkspace').then((m) => ({
    default: m.RequirementWorkspace,
  })),
)
const AgentsProcessPage = lazy(() =>
  import('./features/clear/agents/AgentsProcessPage').then((m) => ({
    default: m.AgentsProcessPage,
  })),
)
const ReposPage = lazy(() =>
  import('./features/clear/repos/ReposPage').then((m) => ({
    default: m.ReposPage,
  })),
)
const RepoDetailPage = lazy(() =>
  import('./features/clear/repos/RepoDetailPage').then((m) => ({
    default: m.RepoDetailPage,
  })),
)
const AgentsPage = lazy(() => import('./pages/AgentsPage').then((m) => ({ default: m.AgentsPage })))
const ShipPage = lazy(() => import('./pages/ShipPage').then((m) => ({ default: m.ShipPage })))
const ClearShipPage = lazy(() =>
  import('./features/clear/ship/ClearShipPage').then((m) => ({
    default: m.ClearShipPage,
  })),
)
const PlanMatrixPage = lazy(() =>
  import('./pages/PlanMatrixPage').then((m) => ({ default: m.PlanMatrixPage })),
)
const TimelinePage = lazy(() =>
  import('./pages/TimelinePage').then((m) => ({ default: m.TimelinePage })),
)
const BoardHubPage = lazy(() =>
  import('./pages/BoardHubPage').then((m) => ({ default: m.BoardHubPage })),
)
const BoardEditorPage = lazy(() =>
  import('./pages/BoardEditorPage').then((m) => ({ default: m.BoardEditorPage })),
)
const BlueprintsWizardLayout = lazy(() =>
  import('./pages/BlueprintsWizardLayout').then((m) => ({ default: m.BlueprintsWizardLayout })),
)
const BlueprintsWizardHub = lazy(() =>
  import('./blueprints-wizard/BlueprintsWizardHub').then((m) => ({ default: m.BlueprintsWizardHub })),
)
const BlueprintsWizardSessionPage = lazy(() =>
  import('./pages/BlueprintsWizardSessionPage').then((m) => ({ default: m.BlueprintsWizardSessionPage })),
)
const MethodologyEvidenceRegistryPage = lazy(() =>
  import('./pages/MethodologyBridgePages').then((m) => ({ default: m.MethodologyEvidenceRegistryPage })),
)
const MethodologyDecisionsRegistryPage = lazy(() =>
  import('./pages/MethodologyBridgePages').then((m) => ({ default: m.MethodologyDecisionsRegistryPage })),
)
const MethodologyGraphRecordPage = lazy(() =>
  import('./pages/MethodologyBridgePages').then((m) => ({ default: m.MethodologyGraphRecordPage })),
)
const MethodologyReadinessPage = lazy(() =>
  import('./pages/MethodologyBridgePages').then((m) => ({ default: m.MethodologyReadinessPage })),
)
const AgenticBridgePage = lazy(() =>
  import('./pages/AgenticBridgePage').then((m) => ({ default: m.AgenticBridgePage })),
)
const FoundryPage = lazy(() => import('./pages/FoundryPage').then((m) => ({ default: m.FoundryPage })))
const FoundryRunPage = lazy(() =>
  import('./pages/FoundryRunPage').then((m) => ({ default: m.FoundryRunPage })),
)
const FlowScriptPage = lazy(() =>
  import('./pages/FlowScriptPage').then((m) => ({ default: m.FlowScriptPage })),
)
const RolloutProgressPage = lazy(() =>
  import('./pages/RolloutProgressPage').then((m) => ({ default: m.RolloutProgressPage })),
)
const ProjectAutonomyMaturityPage = lazy(() =>
  import('./pages/ProjectAutonomyMaturityPage').then((m) => ({ default: m.ProjectAutonomyMaturityPage })),
)

const Layout = lazy(() => import('./components/Layout').then((m) => ({ default: m.Layout })))

const ProjectsPage = lazy(() => import('./pages/ProjectsPage').then((m) => ({ default: m.ProjectsPage })))
const ProjectDetailPage = lazy(() => import('./pages/ProjectDetailPage').then((m) => ({ default: m.ProjectDetailPage })))
const ProjectChartsPage = lazy(() => import('./pages/ProjectChartsPage').then((m) => ({ default: m.ProjectChartsPage })))
const ProjectStrategyPage = lazy(() => import('./pages/ProjectStrategyPage').then((m) => ({ default: m.ProjectStrategyPage })))
const ProjectBranchingPage = lazy(() => import('./pages/ProjectBranchingPage').then((m) => ({ default: m.ProjectBranchingPage })))
const ProjectForgeRunPage = lazy(() => import('./pages/ProjectForgeRunPage').then((m) => ({ default: m.ProjectForgeRunPage })))
const DocManagementHubPage = lazy(() => import('./pages/DocManagementHubPage').then((m) => ({ default: m.DocManagementHubPage })))
const DocManagementSessionPage = lazy(() => import('./pages/DocManagementSessionPage').then((m) => ({ default: m.DocManagementSessionPage })))
const ProjectDocsHealthPage = lazy(() => import('./pages/ProjectDocsHealthPage').then((m) => ({ default: m.ProjectDocsHealthPage })))
const ProjectDocsHealthMasterPage = lazy(() => import('./pages/ProjectDocsHealthMasterPage').then((m) => ({ default: m.ProjectDocsHealthMasterPage })))
const ProjectDocsHealthSessionPage = lazy(() => import('./pages/ProjectDocsHealthSessionPage').then((m) => ({ default: m.ProjectDocsHealthSessionPage })))
const SearchPage = lazy(() => import('./pages/SearchPage').then((m) => ({ default: m.SearchPage })))
const ChatPage = lazy(() => import('./pages/ChatPage').then((m) => ({ default: m.ChatPage })))
const LlmSettingsPage = lazy(() => import('./pages/LlmSettingsPage').then((m) => ({ default: m.LlmSettingsPage })))
const SetupPage = lazy(() =>
  import('./features/clear/settings/SetupPage').then((m) => ({ default: m.SetupPage })),
)
const SettingsLayout = lazy(() =>
  import('./features/clear/settings/SettingsLayout').then((m) => ({
    default: m.SettingsLayout,
  })),
)
const FleetSettingsPage = lazy(() => import('./pages/FleetSettingsPage').then((m) => ({ default: m.FleetSettingsPage })))
const UxInsightsPage = lazy(() => import('./pages/UxInsightsPage').then((m) => ({ default: m.UxInsightsPage })))
const AutonomyMaturityPage = lazy(() => import('./pages/AutonomyMaturityPage').then((m) => ({ default: m.AutonomyMaturityPage })))
const ToolsetPage = lazy(() => import('./pages/ToolsetPage').then((m) => ({ default: m.ToolsetPage })))
const ToolsetRunPage = lazy(() => import('./pages/ToolsetRunPage').then((m) => ({ default: m.ToolsetRunPage })))
const WebsitesPage = lazy(() => import('./pages/WebsitesPage').then((m) => ({ default: m.WebsitesPage })))
const WorkspaceSyncPage = lazy(() =>
  import('./pages/WorkspaceSyncPage').then((m) => ({ default: m.WorkspaceSyncPage })),
)
const WebsitesBrowsePage = lazy(() => import('./pages/WebsitesBrowsePage').then((m) => ({ default: m.WebsitesBrowsePage })))
const WbsPage = lazy(() => import('./pages/WbsPage').then((m) => ({ default: m.WbsPage })))
const WbsViewPage = lazy(() => import('./pages/WbsViewPage').then((m) => ({ default: m.WbsViewPage })))
const TutorialsPage = lazy(() => import('./pages/TutorialsPage').then((m) => ({ default: m.TutorialsPage })))
const WorkspaceMdPage = lazy(() => import('./pages/WorkspaceMdPage').then((m) => ({ default: m.WorkspaceMdPage })))
const WikiPage = lazy(() => import('./pages/WikiPage').then((m) => ({ default: m.WikiPage })))
const GovernanceAuditPage = lazy(() => import('./pages/GovernanceAuditPage').then((m) => ({ default: m.GovernanceAuditPage })))
const GovernanceConnectorsPage = lazy(() => import('./pages/GovernanceConnectorsPage').then((m) => ({ default: m.GovernanceConnectorsPage })))
const RoadmapSectionPage = lazy(() => import('./pages/RoadmapSectionPage').then((m) => ({ default: m.RoadmapSectionPage })))
const FeatureShowcaseDemoPage = lazy(() => import('./pages/FeatureShowcaseDemoPage').then((m) => ({ default: m.FeatureShowcaseDemoPage })))
const VirtualCameraStudioPage = lazy(() =>
  import('./pages/VirtualCameraStudioPage').then((m) => ({ default: m.VirtualCameraStudioPage })),
)
const BlogPage = lazy(() => import('./pages/BlogPage').then((m) => ({ default: m.BlogPage })))
const BlogPostPage = lazy(() => import('./pages/BlogPostPage').then((m) => ({ default: m.BlogPostPage })))
const StaticEmbedPage = lazy(() => import('./pages/StaticEmbedPage').then((m) => ({ default: m.StaticEmbedPage })))
const LocalSiteRedirect = lazy(() => import('./pages/LocalSiteRedirect').then((m) => ({ default: m.LocalSiteRedirect })))
const SurfaceFeaturesSettingsPage = lazy(() =>
  import('./pages/SurfaceFeaturesSettingsPage').then((m) => ({ default: m.SurfaceFeaturesSettingsPage })),
)

function RouteFallback() {
  return (
    <div style={{ padding: '1.5rem', maxWidth: '36rem' }}>
      <StatePanel
        variant="loading"
        title="Loading this area"
        description="Opening charts, plan, boards, or wizard — your place in the workspace is preserved."
      />
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter basename="/studio">
      <StudioBundleWatcher />
      <StudioCommandBarProvider>
      <MainContentInertProvider>
      <NavModeProvider>
        <StudioNavigationTrailProvider>
        <WorkspaceProvider>
          <DocsHealthLiveProvider>
          <ForgesdlcBlogProvider>
          <ShellChromeProvider>
          <OverviewTelemetryProvider>
          <ConditionalDocsHealthSummary>
          <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<Layout />}>
              <Route index element={<Navigate to="/requirements" replace />} />
              <Route path="requirements" element={lensesClearUiEnabled() ? <RequirementsFlowPage /> : <RequirementsPage />} />
              <Route path="requirements/:id" element={lensesClearUiEnabled() ? <RequirementWorkspace /> : <RequirementPage />} />
              <Route path="requirements/:id/:section" element={lensesClearUiEnabled() ? <RequirementWorkspace /> : <RequirementPage />} />
              <Route path="agents" element={lensesClearUiEnabled() ? <AgentsProcessPage /> : <AgentsPage />} />
              <Route path="repos" element={lensesClearUiEnabled() ? <ReposPage /> : <ProjectsPage />} />
              <Route path="repos/:name" element={lensesClearUiEnabled() ? <RepoDetailPage /> : <ProjectDetailPage />} />
              <Route path="ship" element={lensesClearUiEnabled() ? <Navigate to="/ship/environments" replace /> : <ShipPage />} />
              <Route path="ship/:panel" element={lensesClearUiEnabled() ? <ClearShipPage /> : <ShipPage />} />
              <Route path="today" element={<TodaySquarePage />} />
              <Route path="overview/charts" element={<OverviewChartsPage />} />
              <Route path="projects" element={<Navigate to="/repos" replace />} />
              <Route path="projects/:name" element={<ProjectNameRedirect />} />
              <Route path="projects/:name/charts" element={<ProjectChartsPage />} />
            <Route path="projects/:name/strategy" element={<ProjectStrategyPage />} />
            <Route path="projects/:name/branching" element={<ProjectBranchingPage />} />
            <Route path="projects/:name/forge-run" element={<ProjectForgeRunPage />} />
            <Route path="projects/:name/docs-health/session/:sessionId" element={<ProjectDocsHealthSessionPage />} />
              <Route path="projects/:name/docs-health/master" element={<ProjectDocsHealthMasterPage />} />
              <Route path="projects/:name/docs-health" element={<ProjectDocsHealthPage />} />
              <Route path="search" element={<SearchPage />} />
              <Route path="chat" element={<ChatPage />} />
              <Route path="settings/llm" element={lensesClearUiEnabled() ? <SettingsLayout section="models"><LlmSettingsPage /></SettingsLayout> : <LlmSettingsPage />} />
              <Route path="settings/models" element={lensesClearUiEnabled() ? <SettingsLayout section="models"><LlmSettingsPage /></SettingsLayout> : <LlmSettingsPage />} />
              <Route path="settings/fleet" element={lensesClearUiEnabled() ? <SettingsLayout section="fleet"><FleetSettingsPage /></SettingsLayout> : <FleetSettingsPage />} />
              <Route path="settings/features" element={lensesClearUiEnabled() ? <SettingsLayout section="features"><SurfaceFeaturesSettingsPage /></SettingsLayout> : <SurfaceFeaturesSettingsPage />} />
              <Route path="settings/setup" element={lensesClearUiEnabled() ? <SettingsLayout section="setup"><SetupPage /></SettingsLayout> : <SetupPage />} />
              <Route path="settings/ux-insights" element={<UxInsightsPage />} />
              <Route path="settings/agent-runtime" element={<Navigate to="/agents" replace />} />
              <Route path="governance/connectors" element={<GovernanceConnectorsPage />} />
              <Route path="governance/audit" element={<GovernanceAuditPage />} />
              <Route path="toolset" element={<ToolsetPage />} />
              <Route path="toolset/:name" element={<ToolsetRunPage />} />
              <Route path="websites" element={<WebsitesPage />} />
              <Route path="workspace-sync" element={<WorkspaceSyncPage />} />
              <Route path="websites/browse/:site/*" element={<WebsitesBrowsePage />} />
              <Route path="wbs" element={<WbsPage />} />
              <Route path="wbs/view" element={<WbsViewPage />} />
              <Route path="plan" element={<PlanRoute />} />
              <Route path="plan/matrix" element={<PlanMatrixPage />} />
              <Route path="timeline" element={<TimelinePage />} />
              <Route path="board" element={<BoardHubPage />} />
              <Route path="board/:id" element={<BoardEditorPage />} />
              <Route path="tutorials" element={<TutorialsPage />} />
              <Route path="view/docs/*" element={<StaticEmbedPage />} />
              <Route path="view/local-site/*" element={<LocalSiteRedirect />} />
              <Route path="blog" element={<BlogPage />} />
              <Route path="blog/post/:slug" element={<BlogPostPage />} />
              <Route path="doc-management" element={<DocManagementHubPage />} />
              <Route path="doc-management/session/:sessionId" element={<DocManagementSessionPage />} />
              <Route path="workspace-md" element={<WorkspaceMdPage />} />
              <Route path="workspace-md/view" element={<WorkspaceMdPage />} />
              <Route path="wiki" element={<WikiPage />} />
              <Route path="knowledge/methodology/evidence" element={<MethodologyEvidenceRegistryPage />} />
              <Route path="knowledge/methodology/decisions" element={<MethodologyDecisionsRegistryPage />} />
              <Route path="knowledge/methodology/record/:entityId" element={<MethodologyGraphRecordPage />} />
              <Route path="knowledge/methodology/readiness" element={<MethodologyReadinessPage />} />
              <Route path="knowledge/agentic-bridge" element={<AgenticBridgePage />} />
              <Route path="foundry" element={<FoundryPage />} />
              <Route path="foundry/runs/:runId" element={<FoundryRunPage />} />
              <Route path="deploy" element={<Navigate to="/ship?panel=pipeline" replace />} />
              <Route path="flows" element={<Navigate to="/ship?panel=flows" replace />} />
              <Route path="flows/:flowId" element={<FlowScriptPage />} />
              <Route path="rollouts/:jobId" element={<RolloutProgressPage />} />
              <Route path="environments" element={<Navigate to="/ship" replace />} />
              <Route path="labs/virtual-camera" element={<VirtualCameraStudioPage />} />
              <Route path="autonomy-maturity" element={<AutonomyMaturityPage />} />
              <Route path="projects/:name/autonomy-maturity" element={<ProjectAutonomyMaturityPage />} />
              <Route path="roadmap-section" element={<RoadmapSectionPage />} />
              <Route path="feature-showcase" element={<FeatureShowcaseDemoPage />} />
              {/* Blueprints Wizard: hub is primary UX; `session/:sessionId` is a probe/deep-link surface
                  (see `probeKind` on `SR.blueprintsWizardSession` in studioRouteRegistry). Keep both routes
                  registered for E2E and API debugging—framed empty/error states live in the session page. */}
              {blueprintsWizardFeatureEnabled() ? (
                <Route path="blueprints/wizard" element={<BlueprintsWizardLayout />}>
                  <Route index element={<BlueprintsWizardHub />} />
                  <Route path="session/:sessionId" element={<BlueprintsWizardSessionPage />} />
                </Route>
              ) : null}
              <Route path="wizards" element={<LeaveToSetupWizards />} />
              <Route path="wizards/*" element={<LeaveToSetupWizards />} />
              <Route path="*" element={<Navigate to="/requirements" replace />} />
            </Route>
          </Routes>
          </Suspense>
          </ConditionalDocsHealthSummary>
          </OverviewTelemetryProvider>
          </ShellChromeProvider>
          </ForgesdlcBlogProvider>
          </DocsHealthLiveProvider>
        </WorkspaceProvider>
        </StudioNavigationTrailProvider>
      </NavModeProvider>
      </MainContentInertProvider>
      </StudioCommandBarProvider>
    </BrowserRouter>
  )
}
