export type LegacyOutcome =
  | { kind: 'redirect'; to: string; target: string }
  | { kind: 'same'; target: string }
  | { kind: 'fold'; target: string; lands: 'P6' | 'P8' | 'P9' }
  | { kind: 'optional' }
  | { kind: 'leave' }

export type LegacyRoute = {
  id: string
  route: string
  sample: string
  outcome: LegacyOutcome
}

/** Screen-map paths that differ from the contract's Settings-slot default. */
export const TARGET_EXCEPTIONS: Readonly<Record<string, string>> = {
  // The contract uses the Settings slot default; the screen map gives Fleet its own path.
  'settings-fleet': '/settings/fleet',
  // The contract uses the Settings slot default; the screen map gives Features its own path.
  'settings-features': '/settings/features',
  // The contract uses the Settings slot default; the screen map sends setup wizards to their own path.
  wizards: '/settings/setup',
}

/** One declared outcome for each legacy route, in contract order. */
export const LEGACY_ROUTES: readonly LegacyRoute[] = [
  { id: 'home', route: '/', sample: '/', outcome: { kind: 'redirect', to: '/requirements', target: '/requirements' } },
  { id: 'spec-board', route: '/plan?tab=spec-board', sample: '/plan?tab=spec-board', outcome: { kind: 'redirect', to: '/requirements', target: '/requirements/:id/overview' } },
  { id: 'plan', route: '/plan', sample: '/plan', outcome: { kind: 'redirect', to: '/requirements', target: '/requirements/:id/plan' } },
  { id: 'plan-today', route: '/plan?tab=today', sample: '/plan?tab=today', outcome: { kind: 'redirect', to: '/requirements', target: '/requirements' } },
  { id: 'today', route: '/today', sample: '/today', outcome: { kind: 'redirect', to: '/requirements', target: '/requirements' } },
  { id: 'plan-story', route: '/plan?tab=story', sample: '/plan?tab=story', outcome: { kind: 'fold', target: '/requirements/:id/plan', lands: 'P6' } },
  { id: 'plan-source', route: '/plan?tab=source', sample: '/plan?tab=source', outcome: { kind: 'fold', target: '/requirements/:id/overview', lands: 'P6' } },
  { id: 'plan-matrix', route: '/plan/matrix', sample: '/plan/matrix', outcome: { kind: 'optional' } },
  { id: 'timeline', route: '/timeline', sample: '/timeline', outcome: { kind: 'optional' } },
  { id: 'wbs', route: '/wbs', sample: '/wbs', outcome: { kind: 'fold', target: '/requirements/:id/plan', lands: 'P6' } },
  { id: 'wbs-view', route: '/wbs/view', sample: '/wbs/view', outcome: { kind: 'fold', target: '/requirements/:id/plan', lands: 'P6' } },
  { id: 'board', route: '/board', sample: '/board', outcome: { kind: 'optional' } },
  { id: 'board-editor', route: '/board/:id', sample: '/board/1', outcome: { kind: 'optional' } },
  { id: 'roadmap-section', route: '/roadmap-section', sample: '/roadmap-section', outcome: { kind: 'optional' } },
  { id: 'projects', route: '/projects', sample: '/projects', outcome: { kind: 'redirect', to: '/repos', target: '/repos' } },
  { id: 'project-detail', route: '/projects/:name', sample: '/projects/alpha', outcome: { kind: 'redirect', to: '/repos/alpha', target: '/repos/:name' } },
  { id: 'project-branching', route: '/projects/:name/branching', sample: '/projects/alpha/branching', outcome: { kind: 'fold', target: '/repos/:name', lands: 'P9' } },
  { id: 'project-forge-run', route: '/projects/:name/forge-run', sample: '/projects/alpha/forge-run', outcome: { kind: 'fold', target: '/agents', lands: 'P8' } },
  { id: 'project-charts', route: '/projects/:name/charts', sample: '/projects/alpha/charts', outcome: { kind: 'optional' } },
  { id: 'project-strategy', route: '/projects/:name/strategy', sample: '/projects/alpha/strategy', outcome: { kind: 'optional' } },
  { id: 'docs-health', route: '/projects/:name/docs-health', sample: '/projects/alpha/docs-health', outcome: { kind: 'fold', target: '/requirements/:id/evidence', lands: 'P6' } },
  { id: 'docs-health-master', route: '/projects/:name/docs-health/master', sample: '/projects/alpha/docs-health/master', outcome: { kind: 'optional' } },
  { id: 'docs-health-session', route: '/projects/:name/docs-health/session/:sessionId', sample: '/projects/alpha/docs-health/session/s1', outcome: { kind: 'fold', target: '/agents', lands: 'P8' } },
  { id: 'project-autonomy', route: '/projects/:name/autonomy-maturity', sample: '/projects/alpha/autonomy-maturity', outcome: { kind: 'optional' } },
  { id: 'environments', route: '/environments', sample: '/environments', outcome: { kind: 'redirect', to: '/ship/environments', target: '/ship/environments' } },
  { id: 'deploy', route: '/deploy', sample: '/deploy', outcome: { kind: 'redirect', to: '/ship/pipeline', target: '/ship/pipeline' } },
  { id: 'flows', route: '/flows', sample: '/flows', outcome: { kind: 'redirect', to: '/ship/flows', target: '/ship/flows' } },
  { id: 'rollout', route: '/rollouts/:jobId', sample: '/rollouts/job-1', outcome: { kind: 'fold', target: '/requirements/:id/release', lands: 'P6' } },
  { id: 'agent-runtime', route: '/settings/agent-runtime', sample: '/settings/agent-runtime', outcome: { kind: 'redirect', to: '/agents', target: '/agents' } },
  { id: 'settings-llm', route: '/settings/llm', sample: '/settings/llm', outcome: { kind: 'redirect', to: '/settings/models', target: '/settings/models' } },
  { id: 'settings-fleet', route: '/settings/fleet', sample: '/settings/fleet', outcome: { kind: 'same', target: '/settings/fleet' } },
  { id: 'settings-features', route: '/settings/features', sample: '/settings/features', outcome: { kind: 'same', target: '/settings/features' } },
  { id: 'agentic-bridge', route: '/knowledge/agentic-bridge', sample: '/knowledge/agentic-bridge', outcome: { kind: 'fold', target: '/agents', lands: 'P8' } },
  { id: 'foundry', route: '/foundry', sample: '/foundry', outcome: { kind: 'fold', target: '/agents', lands: 'P8' } },
  { id: 'foundry-run', route: '/foundry/runs/:runId', sample: '/foundry/runs/run-1', outcome: { kind: 'fold', target: '/requirements/:id/agent', lands: 'P6' } },
  { id: 'chat', route: '/chat', sample: '/chat', outcome: { kind: 'optional' } },
  { id: 'search', route: '/search', sample: '/search', outcome: { kind: 'optional' } },
  { id: 'tutorials', route: '/tutorials', sample: '/tutorials', outcome: { kind: 'optional' } },
  { id: 'docs-embed', route: '/view/docs/*', sample: '/view/docs/index.html', outcome: { kind: 'optional' } },
  { id: 'workspace-md', route: '/workspace-md', sample: '/workspace-md', outcome: { kind: 'fold', target: '/requirements/:id/evidence', lands: 'P6' } },
  { id: 'wiki', route: '/wiki', sample: '/wiki', outcome: { kind: 'optional' } },
  { id: 'methodology-evidence', route: '/knowledge/methodology/evidence', sample: '/knowledge/methodology/evidence', outcome: { kind: 'fold', target: '/requirements/:id/evidence', lands: 'P6' } },
  { id: 'methodology-decisions', route: '/knowledge/methodology/decisions', sample: '/knowledge/methodology/decisions', outcome: { kind: 'optional' } },
  { id: 'methodology-record', route: '/knowledge/methodology/record/:entityId', sample: '/knowledge/methodology/record/e1', outcome: { kind: 'leave' } },
  { id: 'methodology-readiness', route: '/knowledge/methodology/readiness', sample: '/knowledge/methodology/readiness', outcome: { kind: 'optional' } },
  { id: 'blueprints-wizard', route: '/blueprints/wizard', sample: '/blueprints/wizard', outcome: { kind: 'optional' } },
  { id: 'blueprints-wizard-session', route: '/blueprints/wizard/session/:sessionId', sample: '/blueprints/wizard/session/s1', outcome: { kind: 'leave' } },
  { id: 'websites', route: '/websites', sample: '/websites', outcome: { kind: 'optional' } },
  { id: 'websites-browse', route: '/websites/browse/:site/*', sample: '/websites/browse/site/index.html', outcome: { kind: 'optional' } },
  { id: 'blog', route: '/blog', sample: '/blog', outcome: { kind: 'optional' } },
  { id: 'blog-post', route: '/blog/post/:slug', sample: '/blog/post/hello', outcome: { kind: 'optional' } },
  { id: 'doc-management', route: '/doc-management', sample: '/doc-management', outcome: { kind: 'optional' } },
  { id: 'doc-management-session', route: '/doc-management/session/:sessionId', sample: '/doc-management/session/s1', outcome: { kind: 'leave' } },
  { id: 'overview-charts', route: '/overview/charts', sample: '/overview/charts', outcome: { kind: 'optional' } },
  { id: 'ux-insights', route: '/settings/ux-insights', sample: '/settings/ux-insights', outcome: { kind: 'optional' } },
  { id: 'governance-connectors', route: '/governance/connectors', sample: '/governance/connectors', outcome: { kind: 'optional' } },
  { id: 'governance-audit', route: '/governance/audit', sample: '/governance/audit', outcome: { kind: 'optional' } },
  { id: 'toolset', route: '/toolset', sample: '/toolset', outcome: { kind: 'optional' } },
  { id: 'toolset-run', route: '/toolset/:name', sample: '/toolset/alpha', outcome: { kind: 'optional' } },
  { id: 'autonomy', route: '/autonomy-maturity', sample: '/autonomy-maturity', outcome: { kind: 'optional' } },
  { id: 'virtual-camera', route: '/labs/virtual-camera', sample: '/labs/virtual-camera', outcome: { kind: 'optional' } },
  { id: 'feature-showcase', route: '/feature-showcase', sample: '/feature-showcase', outcome: { kind: 'leave' } },
  { id: 'local-site', route: '/view/local-site/*', sample: '/view/local-site/index.html', outcome: { kind: 'leave' } },
  { id: 'wizards', route: '/wizards', sample: '/wizards', outcome: { kind: 'redirect', to: '/settings/setup', target: '/settings/setup' } },
]
