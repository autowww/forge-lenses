# 01 — Research foundations and design decisions

## Research base

The refactor uses the following current guidance as constraints, not as visual inspiration alone.

### 1. A toolbar is for the current task, not a second site map

Microsoft Fluent 2 defines a toolbar as access to frequently used actions related to the current view or task. It recommends logical grouping, separation of destructive/status-changing actions, a non-wrapping row with overflow, and the ability to hide a toolbar when it does not support the main task.[^fluent-toolbar]

**Applied decision:** the ribbon holds stable section commands and current-route commands. It does not absorb every filter, row action, contextual link, or explanatory callout.

### 2. Navigation should stay brief, goal-oriented, and easy to minimize

Fluent Nav guidance treats navigation as high-level wayfinding, recommends brief labels, clear selection, limited hierarchy, and a tree rather than a flat nav when the hierarchy is deep. It explicitly describes navigation as something that can be minimized to free space.[^fluent-nav]

**Applied decision:** Home and Work lose the permanent left sidebar. Projects and Knowledge may retain a collapsible tree/list pane only when it represents real hierarchy or selection, not a duplicate set of links.

### 3. Supplemental content belongs in a drawer, not a permanent competing column

Fluent Drawer guidance positions drawers as secondary surfaces for supplemental information and simple actions. Persistent inline drawers are appropriate only when users need to continuously reference the secondary content.[^fluent-drawer]

**Applied decision:** Copilot and evidence/details are mutually exclusive drawers at the captured 1440 px width. The generic “this area / last scan / next steps” rail is removed; its useful state becomes a compact status region in the page header.

### 4. Progressive disclosure is mandatory for advanced controls

Progressive disclosure shows the most frequently needed options first and defers advanced or rare options, improving learnability and reducing error while preserving expert access.[^nng-progressive]

**Applied decision:** AI routing overrides, Fleet resource ceilings, WBS/roadmap legacy views, Labs, and diagnostics are visible through clear advanced sections or contextual tabs—not mixed into the primary page flow.

### 5. Responsive design should re-architect, not merely shrink

Fluent’s layout guidance uses a 4 px spacing base and describes responsive techniques including repositioning, reflow, show/hide, and re-architecting the composition at breakpoints.[^fluent-layout]

**Applied decision:** below 1024 px, the expanded ribbon is replaced by a compact command bar plus overflow. Navigation and Copilot become overlays. Tables reflow to structured list rows; the desktop four-column shell is never squeezed.

### 6. Contextual tabs should appear only when the context exists

Microsoft’s Office contextual-tab model keeps tabs hidden until a relevant object or context is active.[^office-contextual]

**Applied decision:** Search, Copilot, AI Setup, Fleet, and selected-item actions get contextual ribbon tabs/groups only on those routes or when an item is selected. They are not permanent primary tabs.

### 7. Tabs and navigation links require different semantics

The WAI-ARIA tabs pattern expects a tab to control a corresponding tab panel and defines arrow-key, Home/End, Enter/Space, `aria-controls`, and `aria-selected` behavior.[^wai-tabs] Route-changing section labels are navigation links, not tabs in the ARIA sense.

**Applied decision:** visually, Home/Work/Projects/Knowledge/Publish may look like ribbon tabs, but route changes use semantic links inside a labelled `<nav>`. Only command panels that switch in place use `role="tablist"` / `role="tabpanel"`.

### 8. Dashboards are for high-level monitoring, not exhaustive documentation

GOV.UK dashboard guidance recommends dashboards for high-level indicators and warns that dashboards can overwhelm users or force them to interpret data without clear findings.[^gov-dashboard]

**Applied decision:** Home becomes a concise attention-and-confidence dashboard. Long repository tables, standards coverage, documentation sessions, decision backlog, and diagnostic inventories move to focused routes.

## What the screenshots reveal

### Spatial allocation

The 1440 px captures have stable vertical boundaries around:

| Region | Width | Share |
|---|---:|---:|
| Section sidebar | 231 px | 16.0% |
| Primary content | 632 px | 43.9% |
| Context rail | 223 px | 15.5% |
| Copilot rail | 351 px | 24.4% |

The main task receives less than half the window. On collection, matrix, chart, and configuration screens this directly damages scanability and forces excessive vertical scrolling.

### Repetition pattern

The same concepts appear in multiple surfaces:

- Work links appear in the section sidebar, in-page route strip, right “next steps” rail, Home shortcuts, and sometimes the command center.
- Global repository/site/LOC KPIs repeat on Home, Plan, Timeline, Matrix, Projects, and Evidence even when they are unrelated to the page job.
- Copilot appears in the header, a permanent right rail, contextual prompt bubbles, and a dedicated Copilot page.
- “Last scan” appears in page content and the right rail.
- Generic `More` buttons are repeated without communicating what is inside them.

### Page-length evidence

The full-height captures expose below-the-fold job competition:

| Screen | Captured height | Main problem |
|---|---:|---|
| Home | 9,346 px | Dashboard, attention queue, documentation health, sessions, portfolio table, standards, blockers, and activity all compete on one route |
| AI Setup | 5,021 px | Provider setup, discovery, model defaults, task routing, overrides, diagnostics, and save actions are one continuous form |
| Plan summary | 3,540 px | Scope selection, scenario planning, capacity, readiness, ceremony, source, and roadmap editor are mixed together |
| Projects | 3,440 px | Dozens of nearly identical cards without search/filter/sort dominate the route |
| Timeline | 2,412 px | Navigation and generic KPIs push the actual timeline below the fold |
| Evidence registry | 1,998 px | Global metrics displace evidence-specific status and the registry itself |

## Resulting design laws for Forge Lenses

### Law A — one primary surface, one optional auxiliary surface

At 1440 px, show the main work surface plus at most one of:

- navigation tree/list;
- item details/evidence;
- Copilot.

Never show all three simultaneously. Opening one auxiliary surface closes the other unless the viewport is at least 1920 px and the user explicitly pins both.

### Law B — global status is compact; page status is specific

Global state belongs in the app bar or a health popover. Page status belongs in the page header. Metrics must explain the current task:

- Home: repositories, sites, recent commits, attention count.
- Plan: readiness, milestones at risk, blockers, unowned work.
- Evidence: proof packs, stale evidence, unlinked items, unresolved decisions.
- Sites: ready, stale, failed, unpublished.

### Law C — command placement follows scope

| Scope | Surface |
|---|---|
| Global workspace | App bar / File menu / command palette |
| Stable section command | Ribbon group |
| Route-specific primary action | Page header or contextual ribbon group, but not both |
| View filter/sort/search | Local toolbar immediately above the dataset |
| Selected-item action | Selection toolbar or details drawer |
| Row/card action | Row/card overflow or explicit inline action |
| Destructive action | Separate group and confirmation dialog |

### Law D — page identity appears before page explanation

Every route has:

1. one visible H1 matching the route;
2. one concise outcome sentence;
3. page state/freshness;
4. one primary action where appropriate;
5. the actual work surface above generic education.

Documentation moves into inline help, an info popover, or Help.

### Law E — the ribbon is adaptive

- It never wraps.
- It uses command priority to move low-priority commands into overflow.
- It can be collapsed and remembers the choice.
- It changes groups by route and selection.
- It does not make hidden features undiscoverable: overflow labels remain explicit and searchable through the command palette.

## Research references

[^fluent-toolbar]: Microsoft Fluent 2, “Toolbar — usage,” https://fluent2.microsoft.design/components/web/react/core/toolbar/usage
[^fluent-nav]: Microsoft Fluent 2, “Nav — usage,” https://fluent2.microsoft.design/components/web/react/core/nav/usage
[^fluent-drawer]: Microsoft Fluent 2, “Drawer — usage,” https://fluent2.microsoft.design/components/web/react/core/drawer/usage
[^fluent-layout]: Microsoft Fluent 2, “Layout,” https://fluent2.microsoft.design/layout
[^office-contextual]: Microsoft Learn, “Create custom contextual tabs in Office Add-ins,” https://learn.microsoft.com/en-us/office/dev/add-ins/design/contextual-tabs
[^wai-tabs]: W3C WAI-ARIA Authoring Practices, “Tabs Pattern,” https://www.w3.org/WAI/ARIA/apg/patterns/tabs/
[^nng-progressive]: Nielsen Norman Group, “Progressive Disclosure,” https://www.nngroup.com/articles/progressive-disclosure/
[^gov-dashboard]: GOV.UK Brand Guidelines, “Dashboards,” https://brand.design-system.service.gov.uk/data/dashboards/
