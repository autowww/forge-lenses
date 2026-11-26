# 06 — Implementation handoff

## 1. Delivery intent

This refactor changes the **shell, command placement, page composition, and responsive behavior** while preserving existing route contracts and backend capabilities. It should be delivered behind a feature flag, screen by screen, with both visual and workflow regression checks.

The coding agent must first inspect the real repository because the supplied prep archive contains a navigation snapshot rather than the current source tree. File paths below are based on the supplied baseline and must be confirmed before editing.

## 2. Architecture principles

### Separate four concerns

1. **Route IA:** which route belongs to which section.
2. **Command definition:** label, icon token, handler/route, shortcut, priority, availability, telemetry ID.
3. **Command placement:** ribbon group, local toolbar, selection toolbar, menu, or drawer.
4. **Page content:** data, states, collection/canvas behavior, and task-specific controls.

Do not make page components import a large shell-specific object and manually render pieces of it. Resolve route context in one place and expose a small typed view model.

### One command identity

A command gets one stable ID and may be invoked from more than one **adaptive representation**—for example the expanded ribbon and its narrow-screen overflow—but it must not appear simultaneously in the ribbon and page header.

```ts
export type StudioCommandId =
  | 'workspace.refreshScan'
  | 'work.openToday'
  | 'work.openPlan'
  | 'work.openBoards'
  | 'view.toggleDensity'
  | 'assist.openCopilot'
```

The ID is shared by:

- rendering;
- enablement and visibility rules;
- keyboard/palette registration;
- analytics;
- test selectors;
- copy/tooltip lookup.

### Route changes are links

Commands whose only behavior is navigation render as links or router links. Do not convert every destination to a button with an imperative `navigate()` callback. This preserves expected link behavior, open-in-new-tab behavior where appropriate, and semantic navigation.

## 3. Proposed component tree

```text
StudioShell
├─ SkipLinks
├─ StudioAppBar
│  ├─ FileMenu
│  ├─ HistoryControls
│  ├─ WorkspaceSwitcher
│  ├─ GlobalCommandSearch
│  ├─ WorkspaceHealthTrigger
│  ├─ NotificationsTrigger
│  ├─ CopilotTrigger
│  └─ AccountMenu
├─ StudioRibbon
│  ├─ SectionNavigation
│  ├─ RibbonPanel
│  │  ├─ RibbonGroup[]
│  │  │  ├─ RibbonCommand[]
│  │  │  ├─ RibbonMenuCommand
│  │  │  ├─ RibbonSplitCommand
│  │  │  └─ RibbonControl (scope/density where justified)
│  │  └─ RibbonOverflow
│  └─ RibbonCollapseControl
├─ StudioContextLine
│  ├─ Breadcrumb
│  ├─ ActiveScope
│  ├─ FreshnessStatus
│  └─ PageState
├─ StudioWorkspace
│  ├─ NavigationPane (optional)
│  ├─ MainRouteOutlet
│  │  ├─ PageHeader
│  │  ├─ LocalToolbar (optional)
│  │  ├─ PrimarySurface
│  │  └─ PageSections
│  └─ AuxiliarySurfaceHost
│     ├─ DetailsDrawer
│     ├─ EvidenceDrawer
│     └─ CopilotDrawer
└─ ToastRegion
```

### Core component contracts

#### `StudioRibbon`

```ts
type StudioRibbonProps = {
  section: StudioSectionId
  routeId: StudioRouteId
  mode: 'expanded' | 'collapsed' | 'compact'
  groups: ResolvedRibbonGroup[]
  onModeChange(mode: 'expanded' | 'collapsed'): void
}
```

Responsibilities:

- render section navigation and resolved command groups;
- preserve focus while groups move into overflow;
- remember explicit expanded/collapsed preference;
- never decide business enablement itself;
- expose a stable landmark label: `Commands for {section or context}`.

#### `RibbonGroup`

```ts
type RibbonGroupProps = {
  id: string
  label: string
  commands: ResolvedRibbonCommand[]
  priority: number
  compactBehavior: 'keep' | 'menu' | 'overflow'
}
```

Responsibilities:

- logical and visual grouping;
- labelled toolbar semantics;
- internal keyboard model;
- one group overflow when commands cannot fit;
- no wrapping.

#### `RibbonCommand`

```ts
type ResolvedRibbonCommand = {
  id: StudioCommandId
  label: string
  shortLabel?: string
  icon?: StudioIconToken
  kind: 'route' | 'action' | 'toggle' | 'menu' | 'select'
  href?: string
  selected?: boolean
  disabled?: boolean
  disabledReason?: string
  busy?: boolean
  shortcut?: string
  telemetryId: string
  testId: string
}
```

Responsibilities:

- render correct semantic element;
- provide label at all desktop sizes and accessible name at every size;
- communicate selected, busy, disabled, and menu-expanded states;
- invoke the command registry rather than duplicate handlers.

#### `AuxiliarySurfaceHost`

```ts
type AuxiliarySurface =
  | { type: 'none' }
  | { type: 'details'; entity: EntityRef }
  | { type: 'evidence'; entity: EntityRef }
  | { type: 'copilot'; context?: CopilotContext }
```

A single state owner enforces mutual exclusion below 1920 px. Pages request a surface; they do not directly mount permanent right columns.

## 4. State ownership

| State | Owner | Persistence |
|---|---|---|
| Active route/section | router + route registry | URL |
| Work planning scope (`repo`, `wbs_p`, `roadmap_p`, `id`) | existing scope utility | URL; preserve on route changes |
| Active project | existing project/scope store | existing product policy |
| Ribbon expanded/collapsed | shell preference hook | local storage/user preference |
| Density | View preference | local storage/user preference |
| Open auxiliary surface | shell UI state | session only; URL only for deep-linked entities if already supported |
| Local filters/sort | page/collection state | URL where shareable; otherwise session |
| Selected row/item | page selection model | URL only when existing deep links support it |
| Form draft | page form state | existing data policy; warn before loss |
| Scan/loading/freshness | data query layer | source of truth, never shell mock data |

### Scope preservation

Reuse `mergePlanningScopeIntoTo` or its current equivalent when resolving Work route commands. Add tests proving that all Work commands preserve every supported scope parameter and unrelated parameters according to current policy.

## 5. Route registry and command resolution

Create or extend a route registry that gives each route a stable identity:

```ts
export type StudioRouteMeta = {
  id: StudioRouteId
  match: RouteMatcher
  section: StudioSectionId | 'context'
  pageTitle: string
  h1: string
  ribbonMode?: RibbonModeId
  navigationPane?: NavigationPaneId
  suppressGlobalCopilot?: boolean
  preservePlanningScope?: boolean
}
```

Resolution flow:

```text
location + feature flags + permissions + current scope
  → route meta
  → section ribbon definition
  → contextual additions/replacements
  → command enablement/visibility
  → responsive priority/overflow
  → resolved ribbon view model
```

Do not infer active section from visible copy. Use route IDs or matchers.

## 6. Page-header contract

Introduce one shared page header primitive and migrate pages to it:

```ts
type StudioPageHeaderProps = {
  title: string
  outcome?: string
  scope?: ReactNode
  freshness?: FreshnessState
  status?: PageStatus
  primaryAction?: ReactNode // only when not represented in ribbon
  secondaryActions?: ReactNode // page-owned only; normally max two
}
```

Rules enforced by lint/test where practical:

- one H1;
- H1 equals route metadata;
- no generic `Studio` route heading;
- no duplicate command IDs in the visible ribbon and page header;
- one primary action;
- status/freshness use shared primitives.

## 7. Proposed source layout

Confirm the repository conventions, then use an equivalent separation:

```text
lenses-enterprise/src/
├─ shell/
│  ├─ StudioShell.tsx
│  ├─ StudioAppBar.tsx
│  ├─ StudioRibbon.tsx
│  ├─ RibbonGroup.tsx
│  ├─ RibbonCommand.tsx
│  ├─ RibbonOverflow.tsx
│  ├─ StudioContextLine.tsx
│  ├─ AuxiliarySurfaceHost.tsx
│  ├─ NavigationPane.tsx
│  └─ shell.types.ts
├─ commands/
│  ├─ studioCommandRegistry.ts
│  ├─ resolveStudioCommands.ts
│  ├─ commandAvailability.ts
│  └─ commandTelemetry.ts
├─ nav/
│  ├─ navigationConfig.ts
│  ├─ ribbonConfig.ts
│  ├─ studioRouteRegistry.ts
│  └─ routeMeta.ts
├─ components/
│  ├─ StudioPageHeader.tsx
│  ├─ FreshnessStatus.tsx
│  ├─ StatusBadge.tsx
│  ├─ LocalToolbar.tsx
│  ├─ EmptyState.tsx
│  └─ ResponsiveDataView.tsx
├─ pages/…
├─ styles/
│  ├─ enterprise-shell.css
│  ├─ studio-ribbon.css
│  ├─ studio-workspace.css
│  └─ studio-responsive.css
└─ tests/…
```

This is a target organization, not permission to reorganize unrelated code. Prefer incremental extraction over a broad repository move.

## 8. Files to inspect and likely modify

Based on the supplied snapshot, inspect in this order:

1. `lenses-enterprise/src/components/Layout.tsx` or current shell root.
2. `lenses-enterprise/src/components/TopNavigation.tsx`.
3. `lenses-enterprise/src/components/SectionSidebar.tsx`.
4. `lenses-enterprise/src/nav/navigationConfig.ts`.
5. `lenses-enterprise/src/nav/studioRouteRegistry.ts`.
6. `lenses-enterprise/src/nav/studioVisibleCopy.ts`.
7. `lenses-enterprise/src/lib/planningClusterScope.ts`.
8. `lenses-enterprise/src/components/WindowChrome.tsx` for Electron height/drag regions.
9. `lenses-enterprise/src/enterprise-shell.css` and adjacent shell styles.
10. Route definitions/App router.
11. The 15 captured page components and their current page-level action rows.
12. Copilot rail/drawer component and provider/context state.
13. Existing feature-flag helpers and UX capture/Playwright harness.

Search before editing for every existing test ID, route string, query-parameter helper, and feature flag used by these surfaces.

## 9. Feature flags

Use explicit flags rather than one irreversible cutover:

| Flag | Purpose | Default during rollout |
|---|---|---|
| `LENSES_RIBBON_NAV` | New app bar/section/ribbon shell | off, then internal on |
| `LENSES_AUX_DRAWERS` | Replace persistent context/Copilot rails with host-managed drawers | off until shell pilot stable |
| `LENSES_HOME_DECISION_DASHBOARD` | Decomposed Home layout | off |
| `LENSES_COLLECTION_TABLES` | Projects/Sites default table views | off |
| `LENSES_SETTINGS_WORKSPACES` | AI Setup/Fleet staged layouts | off |

Do not branch data fetching twice. Flags should choose composition/rendering around shared data hooks.

### Flag removal criterion

Remove legacy shell code only after:

- all canonical routes pass automated and manual gates;
- telemetry shows no material increase in failed navigation or task abandonment;
- saved links and scope query parameters are unchanged;
- at least one release cycle has run with the new shell enabled for the target audience;
- the rollback window has closed.

## 10. Rollout phases

### Phase 0 — Measurement and contracts

**Changes**

- Add stable route IDs and correct H1 metadata.
- Instrument current shell width, page height, route transitions, command use, drawer use, and task success proxies.
- Add screenshot baselines for the 15 canonical routes at 1440×900 plus responsive samples.
- Add duplicate-command detection in development/test.

**Exit criteria**

- Every captured route has a unique route ID and correct visible H1.
- Existing scope/deep-link tests are green.
- Baseline metrics and screenshots are stored.

### Phase 1 — Shell and Work pilot

**Changes**

- Introduce app bar, section navigation, ribbon, context line, and shell tokens behind `LENSES_RIBBON_NAV`.
- Pilot Work Summary, Boards, Timeline, Matrix.
- Remove Work duplicate sidebar and in-page route strips in the flagged experience.
- Copilot remains available from app bar/ribbon; use drawer host behind its own flag.

**Exit criteria**

- Work views are reachable in one section interaction.
- Scope query parameters survive every Work navigation path.
- Timeline/matrix receive the target width and appear in the first viewport.
- Keyboard and overflow tests pass at all target widths.

### Phase 2 — Home, Projects, and global surfaces

**Changes**

- Decompose Home into attention/confidence dashboard.
- Migrate Projects to table-first collection with preview drawer.
- Consolidate global search and command entry.
- Convert Copilot dedicated route to page-owned three-region layout and suppress global Copilot drawer there.

**Exit criteria**

- Home default document height is within the agreed target and has one primary job.
- Project lookup, filtering, selection, and active-project change are tested.
- Search has one query source and retains result context.
- No duplicate chat surfaces on `/chat`.

### Phase 3 — Knowledge and Publish

**Changes**

- Add contextual navigation panes only for real document/evidence hierarchy.
- Migrate Evidence, Tutorials, Sites, and Doc management.
- Table-first Sites and governed session workspace.

**Exit criteria**

- Evidence metrics and graph/list are source-specific and accessible.
- Tutorials loading/error/empty states are useful.
- Site readiness/freshness is scannable without opening each card.
- Doc sessions expose stage, owner, blockers, age, and next action.

### Phase 4 — Setup, diagnostics, and responsive completion

**Changes**

- AI Setup staged tabs/steps with sticky save state.
- Fleet server operations table and connection diagnostics.
- UX diagnostics dashboard with destructive actions separated.
- Complete tablet/mobile adaptations, accessibility remediation, telemetry review.

**Exit criteria**

- Unsaved-change handling works across routes and drawers.
- Setup can be completed keyboard-only.
- Credentials are never echoed or leaked in logs/telemetry.
- All release gates in `implementation/acceptance-checklist.md` pass.

### Phase 5 — Cutover and cleanup

- Default flags on.
- Run a monitored release and retain rollback.
- Delete obsolete sidebar/nav/action-row code after the rollback window.
- Remove temporary dual-render tests and flags.
- Update operator documentation and screenshots.

## 11. Page migration pattern

For each route:

1. Capture current commands, states, query parameters, data hooks, and tests.
2. Assign each command to global, ribbon, page header, local toolbar, selection toolbar, row/item, drawer, or menu.
3. Register stable command IDs and route metadata.
4. Replace generic H1 with page H1/outcome/context line.
5. Remove duplicated global KPIs and navigation.
6. Recompose the main surface around the page’s primary job.
7. Implement loading/empty/partial/stale/error/success states.
8. Add responsive behavior and accessibility alternative for two-dimensional visualization.
9. Run functional, keyboard, accessibility, screenshot, and deep-link tests.
10. Compare task metrics and screenshot geometry before enabling the route.

## 12. Testing strategy

### Unit tests

- route → section/ribbon mode resolution;
- feature-flag and permission visibility;
- command ordering and overflow priority;
- command disabled reasons;
- planning-scope preservation;
- auxiliary-surface mutual exclusion;
- page header/H1 metadata;
- freshness formatting and state transitions.

### Component tests

- ribbon keyboard behavior;
- section links and current state;
- command menus/split buttons;
- collapsed/expanded persistence;
- responsive overflow without duplicate commands;
- drawer focus return and unsaved content preservation;
- page header primary-action budget;
- collection filter and selection behavior.

### Integration / Playwright tests

Canonical flows:

1. Home attention item → relevant project/work/evidence route.
2. Work Summary → Boards → Timeline → Matrix with scope preserved.
3. Project search/filter → preview → explicit active-project selection.
4. Global search → facet → result preview → open/ask.
5. Copilot new thread → source context → provider state → return to thread.
6. AI Setup source → model discovery → routing → test → save/reload.
7. Fleet add/test/discover server without leaking bearer token.
8. Evidence filter → select node/row → evidence details → source.
9. Sites filter → preview → open details/readiness.
10. Doc management create session → progress/blocked state → approval/promotion path where supported.

Viewport suite:

- 1920×1080;
- 1440×900;
- 1280×800;
- 1024×768;
- 768×1024;
- 390×844;
- 200% browser zoom at desktop width.

### Visual assertions

Prefer geometry and semantic assertions over brittle pixel-only comparisons:

- no permanent `context rail` or `copilot rail` at 1440 default state;
- main surface minimum width;
- route H1 above fold;
- timeline/matrix canvas top position;
- Home page-height target;
- no horizontal document overflow;
- visible primary action count;
- active section and breadcrumb consistency.

Keep screenshot comparison for large visual regressions, but allow dynamic data regions to mask values rather than entire components.

### Accessibility tests

Automated scans are necessary but insufficient. Add manual scripts for:

- section/ribbon traversal;
- overflow menu focus;
- route focus handoff;
- modal and nonmodal drawer behavior;
- grid and table alternatives;
- live status/saving announcements;
- 200% zoom/reflow;
- screen-reader reading order on Home, Timeline, AI Setup, and Copilot.

## 13. Telemetry and success measures

Use privacy-respecting, stable events; do not record query text, prompts, credentials, repository secrets, or document content.

| Measure | Intended signal |
|---|---|
| `studio_route_opened` with route ID and entry surface | navigation discoverability |
| `studio_command_invoked` with command ID and surface | command placement effectiveness |
| `studio_ribbon_overflow_opened` | whether high-value commands are being hidden |
| `studio_aux_surface_opened/closed/replaced` | pane utility and conflicts |
| `studio_scope_changed` with source surface, no sensitive value | scope clarity |
| `studio_task_completed` for defined flows | outcome success |
| `studio_error_exposed` with typed error class | reliability |
| route dwell plus return/back patterns | possible dead ends, interpreted cautiously |

Initial experience targets to validate rather than hard-code as truth:

- reduce median navigation interactions between Work views;
- materially reduce overflow use for top Work commands at 1440;
- increase first-viewport exposure of primary canvases;
- reduce abandoned setup sessions;
- avoid an increase in failed deep links or scope loss;
- reduce Home scroll depth needed to reach actionable content.

## 14. Regression risks and mitigations

| Risk | Failure mode | Mitigation |
|---|---|---|
| Route semantics changed | bookmarks/open-in-new-tab break | render route commands as links; preserve paths and query helpers |
| Scope loss | Work view changes reset project/backlog | central scoped-link resolver plus exhaustive parameter tests |
| Ribbon becomes a second sidebar | too many destinations, no command hierarchy | 3–5 groups, priority budget, contextual modes, placement audit |
| Vertical-space regression | ribbon pushes content down | 100 px maximum expanded shell; collapse; geometry tests |
| Responsive duplicate/vanishing commands | a command appears twice or is unreachable | one command registry and deterministic overflow resolver |
| Focus loss during overflow | keyboard user loses position after resize | preserve command key/focus and move it to equivalent representation |
| Copilot context loss | closing/replacing drawer drops draft | state outside drawer mount; confirm only when data loss is real |
| Page actions diverge | old action row remains | development duplicate-command assertion and migration checklist |
| Legacy sidebar dependencies | pages rely on sidebar state | inventory behavior before removal; replace with explicit page/nav state |
| Electron chrome conflict | drag region captures ribbon input | test drag/no-drag CSS and window controls on each platform |
| Dynamic flags change command positions | muscle memory degrades | stable group/order; unavailable commands hidden only when truly irrelevant |
| Settings mutation risk | changed routing/server config without clarity | staged draft, diff/validation, explicit save, rollback where supported |
| Performance | shell rerenders on every page query update | memoized resolved config; lazy-load drawers/heavy visualizations |

## 15. Definition of done

A route is not migrated merely because the new ribbon is visible. It is done only when:

- route identity, outcome, scope, freshness, and state are explicit;
- command placement has no simultaneous duplicates;
- primary content is reorganized around one job;
- deep links, scope, and permissions behave as before;
- all standard states are implemented truthfully;
- keyboard, screen-reader, zoom, and responsive paths pass;
- geometry targets pass at canonical viewports;
- relevant telemetry is emitted without sensitive content;
- old shell/page controls for that route are removed under the flag;
- tests document the intended behavior rather than current markup alone.
