# Forge Lenses Studio — Ribbon navigation analysis (baseline)

**Date:** 2026-08-30  
**Scope:** Enterprise Studio shell (`lenses-enterprise/`) — refactor toward Office-like ribbon navigation.

## Executive summary

Forge Lenses Studio today uses a **three-band shell**: header utilities, **five primary tabs** (Home / Work / Projects / Knowledge / Publish), a **section sidebar**, breadcrumb bar, main column, evidence rail, and a persistent **Copilot rail**. This is closer to **SharePoint / VS Code** than Microsoft Office.

An Office-like **ribbon** consolidates **contextual commands** (what you can do on this screen) into labeled groups under tabs, while **wayfinding** (where you are) stays in a compact app bar. The refactor should **not** duplicate navigation in both ribbon and sidebar — the sidebar should shrink or become a **navigation pane** only where deep IA is needed (Projects tree, Knowledge docs).

## Current IA (3 levels)

| Level | Control | Source |
|-------|---------|--------|
| L1 | Primary tabs: Home, Work, Projects, Knowledge, Publish | `navigationConfig.ts` → `topNavPrimary` |
| L2 | Section sidebar (8–14 links per tab) | `getSideNavEntries()` |
| L3 | Main screens (React routes) | `studioRouteRegistry.ts` + `App.tsx` |

**Settings** (gear) is orthogonal: Setup / Governance / Labs groups via `getSettingsGearMenuSections()`.

### Pain points (ribbon refactor drivers)

1. **Split attention** — Top tabs + sidebar + breadcrumb + command bar (⌘K) + page-level action rows compete for the same vertical space.
2. **Weak command surfacing** — Primary actions are buried in page bodies or overflow menus; Office ribbons expose **Home / Insert / View** style groups per context.
3. **Sidebar overload** — Work section lists 11+ links including advanced WBS/roadmap entries; ribbon can host **View** switches (Today / Plan / Boards / Timeline) as a single contextual tab.
4. **Copilot rail** — Persistent right rail (~320px) reduces main width; ribbon design should assume **collapsible Copilot** or **Ask** group on the ribbon.
5. **Duplicate journeys** — Home sidebar repeats Work shortcuts (Today, Boards, Projects).

## Proposed ribbon model (target)

### App bar (fixed, ~40px)

- **File** menu: workspace, export, settings entry, quit (Electron)
- **Quick access**: Back/forward, workspace name, global search (⌘K)
- **Account / Copilot toggle** (right)

### Ribbon tabs (contextual by L1 section)

| Ribbon tab | When active | Example groups |
|------------|-------------|----------------|
| **Home** | `home` section | Clipboard (refresh scan), Navigate (Today, Boards), Reports (charts) |
| **Work** | `work` section | Plan (summary, story, source), Execute (boards, timeline), Analyze (matrix, WBS) |
| **Project** | `projects` section | Scope (picker), Dashboard, Charts, Strategy, Notes |
| **Knowledge** | `knowledge` section | Learn (tutorials, docs), Evidence, Govern (decisions, readiness), Labs (Foundry) |
| **Publish** | `publish` section | Sites, Browse, Stories (blog), Pipeline, Doc management |
| **View** | always | Flow/Artifacts lens, compare mode, evidence rail, Copilot rail, density |
| **Help** | always | Tutorials, release notes, UX diagnostics |

### What moves off the sidebar

- **In-ribbon tabs** replace most L2 sidebar links for Work and Publish.
- **Sidebar becomes optional navigation pane** for: project list, doc tree, board list — not duplicate text links.
- **Breadcrumb** stays; may shorten when ribbon shows active view.

### Components to introduce

| Component | Role |
|-----------|------|
| `StudioRibbon.tsx` | Tab strip + panel host |
| `RibbonTab.tsx` | Tab button |
| `RibbonGroup.tsx` | Labeled button cluster (Office group) |
| `RibbonCommand.tsx` | Icon + label button, split button, dropdown |
| `useRibbonContext()` | Maps route → active ribbon tab + visible groups |
| `ribbonConfig.ts` | Declarative groups/commands per `TopSectionId` + route |

### Files to touch (implementation phase)

- `lenses-enterprise/src/components/Layout.tsx` — insert ribbon below header, collapse sidebar width
- `lenses-enterprise/src/components/TopNavigation.tsx` — migrate to ribbon tabs or merge
- `lenses-enterprise/src/nav/navigationConfig.ts` — split **nav** vs **ribbon commands**
- `lenses-enterprise/src/enterprise-shell.css` — ribbon height tokens (~96–120px expanded)
- `lenses-enterprise/src/components/SectionSidebar.tsx` — reduce to pane mode
- Per-page action rows — dedupe into ribbon groups

## Main screens captured (L3)

Fifteen canonical screens from `main-screens.json` (UX PDCA manifest parity):

1. home-overview  
2. work-plan-summary, work-boards, work-timeline, work-matrix  
3. projects  
4. search, copilot  
5. ai-setup, fleet-settings, ux-insights  
6. knowledge-evidence, knowledge-tutorials  
7. publish-websites, publish-doc-management  

Each snapshot folder contains:

- `viewport.png` — 1440×900 above-the-fold  
- `full-height.png` — expanded scroll roots, full document height (cap `STUDIO_UX_MAX_CAPTURE_HEIGHT`, default 12000px)  
- `capture.json` — metadata (scroll height, H1, URL)

## Lightweight UX principles (for refactor)

1. **One primary job per screen** — ribbon shows only commands for that job; demote inspect/labs.
2. **Progressive disclosure** — advanced Work (matrix, WBS) under **Work → Analyze** ribbon group, not default sidebar.
3. **Consistent group labels** — Clipboard, Navigate, Scope, Execute, Publish, Inspect (mirror Office vocabulary).
4. **Keyboard** — retain ⌘K; ribbon shortcuts Alt+key hints optional phase 2.
5. **Density** — `View` ribbon toggle for compact/comfortable; no new features in phase 1.
6. **Accessibility** — `role="tablist"` on ribbon; groups as `role="toolbar"` with `aria-label`.

## Risks

| Risk | Mitigation |
|------|------------|
| Ribbon eats vertical space | Collapsible ribbon (double-click tab); remember state in localStorage |
| Electron window chrome | Test `WindowChrome.tsx` + ribbon together |
| Mobile / narrow | Below 1024px fall back to current sidebar + hamburger |
| Command duplication | Single `ribbonConfig.ts` source; pages emit no duplicate header actions |

## Suggested implementation phases

1. **Design** (ChatGPT / Figma) — wireframes per L1 tab using attached screenshots  
2. **Scaffold** — `ribbonConfig.ts` + `StudioRibbon` shell, feature flag `LENSES_RIBBON_NAV=1`  
3. **Work tab pilot** — migrate Plan/Boards/Timeline commands  
4. **Sidebar pane** — projects list only  
5. **Rollout** — remaining tabs + remove redundant sidebar links  
6. **PDCA** — re-run UX capture gates (`fl-studio-ux-pdca`)

## Reference layout (ASCII)

```
┌─ App bar: File | ← → | Workspace | Search ⌘K | Account ─────────────────────┐
├─ Ribbon: [Home][Work][Project][Knowledge][Publish]  [View][Help] ───────────┤
│  ┌─ Plan ─┐ ┌─ Execute ─┐ ┌─ Analyze ─┐                                     │
│  │ Summary│ │ Boards   │ │ Matrix   │                                       │
│  │ Today  │ │ Timeline │ │ WBS      │                                       │
│  └────────┘ └──────────┘ └──────────┘                                       │
├─ Breadcrumb ─────────────────────────────────────────────────────────────────┤
├── Nav pane ──┬── Main content (.le-page--main) ──────┬── Copilot (opt) ─────┤
│  (optional)  │                                        │                      │
└──────────────┴────────────────────────────────────────┴──────────────────────┘
```
