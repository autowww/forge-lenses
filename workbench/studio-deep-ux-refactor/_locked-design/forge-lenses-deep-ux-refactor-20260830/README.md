# Forge Lenses Studio — deep UX refactor pack

**Date:** 2026-08-30  
**Input:** 15 canonical 1440×900/full-height captures, current navigation configuration snapshot, and the ribbon-session brief.  
**Output type:** design specification, implementation handoff, machine-readable backlog, and an offline interactive prototype.

## Executive decision

Forge Lenses does need a new command surface, but a literal Office clone would solve only part of the problem. The current experience is constrained by four persistent horizontal/vertical layers at once:

- top utilities and section navigation;
- a 231 px section sidebar;
- a 223 px context/“next steps” rail;
- a 351 px Copilot rail.

At the captured 1440 px width, the primary page surface is only **632 px (43.9%)** while navigation and auxiliary surfaces consume **56.1%**. Several pages then repeat workspace KPIs, section links, in-page tabs, “next steps,” and Copilot prompts. The result is not primarily a styling issue; it is an allocation-of-attention problem.

The target is a **hybrid section ribbon**:

1. **App bar** for workspace identity, global search/command palette, sync/health, notifications, and account.
2. **Section strip** for Home, Work, Projects, Knowledge, and Publish.
3. **Contextual command ribbon** with 3–5 logically grouped commands for the active route; collapsible and overflow-aware.
4. **One main work surface** with a navigation pane only where a tree/list is genuinely required.
5. **At most one auxiliary surface** at a time: details/evidence *or* Copilot, usually as an overlay drawer at 1440 px.

This approach removes duplicated wayfinding without forcing all local filters or row actions into the ribbon. Collection filters remain next to collections; item actions remain next to items; selected-item commands appear in a contextual selection toolbar.

## P0 outcomes

- Recover roughly **350–575 px** for the primary task by closing persistent Copilot and removing the generic context rail.
- Make every route’s visible and semantic H1 match the actual page, rather than the generic “Studio.”
- Keep workspace KPIs on Home only; replace them elsewhere with page-specific measures.
- Replace Work and Publish sidebars plus duplicate in-page route strips with the section ribbon.
- Reduce Home from a 9,346 px control-tower document into a decision dashboard of roughly 1–2 viewports, with deep diagnostics moved to dedicated routes.
- Turn Projects and Sites into filterable tables/list views by default; retain cards as an optional View mode.
- Reframe AI Setup and Fleet as staged setup/operations workspaces, not long documentation pages with forms embedded inside prose.
- Suppress the global Copilot rail on the dedicated Copilot page.

## Package contents

| File | Purpose |
|---|---|
| `01-research-foundations.md` | Research-backed design rules and the decisions derived from them |
| `02-screen-inventory.md` | 15-screen audit: job, visible commands, issues, ribbon candidates, content-surface actions |
| `03-target-shell-and-ia.md` | Target app shell, ribbon matrix, route mapping, pane rules, pixel budget |
| `04-screen-refactor-specs.md` | Detailed target layout and behavior for every captured screen |
| `05-responsive-accessibility-content.md` | Breakpoints, keyboard/ARIA behavior, state model, copy and visual tokens |
| `06-implementation-handoff.md` | Component architecture, rollout phases, file plan, acceptance criteria, regression risks |
| `07-cursor-master-prompt.md` | Ready-to-paste implementation prompt for Cursor Composer/agent |
| `08-validation-report.md` | Automated, static, interaction, and visual validation evidence |
| `ux-refactor-backlog.json` | P0/P1/P2 backlog in machine-readable form |
| `implementation/ribbonConfig.ts` | TypeScript reference model for routes, tabs, groups, commands, and responsive priorities |
| `implementation/acceptance-checklist.md` | Testable release gate |
| `prototype/index.html` | Offline interactive reference prototype |
| `prototype/styles.css` | Prototype visual system and responsive shell |
| `prototype/app.js` | Prototype navigation/ribbon behavior |
| `prototype/qa_playwright.py` | Repeatable 15-route × 3-viewport smoke and render harness |
| `prototype/screenshots/` | Nine reviewed desktop, compact, and mobile captures |
| `validation-results.json` | Machine-readable results for 45 route/viewport checks |
| `MANIFEST.sha256` | SHA-256 checksums for all packaged files |

## Validation status

The reference prototype was rendered on all 15 routes at 1440×900, 1024×768, and 390×844. All **45 route/viewport checks** and all core interaction smoke checks passed. See `08-validation-report.md` and `validation-results.json` for evidence and limitations.

## Important scope boundary

The uploaded archive contains capture and navigation-analysis assets, not the Forge Lenses application source. Therefore this pack does **not** claim production code changes. It gives the coding agent enough specificity to refactor the real repository without inventing backend capabilities or changing route contracts.

## Recommended implementation order

1. Shell width recovery and page identity correction.
2. Work ribbon pilot and duplicate-navigation removal.
3. Home decomposition and page-specific KPI policy.
4. Projects/Sites collection views.
5. Settings workspaces: AI Setup and Fleet.
6. Knowledge/Publish deep routes and contextual tabs.
7. Responsive, keyboard, accessibility, telemetry, and feature-flag rollout.

