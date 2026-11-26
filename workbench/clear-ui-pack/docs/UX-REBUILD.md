# Rebuilding Lenses around the next useful action

## Basis and scope

The uploaded README identifies `json/lenses/lenses-studio.to-be.json` as the destination. The current inventory contains 64 registered screens; the destination describes seven screen types. The August screenshots show an earlier interface, so they were used as historical evidence of navigation and density issues, not as screenshots of the current Studio 1.0.109 runtime. The attachment does not contain the current React application or API.

The redesign preserves the destination's four primary objects and execution boundaries. It changes visible labels for clarity, consolidates local navigation, and removes competing controls from the default view. Backend route and slot identifiers can remain stable.

## Information architecture

| Primary destination | User's question | Main surface |
|---|---|---|
| Requirements | What needs my attention, and what happens next? | Five-stage flow; optional repository/agent swimlanes and list |
| Agents | What is running, what happened, and where do I intervene? | Connected process map across People / Agents / Workcells; optional runs |
| Repos | What is the code context, and is it ready for work? | Repositories with working-tree status and requirements |
| Ship | Where can this land, and what happened to the release? | Environments, pipeline, flows |
| Settings | How is the workspace configured? | Model defaults, Fleet connection, optional features, setup |

The default landing page is Requirements. Do not introduce an additional Home dashboard or an overview of metrics before the operator can open the work.

## Requirement sections and stable IDs

| Supplied contract slot | Visible label | Prototype route | Job |
|---|---|---|---|
| `requirement.spec` | Define | `/requirements/:id/overview` | Outcome, scope, acceptance criteria, owner |
| `requirement.breakdown` | Plan | `/requirements/:id/plan` | Stories, tasks, plan approval |
| `requirement.agent` | Build | `/requirements/:id/agent` | Run, verdict, blockers, Element handoff |
| `requirement.evidence` | Review | `/requirements/:id/evidence` | Tests, both wiki views, audit record |
| `requirement.ship` | Release | `/requirements/:id/release` | Target environment, approval, rollout |

Define, Plan, Build, Review, and Release are presentation labels for the existing record sections. Preserve OpenSpec identity, ForgeRecordWorkspace/Frw identity, and service contracts internally. Keep Ask contextual to a requirement; in the prototype it saves a note. In production it must either show the actual grounded response or clearly show pending/error state.

## Primary journey

1. Follow the requirement flow from Define to Release, or choose Needs you. Group into swimlanes only when it helps compare repositories or agent ownership.
2. Open a named requirement. Read its outcome and the next-step banner.
3. Review and approve the plan. The confirmation shows the scope and the next action.
4. Assign the work to an agent. Check repository readiness before dispatch.
5. Follow the workcell result. Inspect blockers when present.
6. Review the evidence against the accepted criteria. Refresh stale documentation where necessary.
7. Prepare the release with an explicit environment and flow. Review the target before approval.
8. Follow the linked rollout. Keep the requirement, run, approvals, evidence, and release connected.

The prototype also covers a blocked test, stale documentation, a dirty repository, an unlinked run, and an empty search. These are actions in context, not new global navigation areas.

## Screen structure

- A 184px desktop and tablet navigation area. Four primary destinations, Settings and Guide below.
- A 56px top bar with location, global search, theme, and profile/guide access.
- A restrained page header: title, one line of context, one primary action when applicable.
- Lists use table semantics and explicit links. No clickable whole-row traps around nested actions.
- A requirement's primary CTA follows its state. Its section navigation remains stable as state changes.
- Supporting information uses disclosures or a focused dialog. There is no permanent right sidebar.
- Non-spec blockers retain their own identity. A dirty working tree is a workspace issue linked to a repository, not a fabricated requirement.
- Main filters expose All, Needs you, In progress, Shipped. Repository filtering, Repository/Agent swimlanes, and List remain secondary. No swimlanes are selected initially, so the work fits into one compact flow.

## Flow and process interaction

Requirements use five columns: Define (draft), Plan (planning and awaiting approval), Build (ready, running, blocked), Review (evidence review), Release (ready or delivered). Cards remain in their authoritative stage; there is no drag-to-approve shortcut. Titles open a quick inspection dialog. A stage header opens its filtered queue. Card actions reuse the existing state transition handlers. Repository and Agent swimlanes are optional and collapsible; None is the compact default.

Agents uses three responsibility rows, aligned to the same five phases. People define the outcome and approve the plan, evidence, and release. Planner, Builder, and Reviewer prepare and verify work. Workcells execute code and releases. Directed arrows show handoffs; the dashed return path shows failed verification returning to Builder. A selected step exposes its requirement queue, purpose, and output in two columns below the map. The Trace selector narrows the map to one requirement, marking the current step and showing prior/next steps. If that requirement progresses, the inspector follows its new current step. A user can still inspect any other step.

The fixture infers a single current process node from requirement status and documentation freshness. Past-step coloring is an illustration of the standard path, not an event-history ledger. Production must use authoritative stage/event records, including skipped, parallel, cancelled, retried, and failed operations. Preserve process ownership and evidence links; do not derive execution success from the drawn topology.

Focus hides the application shell for map work; Exit focus or Escape restores it. Use a 340px-high three-lane process canvas, large phase labels, compact cards, and full available width. Do not repeat record tabs below the requirement lifecycle. Avoid permanent detail rails and decorative empty summary tiles. See `flow-map.json` for explicit statuses, nodes and edges.

## Visual system

CSS variables in `dist/styles.css` and compact layout rules in `dist/flow-ui.css` are the implementation source of truth. The source contract's navy text, pale neutral canvas, white surfaces, and amber family are preserved; the light accent is slightly deepened to `#a34c0a`. There are only light and dark modes.

| Role | Light | Dark |
|---|---|---|
| Canvas | `#f8fafc` | `#070b12` |
| Surface | `#ffffff` | `#111827` |
| Primary text | `#0b1220` | `#f8fafc` |
| Secondary text | `#526173` | `#b6c0cf` |
| Main action | `#a34c0a` | `#fbbf24` |
| Border | `#dce2e8` | `#303d50` |

Use amber for actions and attention, green for completed checks, red for blockers, blue for active work, purple for ready-to-release. Every state is also written as text. Avoid gradients, oversized hero cards, ornamental diagrams, floating AI launchers, and large blocks of operational metadata.

Base type is 16px system sans. Page titles are 27–30px; regular controls and row titles are 14px; status/technical metadata is 12–13px. Spacing uses 4, 8, 12, 16, 20, 24, 32, and 40px. Component radii are 6–10px. Dark mode changes token values rather than introducing another navigation style.

## Responsive behavior and accessibility

Above 700px retain the sidebar; reduce its width at 1200px/900px. At 700px and below, use four labelled bottom navigation items. Keep the five-stage flow and process graph horizontally pannable inside their own regions; the page itself must not overflow. List mode converts tabular requirements to stacked rows with visible title, status, and action. Show one requirement section at a time. Keep its section links in one horizontally scrollable strip where necessary.

Use native buttons, links, inputs, select elements, details, and dialogs. Every form control has a label. Current navigation uses `aria-current`; toggle buttons use `aria-pressed`; notices use a live status region. Dialogs trap focus natively, dismiss with Esc, and restore focus. Ctrl/⌘ K opens search. Provide a functional skip link and a visible keyboard focus outline. Honor reduced motion. On production mobile components, aim for 44px interactive targets even where the desktop control is compact.

## Reusable component boundaries

| Prototype responsibility | Suggested React component | Existing integration point from pack |
|---|---|---|
| Application navigation and top bar | `StudioShell`, `PrimaryNav`, `GlobalSearch` | Studio shell |
| Requirements flow | `RequirementsPage`, `RequirementFlow`, `Swimlane`, `PhaseHeader`, `RequirementTable`, `RequirementCard` | `PlanPage.tsx`, `SpecFlowBoard.tsx` |
| Requirement record | `RequirementWorkspace`, `NextAction`, `RequirementLifecycle` | `EpicHubPanel.tsx`, ForgeRecordWorkspace / Frw |
| Overview | `RequirementOverview`, `AcceptanceCriteria` | Spec validation/source model |
| Breakdown | `RequirementPlan`, `StoryGroup`, `PlanApproval` | Existing plan data |
| Agent process and approvals | `AgentProcessMap`, `ProcessStep`, `ProcessQueue`, `AgentRunsPage`, `RequirementRun`, `RunInspector`, `ElementHandoff` | `AgentRuntimeInspectPage.tsx` |
| Repository context | `RepositoriesPage`, `RepositoryDetail` | `ProjectsPage.tsx`, `PortfolioProjectsTable.tsx`, `ProjectDetailPage.tsx` |
| Evidence | `EvidenceReadiness`, `EvidenceRecordDialog` | Dual-wiki and methodology records |
| Shipping | `ShipPage`, `EnvironmentCard`, `PipelineTable`, `ReleaseFlow`, `ReleaseApproval` | `EnvironmentsPage.tsx`, `DeliveryPipelinePage.tsx`, `FlowScriptPage.tsx` |
| Configuration | `SettingsLayout`, `ModelPreferences`, `FleetConnection`, `FeaturePreferences` | LLM, Fleet, SurfaceFeatures settings pages |

The prototype's plain JS render functions illustrate the layout and interaction boundaries. They are not a recommendation to replace the React application's rendering, data fetching, or router.

## Production invariants

1. UI approval is a recorded decision, not proof that execution succeeded. Only authoritative workcell events may mark a run complete or a release delivered.
2. Element commands retain a requirement ID, run ID, correlation ID, and the approved revision. Display delivery failure separately from approval failure. Copying a reply is never represented as sending it.
3. Plan approval binds to a specific immutable plan revision and requirement revision. Editing either invalidates only dependent approval/readiness; previous audit events remain immutable.
4. Evidence binds to the exact run and commit being released. A stale result cannot authorize a newer change.
5. Linking an orphan run changes its association without fabricating a successful result or silently completing a requirement. Validate identity and revision compatibility.
6. Dirty repo, unfinished gate, or stale Studio state prevents affected actions. A reload should restore selection and scroll context.
7. Double clicks, retries, reconnection, or reload must not duplicate execution. Dispatch and release commands need idempotency keys.
8. Read-only users see the same reasoning and evidence with mutation controls disabled and a concise reason.
9. Only server-authorized changes may affect approval policy, feature capability, or deployment. A browser toggle is not authorization.
10. The optional legacy modules remain available through a deliberate contextual/feature-gated entry. Hiding an entry must not delete the route or its data.

## State and recovery behavior

The prototype includes inspectable loading, empty, error, and stale states in the Requirements page through Guide & shortcuts. Apply the same patterns across data-backed pages in production. Loading preserves navigation. Empty gives one useful starting action. Error explains what failed and offers Retry. Stale preserves the last-known information but blocks mutations pending refresh. Retry does not invent success or silently clear saved work.

Production must additionally handle disconnected Fleet, expired credentials, partial evidence, run cancellation, rollout failure/rollback, permission denied, concurrent edits, and unavailable Element. These are specified for the rebuild and are not all simulated here.

## Migration order and acceptance criteria

1. **Shell and tokens:** replace the layered shell; keep old route adapters. Four primary destinations; optional tools not in the default rail. Verify light/dark and 390px/768px/desktop.
2. **Requirements and record:** bind flow and sections to existing objects. Preserve current requirement ID through every tab and deep link. Resolve NextAction from authoritative state, never from a display label.
3. **Actions and evidence:** bind planning, approval, allocation, wiki refresh, run results, and replies. Exercise a complete journey plus stale and blocked cases. No fixture or fake timer reachable in production.
4. **Repos, Agents, Ship:** link all records end to end; preserve source-referenced screens behind the simpler routes. A pipeline row must name its requirement.
5. **Settings and optional surfaces:** separate provider/policy configuration from run operations; expose old optional tools contextually. Verify legacy links and role permissions.

A reviewer must be able to find a waiting approval, identify its blocker, review its evidence, and understand the next action without opening Settings or reading system terminology. A first-time user should reach any primary area in one click and open its record in one further click.

## Prototype simplifications

Plans have a fixed three-story/six-task sample template. Test counts and run logs are illustrative. Sample runs finish on a timer or a refresh action. A sample release completes immediately after confirmation. No real authentication, collaboration, event stream, production API, Git operation, connection validation, or execution exists. Optional historical Gantt/matrix/site/blog/lab modules are inventoried, not recreated. Browser-local timestamps are illustrative. These limitations must not be copied into the production behavior.
