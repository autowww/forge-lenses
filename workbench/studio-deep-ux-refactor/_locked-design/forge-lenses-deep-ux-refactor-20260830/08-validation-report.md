# 08 — Validation report

**Validated:** 2026-08-30  
**Artifact:** offline reference prototype and implementation handoff  
**Scope:** structural, responsive, interaction, syntax, and visual-reference validation. This is not a production repository test run because the uploaded prep archive contains no application source.

## Automated route and viewport checks

The included Playwright harness rendered all **15 canonical routes** at three widths:

| Viewport | Purpose |
|---|---|
| 1440×900 | Canonical desktop shell and primary work-surface budget |
| 1024×768 | Compact ribbon, command prioritization, and one-column transitions |
| 390×844 | Mobile section selector, reflow, contained wide data surfaces, and drawer behavior |

That produced **45 route/viewport checks**, all passing.

Each route/viewport verifies:

- exactly one visible H1;
- no duplicate DOM IDs;
- no page error or console error;
- no document-level horizontal overflow;
- auxiliary drawer closed by default;
- every visible button has an accessible name;
- the mobile section selector is present at mobile width;
- the main canvas retains a useful dominant width at desktop and compact widths.

## Interaction smoke checks

All checks passed:

- collapse and re-expand ribbon;
- open and close command palette;
- open and close Copilot drawer;
- open and close ribbon overflow;
- open mobile section menu;
- navigate from Home to Plan through the mobile menu;
- complete the sequence without a page error.

## Static checks

| Check | Result |
|---|---|
| `node --check prototype/app.js` | Pass |
| Python compile for `prototype/qa_playwright.py` | Pass |
| Strict TypeScript compile for `implementation/ribbonConfig.ts` | Pass |
| JSON parse for `ux-refactor-backlog.json` | Pass |
| JSON parse for `validation-results.json` | Pass |
| HTML parser / local asset-reference check | Pass |

## Visual evidence reviewed

The package includes nine generated captures:

- Home — desktop and mobile;
- Plan summary — desktop and mobile;
- Projects — desktop;
- AI Setup — desktop and mobile;
- Timeline — compact and mobile.

The final visual review confirmed:

- the main canvas dominates at 1440 px;
- no generic context rail or default inline Copilot remains;
- command groups stay compact and overflow instead of wrapping;
- page identity and active section remain clear;
- Projects presents a collection-first table;
- AI Setup is staged with a persistent, contained save state;
- the Timeline keeps its wide analytical canvas inside an intentional horizontal scroller while its mobile toolbar reflows without clipping the document.

## Corrections made during QA

1. Removed a duplicated click handler that toggled the ribbon overflow twice.
2. Added safe in-memory storage fallback for restricted/offline document origins.
3. Added mobile grid-item containment for the AI Setup tab/form workspace.
4. Contained and then reflowed the Timeline toolbar on mobile.
5. Corrected mobile menu smoke-test targeting and asynchronous route assertion.

## Deliberate limitations

- Fixture content illustrates hierarchy and states; it does not claim live workspace truth.
- Most mutating commands remain non-destructive toast demonstrations.
- This pass does not replace production unit/integration tests, feature-flag validation, axe automation, 400% zoom checks, screen-reader testing, Electron testing, or real telemetry review.
- Production acceptance remains governed by `implementation/acceptance-checklist.md`.

The machine-readable evidence is in `validation-results.json`; the repeatable harness is `prototype/qa_playwright.py`.
