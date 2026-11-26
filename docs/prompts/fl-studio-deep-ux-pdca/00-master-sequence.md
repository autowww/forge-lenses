# Forge Lenses Studio deep UX PDCA — master sequence

Composer **2.5** implements waves **W00–I04** for **31** `FLUX-*` backlog items from [`ux-refactor-backlog.json`](../../workbench/studio-deep-ux-refactor/_locked-design/forge-lenses-deep-ux-refactor-20260830/ux-refactor-backlog.json).

Prerequisite: prior UX remediation waves (fl-studio-ux through ux5) complete; Studio serves on `:8080` for geometry checks (gate **SKIP**s when down).

Executor model: **Composer 2.5** (standard variant, not `-fast`).

Locked design: [`workbench/studio-deep-ux-refactor/_locked-design.md`](../../workbench/studio-deep-ux-refactor/_locked-design.md)

## Waves

| Wave | Leaves | FLUX focus |
|------|--------|------------|
| **W0** | W00 | Harness, ingest, locked design |
| **W1** | A00–A05 | Contracts: footprint splits, H1 audit, ribbon types + NavMode, command registry, scope merge, Playwright baseline |
| **W2** | B01–B13 | Shell behind flags: app bar, section strip, ribbon, drawers, Virtual Camera exception |
| **W3** | C01–C06 | Work pilot: Plan, Boards, Timeline, Matrix, remainder (Spec Flow, WBS, board editor) |
| **W4** | D01–D03 | Home dashboard, `/chat` layout, unified search |
| **W5** | E01–E05 | Projects table, preview drawer, Docs Health placement, child routes |
| **W6** | F01–F08 | Knowledge + Publish pack pages and remainder |
| **W7** | G01–G04 | AI Setup, Fleet, UX diagnostics, Help/Labs remainder |
| **W8** | H01–H04 | Responsive, a11y, shared state primitives, telemetry |
| **W9** | I01–I04 | Handbook/ADR, P2 deferrals, cutover/cleanup |

## Phase table

| Phase | Prompt | FLUX ids (primary) | Scope |
|-------|--------|-------------------|-------|
| W00 | [W00-scaffold.md](W00-scaffold.md) | — | PDCA tree, ingest, gates, cursor rule |
| A00 | A00-footprint-splits.md | — | Mechanical file splits (Copilot state, Fleet, Plan) |
| A01 | A01-identity-audit.md | SHELL-001, LENS-001 | H1 audit; `/environments` SR row; collapse duplicate H1s |
| A02 | A02-ribbon-types.md | SHELL-002 | Typed ribbon model + route-map; NavMode required |
| A03 | A03-command-registry.md | SHELL-002 | Verb commands; duplicate-ID detector |
| A04 | A04-scope-merge.md | WORK-* (scope) | Work ribbon hrefs via `mergePlanningScopeIntoTo` |
| A05 | A05-playwright-baseline.md | TEST-001 | Pack geometry + remainder H1 smoke harness |
| B01 | B01-app-bar.md | SHELL-003 | Compact 44 px app bar |
| B02 | B02-section-strip.md | SHELL-004 | Restyle TopNavigation; remove tablist ribbon |
| B03 | B03-command-panel.md | SHELL-004 | Groups, overflow, no wrap |
| B04 | B04-ribbon-collapse.md | VIEW-001 | Collapse/expand + persist |
| B05 | B05-context-line.md | SHELL-004 | Breadcrumb/scope/freshness line |
| B06 | B06-sidebar-policy.md | SHELL-005 | Hide duplicate sidebars under flag |
| B07 | B07-work-local-nav.md | WORK-001 | Hide PlanningClusterLocalNav |
| B08 | B08-aux-drawers.md | COPILOT-001 | AuxiliarySurfaceHost + Copilot drawer |
| B09 | B09-evidence-host.md | SHELL-006 | Evidence into aux host |
| B10 | B10-chat-suppress.md | COPILOT-001 | Suppress global Copilot on `/chat` |
| B11 | B11-dedupe-commands.md | SHELL-007 | No duplicate header vs ribbon commands |
| B12 | B12-shell-geometry.md | RESP-001 | Chrome height / main width tests |
| B13 | B13-virtual-camera.md | — | `minimalStudio` exception (pattern L) |
| C01 | C01-plan-summary.md | WORK-001 | Plan-specific status; no global KPI strip |
| C02 | C02-boards.md | WORK-002 | Boards collection + empty state |
| C03 | C03-timeline.md | WORK-003 | Timeline first-viewport width |
| C04 | C04-matrix.md | WORK-004 | Matrix first-viewport |
| C05 | C05-work-e2e.md | — | Work navigation scope e2e |
| C06 | C06-work-remainder.md | — | Spec Flow, WBS, roadmap-section, board editor |
| D01 | D01-home-dashboard.md | HOME-001 | Home decision dashboard; relocate Docs Health bands |
| D02 | D02-chat-layout.md | COPILOT-001 | `/chat` three-region layout |
| D03 | D03-search-unify.md | SEARCH-001 | One search query source |
| E01 | E01-projects-table.md | PROJECTS-001 | Table-first portfolio |
| E02 | E02-project-preview.md | PROJECTS-001 | Preview via aux host |
| E03 | E03-project-remainder.md | PROJECTS-001 | Explore ribbon; hide ProjectLocalNav |
| E04 | E04-docs-health-children.md | — | Docs Health master + session |
| E05 | E05-project-overflow.md | — | Branching, Forge Run, project autonomy |
| F01 | F01-evidence.md | KNOW-001 | Evidence registry |
| F02 | F02-tutorials.md | KNOW-001 | Tutorials landing states |
| F03 | F03-sites-table.md | PUBLISH-001 | Sites table-first |
| F04 | F04-doc-management.md | PUBLISH-002 | Doc management hub |
| F05 | F05-knowledge-remainder.md | KNOW-002 | Decisions, readiness, notes, embed |
| F06 | F06-foundry-wizard.md | — | Foundry, wizard, run/session |
| F07 | F07-publish-remainder.md | PUBLISH-001/002 | Browse, blog, delivery, environments |
| F08 | F08-autonomy-page.md | — | Workspace autonomy maturity |
| G01 | G01-ai-setup.md | SETUP-001 | Staged AI Setup (honor block contract) |
| G02 | G02-fleet.md | SETUP-002 | Fleet server table |
| G03 | G03-ux-insights.md | DIAG-001 | UX diagnostics dashboard |
| G04 | G04-help-remainder.md | — | Agent runtime, governance, toolset, showcase |
| H01 | H01-responsive.md | RESP-001 | Breakpoints 1024/768/390 |
| H02 | H02-a11y.md | A11Y-001 | Landmarks, focus, keyboard ribbon |
| H03 | H03-state-primitives.md | STATE-001 | Shared loading/empty/error |
| H04 | H04-telemetry.md | TELEM-001 | `studio_*` events |
| I01 | I01-handbook-adr.md | — | Handbook + ADR amend |
| I02 | I02-keytips.md | KEYTIP-001 | P2 keytips (defer if H02 red) |
| I03 | I03-wide-panes.md | WIDE-001 | P2 dual panes ≥1920 (defer if needed) |
| I04 | I04-cutover.md | CLEANUP-001 | Flag cutover only with operator go-ahead |

## FLUX backlog registry (abbreviated)

| ID | Wave | Title |
|----|------|-------|
| FLUX-SHELL-001 | A01 | Stable route identity and correct H1 |
| FLUX-SHELL-002 | A02–A03 | Typed route-to-ribbon resolver |
| FLUX-SHELL-003 | B01 | Compact app bar |
| FLUX-SHELL-004 | B02–B05 | Hybrid section ribbon |
| FLUX-SHELL-005 | B06 | Sidebar policy under flag |
| FLUX-SHELL-006 | B09 | Aux drawer host |
| FLUX-SHELL-007 | B11 | Dedupe commands |
| FLUX-HOME-001 | D01 | Home decision dashboard |
| FLUX-WORK-001–004 | C01–C04 | Work pilot pages |
| FLUX-COPILOT-001 | B08–B10, D02 | Copilot drawer + `/chat` |
| FLUX-SEARCH-001 | D03 | Unified search |
| FLUX-PROJECTS-001 | E01–E03 | Projects table + preview |
| FLUX-KNOW-001/002 | F01–F05 | Knowledge surfaces |
| FLUX-PUBLISH-001/002 | F03–F07 | Publish surfaces |
| FLUX-SETUP-001/002 | G01–G02 | AI Setup + Fleet |
| FLUX-DIAG-001 | G03 | UX insights |
| FLUX-RESP-001 | B12, H01 | Responsive geometry |
| FLUX-A11Y-001 | H02 | Accessibility |
| FLUX-STATE-001 | H03 | Shared state |
| FLUX-TELEM-001 | H04 | Telemetry |
| FLUX-TEST-001 | A05 | Regression harness |
| FLUX-VIEW-001 | B04 | Ribbon collapse |
| FLUX-KEYTIP-001 | I02 | Keytips (P2) |
| FLUX-WIDE-001 | I03 | Wide panes (P2) |
| FLUX-CLEANUP-001 | I04 | Cutover/cleanup |

Gate runner: `scripts/fl-studio-deep-ux-pdca/check-phase-gate.sh <W00|…|I04|all>`

Do not open the next ORDER leaf until the current leaf gate is green.
