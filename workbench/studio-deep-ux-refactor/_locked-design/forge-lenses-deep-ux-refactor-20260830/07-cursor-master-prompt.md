# 07 — Cursor master prompt: implement the Forge Lenses Studio UX refactor

Paste this prompt into Cursor Composer/Agent from the **Forge Lenses repository root**. Attach or place this refactor pack where Cursor can read it.

---

## Role

You are the lead frontend architect and enterprise UX implementation owner for Forge Lenses Studio. Refactor the Studio shell and the 15 canonical routes using the supplied UX pack. Work in PDCA increments, preserve existing routes and data behavior, and prove each change with tests and screenshots.

This is not a visual reskin. The central problem is that navigation, generic context, and persistent Copilot consume more than half of the 1440 px window while page content repeats global KPIs and route links. The target is one strong primary work surface, a compact hybrid section ribbon, and at most one optional auxiliary surface.

## Required input

Read these files completely before planning:

- `README.md`
- `01-research-foundations.md`
- `02-screen-inventory.md`
- `03-target-shell-and-ia.md`
- `04-screen-refactor-specs.md`
- `05-responsive-accessibility-content.md`
- `06-implementation-handoff.md`
- `ux-refactor-backlog.json`
- `implementation/ribbonConfig.ts`
- `implementation/acceptance-checklist.md`

Also inspect the current repository sources; do not assume the prep archive’s source snapshot is current.

## Non-negotiable product decisions

1. **Do not implement a literal Office clone or a second site map.**
   - Section labels are route navigation.
   - The command panel contains frequent current-task commands.
   - Collection filters, row/item actions, and selected-item actions stay close to their scope.

2. **Target shell at 1440 px:**
   - app bar: 44 px;
   - section strip: 32 px;
   - expanded command panel: 68 px;
   - context line: 28–32 px;
   - no permanent generic context rail;
   - Copilot closed by default and rendered as an overlay drawer;
   - details/evidence and Copilot are mutually exclusive below 1920 px.

3. **Page identity:**
   - exactly one visible H1 matching the route;
   - never use generic `Studio` as the route H1;
   - page header contains outcome, active scope, freshness, and truthful state.

4. **No repeated global KPI strip outside Home.**
   - Home gets only the few workspace KPIs needed for confidence/attention.
   - Other pages get page-specific measures or no KPI strip.

5. **Preserve all route contracts and planning-scope query parameters**, including current `repo`, `wbs_p`, `roadmap_p`, and `id` behavior. Do not rename routes as part of this refactor.

6. **Use semantic navigation and accessibility patterns.**
   - Route-changing section entries are links inside `<nav>`, not ARIA tabs.
   - Use ARIA tabs only for in-place panel switching.
   - Menus, toolbars, grids, drawers, and route focus behavior must be keyboard operable.

7. **No invented backend capability.**
   - Use existing hooks/data/actions.
   - When a desired field is unavailable, render a clear unknown/unavailable state or defer the enhancement.
   - Do not synthesize health, ownership, freshness, or AI confidence values.

8. **No simultaneous duplicate command.**
   - A command can have adaptive representations (ribbon vs overflow), but it must not be shown at the same time in both the ribbon and page header/action row.

9. **Do not keep the legacy full sidebar beside the expanded ribbon.**
   - A navigation pane is allowed only where a real hierarchy/list is needed, such as project selection or a document tree.

10. **Do not remove command-palette access.**
    - Keep `Ctrl/Cmd+K` and integrate the same command IDs where feasible.

## First response: reconnaissance only

Before changing code, return a concise implementation plan that includes:

1. Actual repository paths for:
   - shell/layout;
   - top navigation;
   - sidebar;
   - route registry/router;
   - page header primitives;
   - Copilot rail/page;
   - planning-scope utility;
   - feature flags;
   - shell CSS/tokens;
   - Playwright/UX capture harness;
   - the 15 canonical page components.
2. Current test commands and package manager.
3. Existing shared primitives that can be reused.
4. Differences between current source and the supplied `navigationConfig.ts.snapshot`.
5. A phase plan with small reviewable commits/work units.
6. Risks that require a compatibility test before editing.

Do not begin with a large rewrite. Establish the current truth first.

## Implementation strategy

### Phase 0 — Contracts and baseline

Implement/confirm:

- stable route IDs and route metadata;
- correct route H1 values;
- a shared page-header contract;
- current screenshot baselines for the 15 routes at 1440×900;
- tests for route matching, planning-scope preservation, and deep links;
- geometry instrumentation or assertions for shell columns and first-viewport content;
- a development/test mechanism to detect simultaneous duplicate command IDs.

Do not change the main shell until these safety contracts pass.

### Phase 1 — Shell scaffold behind flags

Introduce or adapt:

- `StudioAppBar`;
- `SectionNavigation`;
- `StudioRibbon`;
- `RibbonGroup`;
- `RibbonCommand`;
- `RibbonOverflow`;
- `StudioContextLine`;
- `AuxiliarySurfaceHost`;
- shell and responsive tokens.

Use feature flags compatible with the repository’s existing system. Preferred logical flags:

- `LENSES_RIBBON_NAV`;
- `LENSES_AUX_DRAWERS`;
- `LENSES_HOME_DECISION_DASHBOARD`;
- `LENSES_COLLECTION_TABLES`;
- `LENSES_SETTINGS_WORKSPACES`.

If the project uses a different naming or registration scheme, map these decisions into it rather than creating a parallel flag framework.

### Phase 2 — Work pilot

Migrate `/plan`, `/board`, `/timeline`, and `/plan/matrix` first.

Required results:

- Work route switches live in the Work ribbon only;
- no duplicate Work sidebar or in-page route strip in the flagged shell;
- every Work route transition preserves scope parameters;
- `/plan` shows plan-specific status and blockers rather than global repository KPIs;
- `/board` has a useful empty state and local collection filters;
- `/timeline` shows the canvas above the fold and gives it at least 1,100 px at 1440 when no drawer is open;
- `/plan/matrix` shows the grid above the fold, frozen headers where supported, local filters, and an accessible list/table alternative;
- details/evidence opens through the auxiliary host rather than a permanent rail.

Run tests and produce before/after screenshots before proceeding.

### Phase 3 — Home, Projects, Search, Copilot

#### Home `/`

Refactor to answer: workspace health, what needs attention, where to go next.

Above-the-fold order:

1. page identity/context;
2. up to four meaningful workspace KPIs;
3. ranked attention queue;
4. recent activity;
5. a small set of quick actions.

Move deep repository health, standards coverage, decision backlog, site inventory, documentation sessions, and similar jobs to focused destinations. The default Home document should be roughly one to two viewports, not a 9,000 px report.

#### Projects `/projects`

- table/list first;
- search, filter, sort, and view control local to the collection;
- explicit `Set active project`—selection alone must not silently change global scope;
- preview/details via auxiliary host;
- cards remain optional and must show differentiated data.

#### Search `/search`

- one query state synchronized with the global search entry;
- facets, results, preview, and result actions;
- useful pre-query, no-results, partial-index, and failure states;
- no duplicate search field concept or Home sidebar.

#### Copilot `/chat`

- suppress the global Copilot drawer/rail on this route;
- page owns thread list, conversation, and context/provider/source state;
- preserve thread drafts and provider errors;
- AI grounding and action limits are explicit.

### Phase 4 — Knowledge and Publish

Migrate:

- `/knowledge/methodology/evidence`;
- `/tutorials`;
- `/websites`;
- `/doc-management`.

Use the detailed route specifications from `04-screen-refactor-specs.md`.

Critical outcomes:

- Evidence uses evidence-specific metrics, graph/list modes, filters, and selected-evidence details;
- Tutorials has a curated learn path and useful loading/error states;
- Sites defaults to a table/list showing readiness and freshness; previews/details are contextual;
- Doc management becomes an operational session workspace with stage, owner, age, blockers, and next action—not a list of labels and links.

### Phase 5 — Setup and diagnostics

Migrate:

- `/settings/llm`;
- `/settings/fleet`;
- `/settings/ux-insights`.

Required results:

- AI Setup uses staged tabs/steps: Sources, Models, Defaults, Routing, Diagnostics;
- source/model discovery, validation, test, save, unsaved changes, and current configuration are explicit;
- Fleet uses a server table plus add/edit/test/discover flow and does not reveal bearer tokens;
- UX diagnostics becomes a diagnostic dashboard; destructive buffer actions are separated and confirmed;
- setup routes use contextual ribbon modes under File/Setup or Help/Diagnostics rather than permanent primary sections.

### Phase 6 — Responsive, accessibility, cutover

Implement the breakpoint and accessibility contracts from `05-responsive-accessibility-content.md`.

Verify:

- 1920×1080;
- 1440×900;
- 1280×800;
- 1024×768;
- 768×1024;
- 390×844;
- 200% browser zoom.

Then enable flags progressively, preserve rollback, and remove legacy code only after the acceptance gate and monitored rollout pass.

## Command architecture requirements

Create a typed command/route configuration based on `implementation/ribbonConfig.ts`, adapting it to project conventions.

A resolved command must expose at least:

```ts
type ResolvedRibbonCommand = {
  id: string
  label: string
  kind: 'route' | 'action' | 'toggle' | 'menu' | 'select'
  href?: string
  selected?: boolean
  disabled?: boolean
  disabledReason?: string
  busy?: boolean
  shortcut?: string
  priority: number
  telemetryId: string
  testId: string
}
```

Rules:

- navigation commands render as router links;
- business enablement comes from shared resolver/context, not arbitrary page conditionals;
- responsive overflow uses the same command object and handler;
- group order and command order remain stable;
- permissions and feature flags remove irrelevant commands but do not reshuffle unrelated groups unnecessarily;
- disabled commands explain why when that information helps the operator;
- command telemetry records ID/surface/route only, never sensitive text/content.

## Page composition requirements

For every migrated page:

1. State the primary operator outcome in a code comment/test description or page metadata.
2. Use the shared page header.
3. Remove generic KPI and duplicate navigation fragments.
4. Keep local filters beside the collection/canvas they affect.
5. Keep item actions on the item or selection toolbar.
6. Implement loading, initial/unconfigured, empty, partial, stale, error, success, and saving states that are applicable.
7. Make freshness/source provenance visible where the UI presents derived data.
8. Keep one primary action.
9. Provide an accessible equivalent for timelines, matrices, graphs, and charts.
10. Add route-level tests and capture updates.

## Styling constraints

- Reuse existing Forge tokens and primitives before adding new ones.
- Add semantic ribbon/shell tokens; do not scatter fixed dimensions and colors.
- 4 px spacing base.
- Expanded ribbon total 100 px; collapsed 32 px.
- Default desktop controls about 36 px; compact 28–32 px; touch at least 44 px.
- Clear canvas/surface/subtle/elevated hierarchy.
- Visible focus and dark-theme support.
- Do not solve density by using tiny type or low contrast.
- Do not put all commands into icon-only buttons.
- Respect `prefers-reduced-motion`.

## Accessibility constraints

- Skip link and semantic landmarks.
- One H1 per route; focus H1/main on route change.
- Route section navigation uses links and `aria-current="page"`.
- ARIA tabs only for in-place panels.
- Label every toolbar/group/menu/drawer.
- Focus moves into and returns from drawers/dialogs predictably.
- No color-only states.
- Accessible names for icon controls and status chips.
- Keyboard path for all primary tasks.
- 200% zoom and 320 CSS px reflow for normal content.
- Grid/canvas alternatives.
- Announce loading, errors, saving, and pane replacement without excessive live-region noise.

## Testing and proof required after each phase

Return:

1. Files changed and why.
2. Tests added/updated.
3. Exact commands run and their results.
4. Screenshots at required viewports for changed canonical routes.
5. Geometry facts:
   - shell heights;
   - main-surface width at 1440;
   - primary canvas top position where relevant;
   - document height for Home;
   - horizontal overflow status.
6. Keyboard/accessibility checks completed.
7. Open risks or unavailable data fields.
8. Backlog items closed and remaining.

Do not state that a phase is complete when tests or captures failed. Fix failures or record the exact blocker and keep the relevant flag off.

## Minimum automated test set

Add or preserve tests for:

- route-to-section and route-to-ribbon resolution;
- correct H1/title metadata for all 15 canonical routes;
- planning scope preserved across every Work destination;
- section navigation semantics/current state;
- ribbon keyboard navigation and overflow;
- collapsed preference restoration;
- no simultaneous duplicate command IDs;
- details/Copilot mutual exclusion and focus return;
- `/chat` suppression of the global Copilot surface;
- one primary visible action per page contract;
- Home height/first-action geometry;
- Timeline/Matrix first-viewport geometry;
- no document-level horizontal overflow;
- loading/empty/partial/stale/error states on migrated data pages;
- credentials excluded from DOM snapshots, logs, and telemetry.

## Acceptance gate

Use `implementation/acceptance-checklist.md` as the release gate. In addition:

- no route or deep-link contract is intentionally changed;
- no current backend action is silently removed;
- no new metric is shown without a real source;
- 1440 px default has no permanent generic context/Copilot rails;
- the main surface is the dominant region;
- Work and Publish route navigation is not duplicated in a sidebar;
- `/chat` has one Copilot experience;
- advanced routes remain discoverable without dominating the daily workflow;
- legacy shell remains available until cutover criteria are met.

## Working discipline

- Make small, reviewable changes.
- Prefer tests/contracts before structural edits.
- Do not rewrite unrelated components or change backend APIs.
- Do not rename routes or query parameters.
- Reuse current design-system primitives where they satisfy the contract.
- When implementation reality conflicts with the pack, preserve product behavior and document the variance; do not quietly ignore the design goal.
- Update this refactor backlog as items close.
- End each phase with Plan → Do → Check → Adjust notes.

## Start now

Perform the reconnaissance and return the requested path/test/variance/phase plan. Do not implement until the existing shell, routes, flags, scope handling, and capture harness are mapped.

---
