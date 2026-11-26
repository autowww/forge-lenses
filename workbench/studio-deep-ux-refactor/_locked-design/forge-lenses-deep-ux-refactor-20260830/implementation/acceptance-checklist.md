# Forge Lenses Studio ribbon refactor — acceptance checklist

Use this as a release gate, not a retrospective. Mark each item with evidence: test name, screenshot path, telemetry query, or reviewer note. `N/A` requires a reason.

## A. Build and compatibility

- [ ] Production build succeeds with the new shell flags off.
- [ ] Production build succeeds with each new shell flag on in supported combinations.
- [ ] Existing route/deep-link tests pass.
- [ ] Existing data fetching and mutations use the same backend contracts.
- [ ] Existing Electron and browser targets both build.
- [ ] No new console error, uncaught rejection, hydration warning, or React key warning appears on any canonical route.
- [ ] Legacy shell remains a viable rollback until cutover criteria are met.

## B. Route identity and wayfinding

- [ ] Every canonical route has a stable route ID.
- [ ] Every canonical route has exactly one visible H1.
- [ ] The H1 matches the actual page, never generic `Studio`.
- [ ] Document title, H1, active section, and breadcrumb are mutually consistent.
- [ ] Route changes move focus to the page H1/main region without causing scroll traps.
- [ ] Section navigation uses semantic links in a labelled `<nav>`.
- [ ] Current route/section exposes `aria-current="page"` where applicable.
- [ ] Contextual routes—Search, Copilot, AI Setup, Fleet, Diagnostics—show the correct contextual command mode.
- [ ] Back, forward, copied links, refresh, and direct deep links restore the expected route and scope.

## C. Shell geometry

At each viewport, record shell and main geometry.

### 1920×1080

- [ ] Main work surface is at least 1,080 px when optional panes are used.
- [ ] A second inline auxiliary pane appears only after explicit action.
- [ ] Default state still opens no auxiliary pane.

### 1440×900

- [ ] App bar is approximately 44 px.
- [ ] Expanded section strip + command panel is no more than 100 px.
- [ ] Context line is approximately 28–32 px.
- [ ] No generic context rail is present.
- [ ] Copilot is closed and not inline by default.
- [ ] Details/evidence is closed and not inline by default.
- [ ] Main work surface is the dominant horizontal region.
- [ ] No document-level horizontal overflow exists.

### 1280×800

- [ ] Ribbon compacts/overflows rather than wrapping.
- [ ] No permanent auxiliary column squeezes the main surface.
- [ ] Every high-priority command remains visible or reachable through labelled overflow.

### 1024×768 and 768×1024

- [ ] Navigation/details/Copilot use overlays/sheets.
- [ ] The shell does not preserve a squeezed desktop multi-column layout.
- [ ] Tables prioritize essential columns or use structured list rows.
- [ ] Drawers/sheets have clear headings and close behavior.

### 390×844

- [ ] Section switching is available through a labelled menu/selector.
- [ ] One primary command and all secondary commands are reachable.
- [ ] Normal content reflows to one column.
- [ ] Touch targets are at least 44 px.
- [ ] No tiny icon-only ribbon replaces meaningful labels.

## D. Ribbon and command model

- [ ] Command IDs are stable and unique.
- [ ] A command is not simultaneously visible in ribbon and page header/action row.
- [ ] Responsive overflow uses the same command identity and handler.
- [ ] Navigation commands render as links/router links.
- [ ] Command groups have visible and accessible labels.
- [ ] Groups do not wrap.
- [ ] Group and command order remains stable when unrelated flags/permissions change.
- [ ] Destructive commands are separated, explicitly named, and confirmed when not immediately reversible.
- [ ] Disabled commands expose a useful reason or are hidden when entirely irrelevant.
- [ ] Ribbon collapsed/expanded preference restores without layout shift or inaccessible state.
- [ ] `Ctrl/Cmd+K` remains functional.
- [ ] Copilot remains reachable in one action globally and is suppressed as a global surface on `/chat`.

## E. Scope and state preservation

- [ ] Work commands preserve `repo` according to existing policy.
- [ ] Work commands preserve `wbs_p` according to existing policy.
- [ ] Work commands preserve `roadmap_p` according to existing policy.
- [ ] Work commands preserve `id` according to existing policy.
- [ ] Switching Work views does not silently change active project/backlog.
- [ ] Project row selection does not silently set active project.
- [ ] `Set active project` is explicit and testable.
- [ ] Closing/replacing Copilot preserves draft text and selected context.
- [ ] Closing/replacing details preserves unsaved page work.
- [ ] Settings forms warn before real unsaved changes are lost.
- [ ] Density/ribbon preferences are distinct from route and business state.

## F. Auxiliary surfaces

- [ ] One state owner controls navigation, details/evidence, and Copilot surfaces.
- [ ] Below 1920 px, opening Copilot closes details/evidence and vice versa.
- [ ] Pane replacement is announced without excessive live-region noise.
- [ ] Modal drawers trap focus; nonmodal inline panes do not.
- [ ] Opening moves focus to a useful heading/control.
- [ ] Closing returns focus to the invoker.
- [ ] `Esc` closes only the topmost transient surface.
- [ ] Every surface has an accessible name and visible close action.
- [ ] Heavy drawers are lazy-loaded without a visibly unresponsive launcher.

## G. Page-header and content contract

- [ ] Page header has H1, concise outcome, scope, freshness, and truthful state where relevant.
- [ ] There is at most one primary page action.
- [ ] Ribbon commands are not repeated in the page header.
- [ ] Freshness uses a meaningful time/source, not vague `Live` or `Recent`.
- [ ] Partial data identifies unavailable sources/fields.
- [ ] Unknown, zero, not applicable, filtered, and unavailable are distinct.
- [ ] Copy uses concrete, stable verb/object labels.
- [ ] Empty states state what is absent, why it may be expected, and one primary recovery.
- [ ] AI copy identifies grounding/provider limitations and avoids unsupported certainty.

## H. Canonical route checks

### Home `/`

- [ ] Primary job is workspace confidence + attention.
- [ ] No Home shortcut sidebar.
- [ ] No more than four meaningful workspace KPIs.
- [ ] First actionable issue or healthy confirmation appears above y=500 at 1440×900.
- [ ] Default document height is approximately 1,600 px or less unless data expansion is user initiated.
- [ ] Deep repository, standards, sessions, sites, decisions, and diagnostic inventories moved to focused routes.
- [ ] No fabricated urgency when the workspace is healthy.

### Plan summary `/plan`

- [ ] No global repository/site/LOC KPI band.
- [ ] Readiness, milestones, blockers, and dependencies are visible above the fold.
- [ ] Scenario controls appear only when comparison is invoked.
- [ ] Story, Sources, Readiness, Matrix/WBS/Roadmaps remain discoverable through the Work model.
- [ ] Route switches preserve planning scope.

### Boards `/board`

- [ ] Empty state does not use meaningless zero KPI cards.
- [ ] `New board` is the singular primary action when creation is available.
- [ ] Template/import are clear alternatives.
- [ ] Search/filter/sort remain local to the board collection.
- [ ] Access-policy text is secondary and conditional.

### Timeline `/timeline`

- [ ] Timeline/canvas begins above y=350 at 1440×900 in expanded-ribbon mode.
- [ ] Canvas receives at least 1,100 px with optional surfaces closed.
- [ ] Horizontal scrolling is contained within the timeline canvas.
- [ ] Labels remain visible/frozen where technically supported.
- [ ] Selected milestone opens contextual details.
- [ ] Equivalent milestone table/list is available.

### Matrix `/plan/matrix`

- [ ] Grid appears in the first viewport.
- [ ] Headers remain understandable while scrolling.
- [ ] Local filters and density/fit controls affect the grid only.
- [ ] Keyboard grid navigation and an explicit exit path work.
- [ ] Accessible table/list alternative exists.

### Projects `/projects`

- [ ] Table/list is the default.
- [ ] Search, filter, sort, and optional view mode are present.
- [ ] First 10–15 rows are scannable without multiple viewports.
- [ ] Preview/details is contextual.
- [ ] Active project change is explicit.
- [ ] Missing data is shown as unknown, not invented.

### Search `/search`

- [ ] Global and page search share one query state.
- [ ] Facets and active filters are visible.
- [ ] Pre-query state offers recent/suggested searches without content leakage.
- [ ] No-results state offers scope/spelling/filter recovery.
- [ ] Index failure identifies affected source and provides retry/health path.
- [ ] Selection supports preview and existing open/ask actions.

### Copilot `/chat`

- [ ] No global Copilot drawer/rail is mounted on the route.
- [ ] Thread history, conversation, and context/provider state are page owned.
- [ ] Provider/model and grounding state are explicit.
- [ ] Drafts and errors survive reasonable navigation/pane interactions.
- [ ] Citations/source context remain reviewable where supported.

### AI Setup `/settings/llm`

- [ ] Setup is staged into Sources, Models, Defaults, Routing, Diagnostics or an equivalent clear progression.
- [ ] Advanced overrides are progressively disclosed.
- [ ] Current/effective configuration and draft changes are distinguishable.
- [ ] Test/discovery progress and results are explicit.
- [ ] Save scope and unsaved changes are clear.
- [ ] Secrets are masked and excluded from logs/telemetry/snapshots.

### Fleet `/settings/fleet`

- [ ] Servers are scannable in an operational table/list.
- [ ] Add/edit/test/discover flow is clear.
- [ ] Status and last probe/test are visible when sourced.
- [ ] Typed failure and retry are available.
- [ ] Bearer tokens are masked and excluded from logs/telemetry/snapshots.

### Evidence `/knowledge/methodology/evidence`

- [ ] Evidence-specific summary replaces generic workspace KPIs.
- [ ] Registry/graph appears in the first viewport.
- [ ] Filters are local and meaningful.
- [ ] Selected evidence exposes source/provenance and related methodology.
- [ ] Graph has a semantic list/table alternative.

### Tutorials `/tutorials`

- [ ] Above the fold provides a curated learning start.
- [ ] Loading is a stable skeleton/progress state, not a blank box.
- [ ] Failure identifies source and offers retry.
- [ ] Navigation pane exists only for genuine category/document hierarchy.

### Sites `/websites`

- [ ] Table/list default exposes readiness and freshness.
- [ ] Search/filter/sort are available.
- [ ] Preview/details is contextual rather than the repeated sole card action.
- [ ] Readiness is defined and based on real data.
- [ ] Publish route navigation is not duplicated in a sidebar.

### Doc management `/doc-management`

- [ ] Session list exposes stage, age, owner, blockers, and next action when available.
- [ ] Selected session provides source/output/progress/review context.
- [ ] New-session flow validates inputs in stages.
- [ ] Approval/promotion actions reflect actual backend capability and permissions.
- [ ] Archive/destructive actions are separated and confirmed.

### UX diagnostics `/settings/ux-insights`

- [ ] Session/state and key findings are structured above the fold.
- [ ] Navigation/state/error views are clear.
- [ ] Capture/export actions are separated from maintenance/destructive actions.
- [ ] `Clear diagnostic buffer` is specifically named and confirmed.

## I. Loading, empty, partial, stale, error, saving

For every applicable migrated route:

- [ ] Initial/unconfigured state.
- [ ] Loading state aligned to final layout.
- [ ] Empty current-scope state.
- [ ] Empty because filters exclude results state.
- [ ] Partial source/data state.
- [ ] Stale data state with age.
- [ ] Recoverable error with retry.
- [ ] Nonrecoverable/permission state with next path.
- [ ] Saving/queued state prevents accidental duplicate submission.
- [ ] Success confirmation is useful and not permanently noisy.

## J. Keyboard and focus

- [ ] Skip to main content works.
- [ ] Tab order follows visual/task order.
- [ ] Section links work with normal link keyboard behavior.
- [ ] True tablists implement arrow/Home/End and panel relationships.
- [ ] Ribbon groups use one consistent, documented keyboard model.
- [ ] Menus/split buttons open and close predictably.
- [ ] Overflow migration on resize does not lose focus.
- [ ] Timeline, matrix, tables, filters, drawers, dialogs, and Copilot composer are keyboard operable.
- [ ] No keyboard trap exists.
- [ ] Sticky shell does not cover focused controls.
- [ ] Destructive confirmation receives safe initial focus.

## K. Screen reader and visual accessibility

- [ ] Landmark order is logical.
- [ ] Every icon button has an accessible name.
- [ ] Status badges/chips include text meaning.
- [ ] Tables have correct headers and row relationships.
- [ ] Charts/canvases have meaningful text alternatives.
- [ ] Loading, errors, save completion, and pane replacement are announced.
- [ ] Live regions do not announce every minor visual change.
- [ ] Focus indicator is visible on all themes/surfaces.
- [ ] Status is not conveyed by color alone.
- [ ] Text and controls meet the project’s WCAG contrast target.
- [ ] `prefers-reduced-motion` is honored.
- [ ] 200% zoom does not hide or overlap controls.
- [ ] Browser text enlargement does not truncate essential labels.

## L. Performance

- [ ] Shell interaction remains responsive before route data finishes loading.
- [ ] Closed Copilot/details and heavy visualization code are not unnecessarily mounted.
- [ ] Ribbon resolution does not rerender on unrelated high-frequency page state.
- [ ] Large projects/sites/evidence/matrix collections use pagination or virtualization where needed.
- [ ] Route transitions do not cause large cumulative layout shifts in the shell.
- [ ] No material bundle regression is accepted without rationale.

## M. Security and privacy

- [ ] Prompts, search queries, document content, paths considered sensitive, API keys, bearer tokens, and credentials are absent from telemetry.
- [ ] Credentials are absent from DOM snapshots and screenshots wherever masking is expected.
- [ ] Copy support bundle has a documented redaction step.
- [ ] External links are visibly external and use existing safe-link policy.
- [ ] Permission checks remain authoritative; hiding a command is not the only control.
- [ ] AI action copy does not imply an operation occurred before backend confirmation.

## N. Telemetry and rollout

- [ ] Route-opened event uses stable route ID and entry surface.
- [ ] Command-invoked event uses stable command ID and surface.
- [ ] Ribbon-overflow event can reveal misplaced high-frequency commands.
- [ ] Auxiliary surface open/replace/close events contain no context content.
- [ ] Defined task-completion events are documented.
- [ ] Flag cohort is available for comparison.
- [ ] Telemetry failure never blocks user work.
- [ ] No material increase in failed navigation, scope loss, or setup abandonment appears during monitored rollout.
- [ ] Rollback procedure has been exercised or dry-run.
- [ ] Flags/legacy code have explicit removal criteria and owner.

## O. Final evidence bundle

- [ ] Changed-file inventory.
- [ ] Test command/results log.
- [ ] Before/after 1440×900 captures for each migrated route.
- [ ] Responsive captures for representative Home, Work canvas, collection, settings, and Copilot routes.
- [ ] Geometry report.
- [ ] Keyboard/manual accessibility notes.
- [ ] Automated accessibility report.
- [ ] Known limitations and unavailable fields.
- [ ] Closed backlog IDs and remaining backlog.
- [ ] Plan → Do → Check → Adjust summary.
