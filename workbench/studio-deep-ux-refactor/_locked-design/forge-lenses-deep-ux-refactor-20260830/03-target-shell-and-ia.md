# 03 — Target shell, information architecture, and ribbon model

## Target shell

```text
┌──────────────────────────────────────────────────────────────────────────────┐
│ App bar 44 px: Forge Lenses | workspace ▾ | Search / command | health | AI │
├──────────────────────────────────────────────────────────────────────────────┤
│ Section strip 32 px: Home | Work | Projects | Knowledge | Publish | View    │
├──────────────────────────────────────────────────────────────────────────────┤
│ Contextual ribbon 68 px: [group] [group] [group] [group]       Collapse ˄  │
├──────────────────────────────────────────────────────────────────────────────┤
│ Context line 28 px: breadcrumb | active scope | freshness | page status     │
├────────────── optional ──────────┬───────────────────────────────────────────┤
│ Navigation/tree pane 240 px      │ Main work surface                         │
│ only when hierarchy is needed    │                                           │
│                                  │                                           │
└──────────────────────────────────┴───────────────────────────────────────────┘
                                           Copilot/details = overlay drawer →
```

### Pixel budget

| Layer | Expanded | Collapsed | Notes |
|---|---:|---:|---|
| App bar | 44 px | 44 px | Global identity and commands only |
| Section strip | 32 px | 32 px | Visually ribbon tabs; semantically route links |
| Command panel | 68 px | 0 px | Ribbon total = 100 px expanded / 32 px collapsed |
| Context line | 28 px | 28 px | Breadcrumb, scope, freshness, page status |
| Total fixed chrome | 172 px | 104 px | Current top chrome is ~119 px before in-page duplication; collapse preserves vertical space |

The command panel can auto-collapse after meaningful downward scroll, but only when the user has not pinned it. Double-clicking the active section or using `Ctrl+F1` toggles expansion. The state is remembered per workspace.

## Semantic model

### Section strip

Home, Work, Projects, Knowledge, and Publish change routes. Implement them as links in:

```html
<nav aria-label="Studio sections">…</nav>
```

Do **not** use `role="tab"` for route-changing links.

### Command-panel modes

Within the active route, `Section commands`, `View`, `Help`, and contextual modes may switch the command panel without navigating. These may use the WAI-ARIA tab pattern when they control an in-place panel.

### Command scopes

Every command declares a scope:

- `global`: app/workspace-wide;
- `section`: reusable across routes in a section;
- `route`: specific to the current route;
- `selection`: enabled only when an item is selected;
- `view`: changes layout without changing data;
- `assist`: invokes grounded AI assistance.

This prevents page actions from being copied into multiple components.

## App bar

| Region | Contents | Behavior |
|---|---|---|
| Brand | Forge icon + “Lenses Studio” | Clicking returns Home; no duplicate H1 |
| Workspace | Active workspace name/path and switcher | Compact; path available in tooltip/popover |
| Search/command | Single combined entry for Find / Ask / Do | `Ctrl/Cmd+K`; mode appears inside palette rather than as three persistent labels |
| Health | Compact state chip such as `2 issues` | Opens health popover with Docs, scan, connectors, Fleet, AI—not a tall card |
| Copilot | Toggle drawer | Shows unread/thread state; suppressed as drawer on `/chat` |
| Utilities | Notifications, account | Export and setup move into File menu/palette |

### File menu

- Open/switch workspace
- Rescan workspace
- Export snapshot/support bundle
- Setup → AI sources, Fleet, workspace settings, access & roles, connectors
- Preferences → density, theme, keyboard
- Sign out / Quit (Electron only)

## Ribbon tab and group matrix

### Home

| Group | Commands | Priority |
|---|---|---|
| **Workspace** | Rescan workspace; Refresh data | High |
| **Attention** | Open Today; Needs attention | High |
| **Navigate** | Projects; Search | Medium |
| **Reports** | Portfolio health; Activity; Export snapshot | Medium/overflow |
| **Assist** | Ask about workspace; Open Copilot | High |

### Work

| Group | Commands | Priority |
|---|---|---|
| **Scope** | Project picker; Backlog picker; Refresh scope | High |
| **Plan** | Today; Plan summary; Story; Sources; Readiness | High, compact split/group |
| **Execute** | Boards; Timeline | High |
| **Analyze** | Matrix; WBS; Roadmaps; Compare scenarios | Medium; advanced items overflow first |
| **Actions** | New board; Open source | Route/selection dependent |
| **Assist** | Ask about plan/selection | High |

### Projects

| Group | Commands | Priority |
|---|---|---|
| **Portfolio** | All projects; Favorites; Refresh | High |
| **Scope** | Set active project; Clear scope | High; enabled by selection |
| **Explore** | Dashboard; Charts; Strategy; Notes | High after project selection |
| **Analyze** | Compare projects; Evidence | Medium |
| **Open** | Open repository; Copy path | Selection dependent/overflow |
| **Assist** | Ask about selected project | High after selection |

### Knowledge

| Group | Commands | Priority |
|---|---|---|
| **Learn** | Tutorials; Reference docs; Continue learning | High |
| **Evidence** | Workspace notes; Evidence registry; Scan evidence | High |
| **Govern** | Decisions; AI agents; Release readiness | High |
| **Build** | Blueprints Wizard | Medium; feature-flagged |
| **Labs** | Foundry; experimental tools | Low; overflow/contextual |
| **Assist** | Ask with selected evidence | High |

### Publish

| Group | Commands | Priority |
|---|---|---|
| **Sites** | All sites; Browse; Refresh outputs | High |
| **Preview** | Open preview; Copy URL; Open output folder | Selection dependent |
| **Stories** | All posts; Draft release note | Medium |
| **Delivery** | Pipeline; Environments | Medium; feature-flagged |
| **Documents** | Doc management; New hydration session | High when enabled |
| **Assist** | Draft from selected evidence/site | High |

### View

| Group | Commands |
|---|---|
| **Panes** | Navigation pane; Details/evidence drawer; Copilot drawer |
| **Density** | Comfortable; Compact |
| **Collection** | Table; Cards; Group by status |
| **Canvas** | Fit width; Full screen; Reset layout |
| **Accessibility** | Reduce motion; High-contrast preview (optional shortcut to system/theme settings) |

### Help

| Group | Commands |
|---|---|
| **Learn** | Tutorials; Keyboard shortcuts; Reference docs |
| **Health** | Workspace health; Connector status; Docs health |
| **Diagnostics** | UX insights; Agent runtime; Copy support bundle |
| **About** | Version; Release notes; Licenses |

## Contextual ribbon modes

Contextual modes are visible only on relevant routes or after a selection.

### Search

- **Scope:** workspace, active repo, file/type, date/freshness
- **Results:** relevance/freshness sort, snippets/list, open preview
- **Actions:** copy path, open containing folder, Ask about results

### Copilot

- **Thread:** new, search threads, export
- **Context:** add current page, add selection, clear context
- **Model:** provider/model, grounded mode status
- **Review:** citations, copy response, save snapshot

### AI Setup

- **Sources:** add, enable/disable, reorder
- **Test:** discover models, test connection, Try Chat
- **Routing:** defaults, task routes, advanced overrides
- **Changes:** Save, Reset, review changes

### Fleet

- **Discovery:** Scan LAN, Add server
- **Health:** refresh, probe selected, load snapshot
- **Manage:** enable, priority, resource limits
- **Changes:** Save, Reload

### Diagnostics

- **Capture:** Refresh, capture support bundle
- **Export:** Copy JSON, download JSON
- **View:** Overview, Navigation, State, Errors
- **Danger:** Clear buffer (separated and confirmed)

### Selection tabs

A selected project, site, board, evidence record, milestone, or hydration session can reveal a colored contextual group/tab. It disappears when selection is cleared. Do not leave disabled selection commands permanently visible.

## Route-to-ribbon mapping

| Route/screen | Active section | Active group | Optional pane | Copilot default |
|---|---|---|---|---|
| `/` Home overview | Home | Attention | None | Closed |
| `/plan` Plan summary | Work | Plan | None | Closed |
| `/plan?tab=today` Today | Work | Plan | None | Closed |
| `/board` Boards | Work | Execute | None | Closed |
| `/timeline` Timeline | Work | Execute | None | Closed |
| `/plan/matrix` Matrix | Work | Analyze | None | Closed |
| `/wbs*`, `/roadmap*` | Work | Analyze | Optional outline pane | Closed |
| `/projects` | Projects | Portfolio | None; details drawer on selection | Closed |
| `/projects/:name` | Projects | Explore | Optional project tree | Closed |
| `/search` | Contextual Search | Results | Facets can collapse to drawer | Closed |
| `/chat` | Contextual Copilot | Thread | Thread list + context inspector are page-owned | **Suppressed** |
| `/settings/llm` | Contextual AI Setup | Sources | None | Closed |
| `/settings/fleet` | Contextual Fleet | Discovery/Health | None | Closed |
| `/knowledge/methodology/evidence` | Knowledge | Evidence | Knowledge tree optional/collapsed | Closed |
| `/tutorials` | Knowledge | Learn | Category pane optional | Closed |
| `/websites` | Publish | Sites | Details drawer on selection | Closed |
| `/doc-management` | Publish | Documents | Session list/details layout | Closed |
| `/settings/ux-insights` | Contextual Diagnostics | Capture/View | None | Closed |

## Sidebar disposition

### Removed entirely

- Home shortcuts sidebar
- Work route sidebar
- Publish route sidebar
- Generic “this area / next steps / more links” rail

### Replaced by contextual panes

- Projects: selected project list/tree where project hierarchy exists
- Knowledge: document/evidence tree where users browse actual content hierarchy
- Search: facets pane, not navigation
- Copilot: thread list, owned by the page
- Doc management: sessions list, owned by the page

### Obsolete duplicate links

The following no longer need simultaneous sidebar entries because they are ribbon commands:

- Today, Plan summary, Boards, Timeline, Story, Sources, Matrix, WBS, Roadmaps
- All projects, project dashboard, charts, strategy, notes
- Tutorials, reference docs, workspace notes, evidence registry, decisions, agents, readiness, Foundry
- All sites, browse, posts, pipeline, environments, doc management

## Pane policy

| Viewport | Navigation pane | Details/evidence | Copilot |
|---|---|---|---|
| ≥1920 px | May be inline | May be inline | One additional pane may be pinned explicitly |
| 1366–1919 px | Inline only when essential | Overlay by default | Overlay by default; mutually exclusive with details |
| 1024–1365 px | Collapsed/overlay | Overlay | Overlay |
| 640–1023 px | Overlay | Full-height overlay | Full-height overlay |
| <640 px | Full-screen navigation sheet | Full-screen route/sheet | Full-screen route/sheet |

Opening Copilot closes the details drawer at widths below 1920 px and vice versa. The UI should explain this once through a brief toast, not silently resize the page.

## Text wireframes by section

### Home

```text
[Home ribbon: Workspace | Attention | Navigate | Reports | Assist]

Workspace overview                         Updated 4 min ago   [2 issues]
What needs your attention across delivery, evidence, and publishing.

[Repositories 41] [Sites 15] [Commits 70] [Needs attention 9]

┌─ Attention queue ───────────────────────────┬─ Recent activity ─────────────┐
│ Severity | Item | Why | Owner | Next action │ scan, publish, board events   │
│ top 5 + “View all”                          │                               │
└─────────────────────────────────────────────┴───────────────────────────────┘

[Quick actions: Today | Boards | Projects | Sites]
```

### Work

```text
[Work ribbon: Scope | Plan | Execute | Analyze | Actions | Assist]

Plan summary    [Project ▾] [Backlog ▾]       Fresh · Readiness: At risk
Assess milestones, blockers, ownership, and dependencies for this backlog.

[Readiness 68%] [At-risk milestones 3] [Blockers 5] [Unowned 7]

┌─ Milestones and horizon ────────────────────┬─ Risks and blockers ──────────┐
│ timeline / plan chart                       │ ranked action queue            │
└─────────────────────────────────────────────┴───────────────────────────────┘
┌─ Dependencies / capacity / recent decisions ────────────────────────────────┐
└──────────────────────────────────────────────────────────────────────────────┘
```

### Projects

```text
[Projects ribbon: Portfolio | Scope | Explore | Analyze | Open | Assist]

Projects (41)                 [Search projects] [Health ▾] [Sort ▾] [Table ▾]
Choose a project to set the working scope or inspect health and evidence.

□ Project               Health   Freshness   Work   Evidence   Sites   Owner
□ forge-lenses          At risk  4m          12     8          1       …
□ forge-market          Watch    11m         7      4          0       …
...

Selecting a row opens a details drawer; it does not permanently consume width.
```

### Knowledge

```text
[Knowledge ribbon: Learn | Evidence | Govern | Build | Labs | Assist]

Evidence registry            [Status ▾] [Methodology ▾] [Repo ▾] [Graph/List]
Review linked proof, freshness, gaps, and decisions.

[Proof packs 12] [Stale 4] [Unlinked 7] [Open decisions 5]

┌─ Evidence graph/list ───────────────────────┬─ Selected evidence (drawer) ──┐
│ actual evidence content above the fold      │ source, links, freshness      │
└─────────────────────────────────────────────┴───────────────────────────────┘
```

### Publish

```text
[Publish ribbon: Sites | Preview | Stories | Delivery | Documents | Assist]

Websites (15)               [Search] [Readiness ▾] [Repo ▾] [Refresh outputs]
Review build state, preview outputs, and share verified links.

□ Site                  Pages   State       Last built   Repository       …
□ forge-lenses-website  131     Ready       4m           forge-lenses     …
□ fleet-web             1       Early draft 3d           forge-fleet      …
...
```
