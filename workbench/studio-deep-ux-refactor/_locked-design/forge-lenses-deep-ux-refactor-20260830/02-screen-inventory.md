# 02 — Fifteen-screen inventory

## Inventory table

| Screen | Primary user job | Visible commands/actions | Main UX issues | Move to ribbon | Keep in content/local toolbar |
|---|---|---|---|---|---|
| **Home — overview** | Decide what needs attention in the workspace and jump to the right operating surface. | Scope, time horizon, comparison, Refresh data, Rescan workspace, saved view, filters, Open Today, More, cards/links to Today, Search, Boards, Projects, documentation and portfolio links. | Four competing navigation surfaces; seven KPI cards before the decision content; generic and page-specific status mixed; 9,346 px page contains many independent jobs; large repository/standards inventories turn Home into a report dump. | Workspace: Rescan, Refresh. Attention: Today, Needs attention. Navigate: Projects, Search. Reports: Portfolio health, Activity. Assist: Ask/Copilot. | Time horizon/comparison beside relevant charts; attention queue actions on each row; table filters above tables; no permanent Copilot/context rails. |
| **Work — Plan summary** | Assess readiness, scope, dependencies, and milestones for the selected backlog. | Today/Plan/Boards/Timeline/Story/Sources/Readiness route strip, Advanced & more, choose backlog, scenario controls, demo baseline/stretch, portfolio alignment, capacity, readiness, source/roadmap controls. | Global KPI strip consumes the first viewport; title and actual plan work start late; left nav and route strip duplicate one another; scope, planning, scenario, capacity, readiness, source and roadmap editing are mixed into one long page. | Scope: project/backlog picker, refresh. Plan: Today, Summary, Story, Sources, Readiness. Execute: Boards, Timeline. Analyze: Matrix, WBS, Roadmaps, Compare scenarios. | Plan health cards, milestones, blockers, dependency table; local scenario controls next to comparison; roadmap editor stays in its own focused route or tab. |
| **Work — Boards** | Create, find, and operate execution boards for the active scope. | Work shortcuts, template selection, Create from template, Create board fields, Active/Stale/Needs attention/All filters, project links. | Empty registry is expressed as four zero metrics plus policy prose; shortcut panel duplicates navigation; templates and board management compete; no obvious single start action. | Execute: Boards, Timeline. Create: New board, From template, Import. Scope: project/backlog. | Board filters, search, sort, board cards/table, empty-state diagnosis, row actions. |
| **Work — Timeline** | Understand delivery sequence, milestone progress, and schedule risk for a selected roadmap. | Work route strip, Advanced & more, repository/roadmap selectors, scenario comparison link, roadmap source, milestone/progress views. | Generic KPIs and duplicate route navigation push the actual timeline below the fold; chart width is restricted to ~632 px; long milestone list lacks a selected-item details model. | Scope: repo/roadmap/horizon. Execute: Boards, Timeline. Analyze: Compare, Matrix, Dependencies. View: zoom, density, critical path. | Timeline canvas, milestone filters, selected milestone drawer, inline legend. |
| **Work — Roadmap matrix** | Compare stories, horizons, repositories, or milestones in a dense matrix. | Work route strip, Advanced & more; matrix interactions below the fold. | A matrix screen receives less than half the viewport width; generic KPI cards dominate; no visible matrix controls above the fold; advanced label makes a core analytical tool look legacy. | Analyze: Matrix, WBS, Roadmaps, Compare. Scope: repo/backlog/horizon. View: freeze headers, compact density, fit width. | Matrix filters, column controls, selection actions, details drawer. |
| **Projects** | Find a repository, assess portfolio health, and set the project scope for downstream views. | Project cards with Dashboard/Open, sidebar links to dashboard/charts/strategy/evidence, back/forward. | Generic KPIs precede the portfolio; 40+ homogeneous cards create >3,400 px scroll; no search, health filter, sort, owner, freshness, or bulk comparison; disabled sidebar links are unexplained until a project is selected. | Portfolio: All projects, favorites, refresh. Scope: set active project. Analyze: compare, health, evidence. Open: dashboard, charts, strategy, notes. | Search/filter/sort, table/card toggle, row actions, selected-project preview drawer. |
| **Search** | Locate workspace artifacts quickly and refine results when needed. | Header Find, page Search, keyword field, Search button, Ask in command bar, Copilot page, Tutorials, More. | Search is duplicated in the header and body; empty state is educational prose instead of recent/suggested searches; no visible facets, scope, result type, date/freshness, or result preview; Home sidebar is irrelevant. | Contextual Search: scope, result type, sort, save query, Ask about results. | Query field/results, facet panel, recent searches, result actions and preview. |
| **Lenses Copilot** | Run a grounded multi-turn conversation and manage thread/context history. | AI Setup, Chat/Threads, Ask in command bar, Search, More, New topic in right rail, message composer. | Dedicated Copilot page still displays the global Copilot rail, creating two chat surfaces; main chat area is mostly explanatory copy; context/provider state is not organized into a conversation layout. | Contextual Copilot: New thread, search threads, export, add page/context, choose model, clear context. | Thread list, conversation, composer, citations, context inspector. Suppress global Copilot drawer on this route. |
| **AI Setup** | Connect model sources, choose defaults/routes, test them, and save a valid configuration. | Save changes, Try Chat, source ordering, expand/configure, provider URL/key/model controls, discover models, health check, routing/default selections, per-task overrides, diagnostics. | 5,021 px continuous form; introductory documentation precedes configuration; source setup, routing, overrides, diagnostics and testing are not staged; save actions are far apart; dark cards and dense controls reduce scanability; advanced settings are always present. | Contextual Setup: Add source, discover, test connection, Try Chat, defaults, task routes, Save, Reset. | Source cards/table; stepper/tabs; field-level help and errors; task-routing table; sticky save bar. |
| **Forge Fleet** | Discover, configure, validate, and prioritize remote/local Fleet runners. | Mode, discovery token, extra hosts, Scan LAN, add tab/server, enable, priority, URL/token, clear token, CPU/memory limits, host detail, load snapshot, Save, Refresh status, Reload, Test Fleet. | Documentation-like prose surrounds operational controls; no server summary/status table above the fold; discovery and server maintenance are mixed; credentials and health state are visually weak; no clear setup sequence. | Contextual Fleet: Scan LAN, Add server, Health check, Probe, Save, Reload. | Server table, connection form/drawer, resource limits, test-run output, credential fields. |
| **Knowledge — Evidence registry** | Find methodology-linked proof, judge freshness/completeness, and open the relevant evidence. | Evidence rows/records, More, Overview link, Knowledge sidebar. | Global repository/LOC KPIs are unrelated to evidence quality and consume half the first viewport; left rail descriptions are verbose; registry is a flat card stack with little filtering; no evidence-specific health summary or graph/list switch. | Evidence: Registry, Workspace notes, Graph/List, Scan evidence, Link proof. Govern: Decisions, Readiness. | Evidence filters, status metrics, evidence list/graph, selected evidence details. |
| **Knowledge — Tutorials** | Find a learning path or reference document and continue onboarding. | Tutorials/reference links, Blueprints Wizard, Search workspace, More. | Blank loading panel dominates; verbose navigation descriptions consume space; no category, audience, duration, progress, or recently viewed model; Copilot and context rails overshadow learning content. | Learn: Tutorials, Reference docs, Search, Continue learning. | Learning-path cards, category filters, progress, skeleton/loading/error states. |
| **Publish — Websites** | Review discovered sites, inspect readiness, and open or share a preview. | Draft release note, Static preview on every card, browse a site, More, site cards. | Repetitive cards and identical CTAs; no sort/filter by readiness or repository; no last-built/freshness column; primary action repeated on every card; right rails consume room needed for collection comparison. | Sites: All sites, Browse, Rebuild/refresh. Preview: Open preview, Copy URL, Open output folder. Stories: Draft release note. | Site search/filter/sort, table/card toggle, row actions, selected-site preview/details. |
| **Publish — Doc management** | Start and advance governed hydration sessions from intake through approval and promotion. | New session, API smoke draft/intake, target surface links, Browse blog posts. | Page is a bare list of labels/links rather than an operational workflow; no session status, owner, stage, timestamps, blockers, or primary pipeline visualization; “New session” is visually weak. | Documents: New session, Intake, Run agents, Approve, Promote, Refresh. | Sessions table, stage filter, selected session pipeline, audit/history, target-surface picker. |
| **UX insights** | Diagnose the current Studio session, inspect friction/errors, and export support evidence. | Refresh, Copy JSON, Clear buffer, Open explainer, Show full explanation. | Introductory prose dominates; scorecard is text rather than a diagnostic dashboard; destructive Clear buffer is grouped with ordinary actions; Home sidebar and Copilot rail are irrelevant; no event log/filter/chart hierarchy. | Contextual Diagnostics: Refresh, Export/Copy JSON, Capture support bundle, Clear buffer (separate destructive group). | Overview metrics, tabs for Navigation/States/Errors, event table, filters, confirmation dialog. |

## Cross-screen command placement corrections

### Global commands that should not be repeated per page

- Workspace search and command palette.
- Back/forward.
- Workspace health/sync status.
- Notifications and account.
- Copilot launcher.
- Export workspace snapshot.
- Setup/diagnostics entry points.

### Page-header commands

Only one route-specific primary action is allowed in the page header. Examples:

- Boards: **New board**.
- Projects: **Set active project** only after selection; otherwise no global CTA.
- Websites: **Refresh sites** or **Preview selected**, not both as primary.
- Doc management: **New session**.
- AI Setup/Fleet: **Save changes** in a sticky change bar, not a normal page-header button.

### Commands that should remain local

- Search, filter, sort, and view-mode controls for a collection.
- Selection actions for chosen rows/items.
- Per-card/per-row open, copy, and overflow actions.
- Chart-specific zoom, legend, and range controls.
- Form field validation and test results.

## Existing shell elements and disposition

| Existing element | Target disposition |
|---|---|
| Brand | Keep in app bar; compact to 160–180 px region |
| Find / Ask / Do text | Replace with one command/search surface; mode selected inside palette |
| Docs health card | Replace with compact health chip/popover; never a tall app-bar card |
| Large header search | Keep, but reduce width responsively and make it the single global search entry |
| Copilot header button | Keep as launcher/toggle |
| Go label/button | Remove or rename to an explicit action; current meaning is unclear |
| Export/download icon | Put in File menu or route-specific export group |
| Settings gear | Move to File → Setup; retain keyboard-searchable command |
| Bell/notifications | Keep |
| Sign in | Keep/account menu |
| Top Home/Work/Projects/Knowledge/Publish row | Restyle as the section strip of the hybrid ribbon |
| Left sidebar | Remove for Home/Work/Publish; conditional pane for Projects/Knowledge only |
| Breadcrumb | Keep as compact context line, but do not duplicate the H1 |
| Right “this area / next steps” rail | Remove; migrate last scan/state to page header and genuine next actions to empty states/help |
| Persistent Copilot rail | Default closed; overlay drawer at 1440; suppress on Copilot route |
| Repeated KPI band | Home only; page-specific metrics elsewhere |
| Generic `More` button | Replace with labelled overflow menu attached to the appropriate scope |
