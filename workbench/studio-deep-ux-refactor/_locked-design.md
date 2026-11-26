# Forge Lenses Studio deep UX — locked design (W00)

Canonical pack: [`_locked-design/forge-lenses-deep-ux-refactor-20260830/`](_locked-design/forge-lenses-deep-ux-refactor-20260830/). Visual SoT for 15 screens: [`_locked-design/forge-lenses-all-screens-single-html/`](_locked-design/forge-lenses-all-screens-single-html/).

## Hybrid section ribbon (not Office clone)

| Layer | Height | Behavior |
|-------|--------|----------|
| App bar | 44 px | Workspace, unified search/command, compact health, account, Copilot launcher |
| Section strip | 32 px | **Route links** in `<nav aria-label="Studio sections">` — Home, Work, Projects, Knowledge, Publish, View |
| Command panel | 68 px (0 collapsed) | Grouped ribbon commands; overflow; collapse persisted |
| Context line | 28–32 px | Breadcrumb, scope, freshness, page status — not a second H1 |

Copilot and details/evidence use **overlay drawers** (`AuxiliarySurfaceHost`); mutually exclusive below 1920 px. No permanent generic context rail.

## Section links, not tabs

- Section strip entries are **`NavLink` / `<a>`** with `aria-current="page"`. **Never** `role="tab"` on route-changing chrome.
- ARIA tabs only for **in-place** command-panel modes (View / Help) that do not change the URL.
- Restyle [`TopNavigation.tsx`](../../lenses-enterprise/src/components/TopNavigation.tsx); delete/replace [`StudioRibbon.tsx`](../../lenses-enterprise/src/components/StudioRibbon.tsx) tablist scaffold.

## NavMode required

Ribbon resolution signature:

```text
resolveRibbon(routeId, NavMode, flags, scope) → view model
```

Use [`resolveTopSection`](../../lenses-enterprise/src/nav/resolveNavSection.ts)(pathname, search, **mode**). Flow vs Artifacts changes active section/crumbs for Timeline, roadmap-section, Boards, methodology readiness. Do **not** copy pack `ribbonConfig.ts` verbatim into `src/`.

## Remainder IA (integration patterns)

| Pattern | Meaning |
|---------|---------|
| **P** | Pack spec — full 04 layout for the 15 capture routes |
| **S** | Shell inherit — ribbon chrome + registry H1; keep page body |
| **C** | Child/detail — parent section; session/editor tools |
| **L** | Lab/exception — minimal shell (Virtual Camera) or Help/Labs overflow |
| **X** | External/classic — real `href` outside SPA (e.g. `/roadmaps/summary`) |

Full route ↔ pattern map: [`ingest/route-map.json`](ingest/route-map.json). Command ids: [`ingest/command-namespace.md`](ingest/command-namespace.md).

**Remainder highlights:** Spec Flow (`/plan?tab=spec-board`), Docs Health family under Projects Explore, board editor, Foundry run, wizard sessions, `/environments` (needs `sr.publish.environments` registry row in A01).

**Do not:** sixth top section for Docs Health; fake health/freshness metrics; rename routes or `SR.*` ids.

## Feature flags (default off until I04 operator cutover)

| Flag | Purpose |
|------|---------|
| `LENSES_RIBBON_NAV` | App bar + section strip + command panel |
| `LENSES_AUX_DRAWERS` | Copilot/details overlay host (after ribbon pilot green) |
| `LENSES_HOME_DECISION_DASHBOARD` | Decomposed Home layout |
| `LENSES_COLLECTION_TABLES` | Projects/Sites table-first collections |
| `LENSES_SETTINGS_WORKSPACES` | AI Setup / Fleet staged layouts |

Register in [`experimentalFlags.ts`](../../lenses-enterprise/src/util/experimentalFlags.ts) as `VITE_LENSES_*`. Sibling **`StudioShellV2`** in `Layout.tsx` behind flags — do not sprinkle conditionals through legacy chrome.

## Denylist (all leaves)

- Paste prototype / all-screens HTML into production
- Copy pack `implementation/ribbonConfig.ts` into `src/` without NavMode adaptation
- `role="tab"` on section strip
- Invent backend fields or compliance claims
- Default flags on or delete legacy shell without I04 operator go-ahead
- Kitchensink consumer edits for shell chrome
