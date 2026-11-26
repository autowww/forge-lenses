# 04 — Screen-by-screen refactor specifications

## 1. Home — workspace overview

### Primary outcome

The operator can answer, within one screen: **Is the workspace healthy, what needs attention, and where should I go next?**

### Target layout

1. **Page header:** `Workspace overview`, last successful scan, confidence/freshness, compact health chip.
2. **Four KPI cards only:** Repositories, Published sites, Commits (7d), Needs attention. LOC and standards are not executive Home KPIs.
3. **Attention queue (primary, 65% width):** ranked items with severity, object, reason, owner, age, and next action.
4. **Recent activity (secondary, 35%):** scan, publish, board, evidence, and decision events.
5. **Quick actions:** Today, Boards, Projects, Sites.
6. **Portfolio summary:** collapsed by default or linked to a dedicated report.

### Remove/decompose

Move these current below-the-fold jobs off Home:

- full repository-health table → Projects/Portfolio health;
- standards/tag coverage → Knowledge/Governance report;
- active documentation sessions → Doc management;
- documentation health details → Health popover/report;
- decision backlog → Knowledge/Decisions;
- Q&A blockers → Today/Attention queue;
- published-site inventory → Publish/Sites.

### States

- **No scan:** explain why metrics are unavailable; primary action `Scan workspace`.
- **Partial scan:** show a compact warning and which sources are missing; metrics clearly marked partial.
- **Healthy:** do not manufacture urgency; show `No critical issues` and recent activity.
- **Stale:** show scan age and `Refresh data`; do not use stale values without the age.

### Acceptance

- First actionable issue or healthy confirmation appears above y=500 at 1440×900.
- Default page height is at most roughly 1,600 px with no expanded deep reports.
- No Home sidebar, generic context rail, or open Copilot rail by default.

---

## 2. Work — Plan summary

### Primary outcome

The operator understands plan readiness for the active backlog and can move to Today, Boards, Timeline, or deeper analysis without losing scope.

### Target layout

1. **Header:** `Plan summary`; project/backlog scope; last scan; readiness badge.
2. **Outcome line:** `Assess milestones, blockers, ownership, and dependencies for this backlog.`
3. **Plan-specific KPI row:** Readiness %, at-risk milestones, blockers, unowned work.
4. **Two-column core:**
   - milestone/horizon visualization;
   - ranked blockers and decisions requiring action.
5. **Dependencies and capacity:** concise table or matrix below.
6. **Recent decisions/source state:** collapsed section with explicit links.

### Scope behavior

The scope selector is a first-class controlled component. It preserves existing `repo`, `wbs_p`, `roadmap_p`, and `id` query parameters. Changing Work views must not silently reset the active project/backlog.

### Scenario comparison

`Compare scenarios` opens a side-by-side comparison surface or drawer. Do not mix demo baseline/stretch controls into the primary summary when no comparison is active. A comparison exposes:

- scenario name and provenance;
- milestone/date differences;
- capacity delta;
- risk delta;
- changed assumptions;
- explicit `Apply`/`Close` actions if mutation exists.

### Decomposition

- Story → focused narrative view.
- Sources → focused source/provenance view.
- Readiness → focused readiness report.
- Matrix/WBS/Roadmaps → Analyze group and dedicated routes.
- Roadmap editing → separate editor route/modal, not the bottom of Summary.

### Acceptance

- No global repository/site/LOC KPI band.
- H1 and core plan status are above the fold.
- Work route navigation exists in one place: the ribbon.
- A change of Work view preserves scope.

---

## 3. Work — Boards

### Primary outcome

The operator can open an existing execution board or create one for the active scope.

### Non-empty layout

1. Header with scope, freshness, and `New board` primary action.
2. Local toolbar: search, status filter, owner filter, sort, card/table view.
3. Board collection with name, scope, owner, updated time, stale/attention state, and open issues.
4. Selection/details drawer for metadata and administrative actions.

### Empty layout

Replace the four zero metrics and policy paragraph with:

```text
No boards in this scope
Create a board from a template or import an existing board definition.
[New board] [Choose template] [Import]

Workspace access may hide boards. Review access policy ↗
```

The access-policy note is secondary and only shown when filtering/access is known to affect results.

### Templates

Templates open in a modal/gallery from `Choose template`. Each template shows intended outcome, columns created, source requirements, and preview. A template card action is `Use template`, while the page primary action remains singular.

### Acceptance

- No shortcut panel duplicating Work navigation.
- Empty state offers a clear next action.
- Board filters are local, not hidden in a generic ribbon overflow.

---

## 4. Work — Timeline

### Primary outcome

The operator sees delivery sequence, milestone completion, and schedule risk immediately.

### Target layout

1. Header with project/roadmap scope, horizon, freshness, and schedule state.
2. Local chart toolbar: date range, zoom, grouping, critical path, show dependencies.
3. Full-width timeline/Gantt above the fold.
4. Sticky left labels and horizontal scrolling within the canvas rather than the page.
5. Selecting a milestone opens a details drawer with owner, dates, status, dependencies, evidence, and source link.
6. Summary strip below the chart only if it explains schedule risk: overdue, at risk, blocked, unowned.

### Remove

- Generic KPI cards.
- Duplicate Work route strip.
- Long inline milestone details that can be selected contextually.

### Accessibility

Provide a table alternative with the same milestones and relationships. The chart must not communicate status by color alone.

### Acceptance

- Timeline canvas begins above y=350 in expanded-ribbon mode.
- Main canvas receives at least 1,100 px at 1440 when no optional pane is open.

---

## 5. Work — Roadmap matrix

### Primary outcome

The operator compares stories/milestones across repositories, horizons, or delivery dimensions without losing labels or context.

### Target layout

- Full-width virtualized grid.
- Frozen row/column headers.
- Local filters: scope, horizon, owner, status, evidence coverage.
- Compact/comfortable density from View.
- Column chooser and `Fit width` in View.
- Cell selection reveals details/evidence; multi-select enables compare/export contextual actions.
- Empty cells explain whether data is missing, not applicable, filtered, or unscanned.

### Remove

- Generic KPI band.
- `Advanced & legacy` wording for a supported analytical surface.
- Permanent navigation/context/Copilot columns.

### Acceptance

- Grid is visible in the first viewport.
- Keyboard navigation supports arrows, Home/End, Page Up/Down, and an explicit path out of the grid.
- Screen-reader users can access a semantic table/list alternative.

---

## 6. Projects

### Primary outcome

The operator finds a project, understands portfolio state, and sets the active project scope.

### Default view: table

| Column | Purpose |
|---|---|
| Project | Name and repository/folder type |
| Health | Healthy / watch / at risk / unknown |
| Attention | Number and highest severity |
| Freshness | Last scan/commit age |
| Work | Active milestones/boards |
| Evidence | Linked/stale/unlinked summary |
| Sites | Published outputs |
| Owner | Person/team when known |
| Actions | Dashboard/open/overflow |

Local toolbar: Search, type, health, owner, freshness, `Table/Cards`, sort.

### Selection model

Selecting a row opens a preview drawer with health reasons, recent activity, open work, evidence, site output, and links to Dashboard/Charts/Strategy/Notes. `Set active project` is explicit and persists the scope. Selection alone does not silently change the global scope.

### Card view

Cards remain optional for visual browsing, but they must display differentiated data—not repeated `Git repository · At risk · Dashboard` only.

### Acceptance

- First 10–15 projects can be scanned without scrolling multiple viewports.
- Search/filter/sort are present and keyboard accessible.
- Disabled project subroutes are replaced by an explicit no-selection state, not inert sidebar links.

---

## 7. Search

### Primary outcome

The operator finds artifacts and can act on or ask questions about the result set.

### Target layout

1. One prominent query field synchronized with the global command/search entry.
2. Facets: repository, artifact type, section, freshness/date, status. Facets collapse into a drawer on narrower widths.
3. Results list with title, type, repository, snippet, path, modified/scan age, and evidence/context markers.
4. Preview/details drawer on selection.
5. Result actions: Open, copy path/link, open containing folder, Ask about selected results.

### Empty states

- **Before query:** recent searches, suggested searches based on current page/scope, and a short syntax hint.
- **No results:** spelling/scope suggestions and visible active filters.
- **Index unavailable:** explain which index/source failed and offer retry/health link.

### Remove

- Home sidebar.
- Separate page and header search concepts.
- Large prose cards telling users to use search.

### Acceptance

- Search can be initiated from the app bar and continue on the Search route without re-entry.
- Query and filter state are shareable in the URL where safe.

---

## 8. Lenses Copilot

### Primary outcome

The operator runs a grounded, reviewable conversation with clear context, model state, citations, and thread history.

### Target page-owned layout

```text
┌─ Threads 260 px ─┬─ Conversation, flexible ─────────┬─ Context 320 px ─┐
│ New/search/filter│ messages + citations             │ page/repo/files │
│ thread list      │ composer + attachments/context   │ model/grounding│
└──────────────────┴──────────────────────────────────┴─────────────────┘
```

At 1440, Context is a collapsible drawer so the conversation remains wide. At <1024, Threads and Context become overlays.

### Required state

- provider/model and connection state;
- grounded/review status;
- exact attached context and token/size budget;
- citations linked to sources;
- draft/export state;
- thread persistence location and privacy.

### Remove

- Global Copilot rail on `/chat`.
- “Ask in command bar” as the dominant action on the Copilot page.
- Empty explanatory panel in place of the actual thread/composer.

### Acceptance

- Only one message composer exists.
- New thread is reachable in one action.
- The user can inspect and remove context before sending.

---

## 9. AI Setup

### Primary outcome

The operator connects usable model sources, confirms model discovery, chooses defaults/routes, and saves a valid configuration.

### Information architecture

Use four in-page stages/tabs; do not display all settings at once.

1. **Sources**
   - source list/cards with type, URL/host, auth state, enabled state, health, discovered models, priority;
   - Add source, reorder, disable, edit in drawer;
   - Cloud, custom gateway, and Ollama use a common source model.
2. **Models & defaults**
   - default chat/code/vision/embedding models;
   - availability and capabilities;
   - Try Chat.
3. **Task routing**
   - route matrix by task family;
   - recommended defaults first;
   - advanced per-task override disclosure;
   - effective route preview with source and fallback.
4. **Diagnostics**
   - connection tests, discovery logs, latency, errors, raw details behind disclosure.

### Change management

A sticky bottom change bar appears only when dirty:

```text
3 unsaved changes                    [Review changes] [Discard] [Save changes]
```

Save validates all changed sources/routes and returns field-level errors. Do not move focus unexpectedly to the top of a 5,000 px page.

### Copy

Replace long preamble with:

> Connect the model sources available to this workspace, choose defaults, and test routing before saving.

Detailed concepts move to an info panel/help link.

### Acceptance

- A first-time user can complete source → discover → choose default → test → save as a staged flow.
- Advanced overrides are closed by default but searchable and clearly labelled.
- Secrets are masked, never copied into telemetry, and not revealed by generic export.

---

## 10. Forge Fleet

### Primary outcome

The operator discovers or adds Fleet runners, verifies health, configures priority/resource policy, and runs a test.

### Target layout

1. **Summary:** connected/healthy/unhealthy/disabled servers and latest test state.
2. **Servers table:** Name, URL, health, latency, enabled, priority, CPU/memory ceiling, last check, actions.
3. **Server details drawer:** URL, bearer token, ceilings, host detail, save/test/remove.
4. **Discovery dialog:** mode, shared token, extra hosts, scan progress, discovered candidates, select/add.
5. **Test runs tab:** target server, request, result, latency, logs, retry.
6. **Advanced help:** ports and API details are inline help, not primary prose.

### Security

- Token field defaults masked.
- Clear/reveal/copy require explicit accessible controls.
- Avoid placing secret material in page screenshots, support bundles, or URL state.

### Acceptance

- Current Fleet health is visible before configuration prose.
- Scan LAN is a contained operation with progress and cancellation.
- Save/test outcomes are announced as status messages and remain inspectable.

---

## 11. Knowledge — Evidence registry

### Primary outcome

The operator finds proof, judges its freshness and methodology linkage, and resolves evidence gaps.

### Evidence-specific summary

Replace repository/site/LOC cards with:

- Proof packs / linked records
- Stale evidence
- Unlinked evidence
- Open decisions or readiness gaps

Each number links to the corresponding filter.

### Main work surface

- `List | Graph` local view switch.
- Filters: methodology step, project/repo, evidence type, freshness, status, owner.
- List columns: evidence title, type, project, methodology link, source, freshness, status, owner.
- Graph: nodes for outcome/method/decision/evidence; filter and legend; list alternative.
- Details drawer: source path, provenance, linked outcomes/decisions, freshness, review history, actions.

### Navigation

Knowledge section groups replace the verbose descriptive sidebar. A content tree is allowed only when browsing actual docs/evidence hierarchy.

### Acceptance

- Evidence records are visible above the fold.
- Empty/stale/unlinked states are distinguishable.
- The global workspace metrics are absent.

---

## 12. Knowledge — Tutorials and handbooks

### Primary outcome

The operator finds the right onboarding path or reference material and continues from prior progress.

### Target layout

- Search tutorials and reference.
- `Continue learning` row when progress exists.
- Learning-path cards with audience, outcome, estimated duration, format, progress, and last update.
- Category filters: Getting started, Work, Evidence, Publish, Setup, Administration.
- Distinguish `Tutorial` from `Reference` visibly and in filters.
- Recently viewed and recommended based on current route, but recommendations must be explainable.

### Loading and failure

Use skeleton cards while loading. If the index fails, show source status and retry. A large empty blue panel labelled `Loading handbooks` is not sufficient.

### Acceptance

- Useful navigation remains while data loads.
- Users can distinguish read-only reference from step-by-step tutorials.

---

## 13. Publish — Websites

### Primary outcome

The operator identifies output readiness, previews a selected site, and shares or opens the verified output.

### Default table

| Column | Purpose |
|---|---|
| Site | Site/folder name |
| Repository | Source project |
| Pages | Indexed output count |
| State | Ready / early draft / stale / failed / unpublished |
| Last built | Freshness |
| Preview | Open preview |
| Published URL | Available/copy/open state |
| Actions | Folder, rebuild/refresh, overflow |

Local toolbar: Search, readiness filter, repository filter, sort, Table/Cards.

### Selection/details

Selecting a site opens details: build source, latest scan/build, preview mode, publication target, issues, and actions. The Preview ribbon group enables selection commands.

### Copy improvement

Replace the long intro with:

> Review detected site outputs, preview the built HTML, and share a verified published link when available.

### Acceptance

- Preview is not rendered as 15 identical orange primary buttons.
- Readiness and freshness can be compared across sites.

---

## 14. Publish — Doc management

### Primary outcome

The operator starts and advances hydration sessions through intake, agent work, review, approval, and promotion.

### Target split workspace

```text
┌─ Sessions list/table 40% ─────────┬─ Selected session 60% ────────────────┐
│ Search/status/target              │ Stage stepper                         │
│ name, owner, stage, updated       │ inputs, agents, outputs, approvals   │
│                                  │ blockers, audit/history               │
└──────────────────────────────────┴────────────────────────────────────────┘
```

### Session list fields

- session name;
- target surface;
- current stage;
- state/blocker;
- owner;
- last updated;
- next required action.

### New session flow

A staged dialog:

1. Select target surface.
2. Select intake source/content.
3. Review agents/policy.
4. Create session.

`API smoke`, `draft`, and `intake` become metadata/status, not an unstructured heading.

### Acceptance

- `New session` is the single primary CTA.
- Existing sessions and their next actions are visible before target-surface reference links.

---

## 15. UX insights

### Primary outcome

Developers/QA can diagnose navigation, state, errors, and friction in the current browser session and export a support artifact.

### Target layout

1. Header: `UX diagnostics`, capture scope, session age, local-only badge.
2. Metrics: distinct routes, state-panel events, failures, command-bar activations, sidebar/ribbon usage.
3. Tabs: Overview, Navigation, State panels, Errors, Raw events.
4. Charts/tables with filters by route, event type, severity, time.
5. Event detail drawer.
6. Export support bundle with redaction preview.

### Command treatment

- Refresh and Export in normal groups.
- Copy JSON secondary.
- Clear buffer isolated in Danger and confirmed with scope explained.
- `Open explainer` becomes inline help or Help command, not a primary orange button.

### Acceptance

- Diagnostics are represented as structured data, not long explanatory prose plus a text scorecard.
- Clear buffer cannot be triggered accidentally.
- The page uses no Home sidebar or persistent Copilot rail.
