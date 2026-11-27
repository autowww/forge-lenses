# M02 — Narrow requirements layout

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P11 — Hardening (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: M01 (green in `STATUS.md`, `2ca61b8`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/styles/clear-requirements.css` — the `@media (max-width: 700px)` block sets `.lc-filter-tabs button` to `flex: 1 1 0` and `min-width: 0`, which lets "Needs you" and "In progress" wrap.
2. `lenses-enterprise/src/features/clear/styles/clear-flow.css` — `.lc-flow-grid` has `min-width: 1050px`, so a 390 px or 768 px screen pans sideways.
3. `lenses-enterprise/src/features/clear/requirements/RequirementFlow.tsx` — the scroll region is `.lc-flow-scroll`.
4. `lenses-enterprise/src/features/clear/requirements/RequirementFlow.test.tsx` — existing flow tests. Add the named test here; do not change the others.
5. `lenses-enterprise/src/features/clear/requirements/viewState.ts` — a missing `view` stays `flow`. Do not change this file.
6. `docs/prompts/fl-clear-ui-pdca/IMPLEMENTATION-MAP.md` — the 390 px notes. This leaf keeps Flow as the default and adds a visible hint.

### Contract excerpt

Below 700 px, each filter label stays on one line. The tab strip may scroll sideways. The buttons use `white-space: nowrap` and `flex: 0 0 auto`.

The address with no `view` still opens Flow. Inside `.lc-flow-scroll`, before the grid, a paragraph with class `lc-flow-pan-hint` reads exactly `Swipe sideways to see the later phases.` It is `display: none` by default. At `max-width: 1100px` it is `display: block`, `position: sticky`, and `left: 0`, so it stays at the left edge while the columns pan. That width covers 390 px and 768 px.

## Allowlist

- `lenses-enterprise/src/features/clear/styles/clear-requirements.css` — edit
- `lenses-enterprise/src/features/clear/styles/clear-flow.css` — edit
- `lenses-enterprise/src/features/clear/requirements/RequirementFlow.tsx` — edit
- `lenses-enterprise/src/features/clear/requirements/RequirementFlow.test.tsx` — edit
- `lenses-enterprise/src/features/clear/requirements/RequirementsToolbar.test.tsx` — edit

## Denylist

- Any file not in the allowlist.
- A change to `viewState.ts` or the default view.
- A new breakpoint in `clear-ui.css`.
- A fetch or a timer.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** Filter labels do not wrap at 700 px. The flow tells a narrow screen to swipe, and a wide screen hides that sentence.

**Named tests.**

- `test_filter_labels_stay_on_one_line` in `RequirementsToolbar.test.tsx`. Read `clear-requirements.css` the same way that file already reads source if it does; otherwise `readFileSync` the stylesheet. The `@media (max-width: 700px)` block's `.lc-filter-tabs button` rule contains `white-space: nowrap` and `flex: 0 0 auto`.
- `test_the_flow_says_to_swipe_on_a_narrow_screen` in `RequirementFlow.test.tsx`. Render the flow the way an existing test does, with at least one requirement. The region contains the text `Swipe sideways to see the later phases.` Read `clear-flow.css`. Outside any media query, `.lc-flow-pan-hint` is `display: none`. The `@media (max-width: 1100px)` block sets `.lc-flow-pan-hint` to `display: block`.

**Expected red-first failure:** `test_the_flow_says_to_swipe_on_a_narrow_screen` does not find `Swipe sideways to see the later phases.` Write both tests before the hint and the nowrap rule exist.

## Do

1. Write both tests. Run the check command. Confirm the expected failure and keep the output.
2. Add the nowrap rule and the hint.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/requirements/RequirementFlow.test.tsx src/features/clear/requirements/RequirementsToolbar.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh M02
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: M02
RESULT: green | red
FILES CHANGED:
- path (new|edit, +N/-M)
RED OUTPUT (before implementation):
<last 15 lines>
GREEN OUTPUT (check command):
<last 15 lines>
GATE OUTPUT:
<last 10 lines>
DEVIATIONS FROM THE LEAF:
- none | what and why
OPEN QUESTIONS:
- none | question
```

## Adjust

If the check fails, fix the implementation and re-run the same command. Do not weaken a named test. Do not edit this leaf. If a file outside the allowlist must change, stop and name it.

## Adjust log

- (none)
