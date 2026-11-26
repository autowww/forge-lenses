# C03 — Swimlanes by repository or agent, with lanes that fold to a per-phase count and never drop or repeat a requirement

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P3 — Requirements flow (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: C02 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/requirements/flowModel.ts` — `columnsFor`, `FlowColumn`, `PHASE_CAPTIONS`. You add the lane model here.
2. `lenses-enterprise/src/features/clear/requirements/RequirementFlow.tsx` — the five-column grid. You add grouping to it.
3. `lenses-enterprise/src/features/clear/requirements/RequirementFlow.test.tsx` — the existing tests. They must stay green and you must not edit them.
4. `lenses-enterprise/src/features/clear/requirements/RequirementCard.tsx` and `testing/sampleList.ts` (test data only).
5. `lenses-enterprise/src/features/clear/api/requirements.ts` — `RepoSummary`, `RequirementItem`, `PhaseSummary`.
6. `lenses-enterprise/src/features/clear/styles/clear-flow.css` and `styles/featureStyles.test.ts` (the rules every stylesheet there must meet).
7. `lenses-enterprise/eslint.config.js` — `react-refresh/only-export-components` (a `.tsx` file exports components only) and `react-hooks/set-state-in-effect` (no `setState` called synchronously in an effect body).

### What this leaf builds

The flow can be read as one grid, or split into horizontal lanes: one per repository, or one per agent. A lane can be folded, and then shows how many requirements it has in each phase instead of the cards. Grouping is a way of reading the same list: every requirement is shown exactly once, whatever the grouping.

### Contract

Additions to `flowModel.ts`:

```ts
export type Grouping = 'none' | 'repository' | 'agent'
export const GROUPINGS: readonly Grouping[] = ['none', 'repository', 'agent']
export type FlowLane = { id: string; label: string; items: RequirementItem[] }
export function lanesFor(grouping: Grouping, repos: RepoSummary[], items: RequirementItem[]): FlowLane[]
```

- `none`: one lane, `{ id: 'all', label: 'All requirements', items }`, even when `items` is empty.
- `repository`: one lane per repository that has at least one item. Lanes for repositories named in `repos` come first, in the order of `repos`; a repository that appears only on items comes after them, in order of first appearance. `id` is `repo:<name>`, `label` is the name.
- `agent`: one lane per non-empty `agent` value, in order of first appearance, `id` `agent:<name>`, `label` the name. Items with an empty `agent` form a last lane `{ id: 'agent:', label: 'Unassigned' }`, present only when there are such items.
- Inside a lane, items keep the order of `items`. Across the lanes of one grouping every item appears exactly once.

`FlowCell.tsx` (new) — `FlowCell({ phase, items, folded, showRepo, blockedBy, onInspect })`, props `{ phase: PhaseSummary; items: RequirementItem[]; folded?: boolean; showRepo?: boolean; blockedBy?: string; onInspect: (key: string) => void }`. It renders one cell, and replaces the cell markup that is inline in `RequirementFlow.tsx` today:

```html
<!-- not folded, with items -->
<div class="lc-flow-cell" data-phase="{id}" role="group" aria-label="{label}">…cards…</div>
<!-- not folded, no items -->
<div class="lc-flow-cell lc-flow-cell--empty" data-phase="{id}" role="group" aria-label="{label}">
  <span class="lc-sr-only">No requirements in {label}</span>
</div>
<!-- folded, with items: no cards -->
<div class="lc-flow-cell lc-flow-cell--folded" data-phase="{id}" role="group" aria-label="{label}">
  <span class="lc-lane-summary">{n} <span class="lc-sr-only">requirements</span></span>
</div>
<!-- folded, no items -->
<div class="lc-flow-cell lc-flow-cell--folded lc-flow-cell--empty" data-phase="{id}" role="group" aria-label="{label}">
  <span class="lc-sr-only">No requirements in {label}</span>
</div>
```

The hidden word is `requirement` for exactly one.

`Swimlane.tsx` (new) — `Swimlane({ lane, phases, folded, onToggle, showRepo, blockedBy, onInspect })`, props `{ lane: FlowLane; phases: PhaseSummary[]; folded: boolean; onToggle: (laneId: string) => void; showRepo?: boolean; blockedBy?: string; onInspect: (key: string) => void }`:

```html
<div class="lc-swimlane" data-lane="{lane.id}" role="group" aria-label="{lane.label}">
  <div class="lc-lane-label">
    <button type="button" class="lc-lane-toggle" aria-expanded="{true when not folded}">
      <span class="lc-lane-toggle__name">{lane.label}</span>
      <span class="lc-lane-toggle__count">{n} <span class="lc-sr-only">requirements</span></span>
    </button>
  </div>
  <!-- one FlowCell per phase, in the order of `phases`, holding the lane's items of that phase -->
</div>
```

- The toggle calls `onToggle(lane.id)`. The lane does not hold its own fold state.
- The cells come from `columnsFor(phases, lane.items)`.

`RequirementFlow.tsx` (edit) — two new optional props: `grouping?: Grouping` (default `'none'`) and `repos?: RepoSummary[]` (default `[]`).

- `grouping` `'none'`: the markup is exactly what it is today (`lc-flow-head`, one `lc-flow-row`), with the cells now rendered by `FlowCell`. No corner, no lane, no lane toggle.
- Otherwise: the grid has the classes `lc-flow-grid lc-flow-grid--lanes`; the head starts with `<div class="lc-flow-corner" aria-hidden="true"></div>` before the five phase headers; and below the head there is one `Swimlane` per lane of `lanesFor(grouping, repos, placed items)` instead of the `lc-flow-row`.
- Phase header counts are the totals across all lanes, as today. The notice for unplaced requirements is unchanged, and unplaced items are in no lane.
- Fold state lives here: which lane ids are folded. All lanes start expanded. Changing `grouping` expands every lane again; do this without an effect (for example keep the grouping the fold set belongs to beside the set, or give the lane list a `key`).

`styles/clear-flow.css` (edit, keep it under 300 lines):

- `.lc-flow-grid--lanes .lc-flow-head` and `.lc-swimlane`: `display: grid; grid-template-columns: 150px repeat(5, minmax(0, 1fr))`. Lanes are separated by a 1px `--lc-border` top border.
- `.lc-flow-corner` and `.lc-lane-label`: `--lc-surface` background and a right border; they may use `position: sticky; left: 0` so the lane name stays visible while the grid pans. Nothing else is sticky or fixed.
- `.lc-lane-toggle`: a full-width, left-aligned button with no default chrome; the name in weight 600, wrapping long names (`overflow-wrap: anywhere`); the count below it in 12px `--lc-muted`; hover background `--lc-subtle`.
- `.lc-flow-cell--folded`: `min-height: 0`, centred content. `.lc-lane-summary`: 13px, `--lc-muted`.
- At `max-width: 700px` the label column is `104px`.
- Tokens only; every selector contains an `.lc-` class (`featureStyles.test.ts` enforces this).

## Allowlist

- `lenses-enterprise/src/features/clear/requirements/flowModel.ts` — edit (add the lane model; leave the existing exports as they are)
- `lenses-enterprise/src/features/clear/requirements/FlowCell.tsx` — new
- `lenses-enterprise/src/features/clear/requirements/Swimlane.tsx` — new
- `lenses-enterprise/src/features/clear/requirements/Swimlane.test.tsx` — new
- `lenses-enterprise/src/features/clear/requirements/RequirementFlow.tsx` — edit
- `lenses-enterprise/src/features/clear/styles/clear-flow.css` — edit

## Denylist

- Any file not in the allowlist, including `RequirementFlow.test.tsx`, `RequirementCard.tsx`, `RequirementAction.tsx`, `api/requirements.ts`, `sampleList.ts`, `clear-ui.css`, `App.tsx`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- Changing or removing an existing export of `flowModel.ts`, or the markup `RequirementFlow` renders when there is no grouping.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- Prototype data or keys (`LENSES_SEED`, `lenses-clear-v1`, `example.org`), `sessionStorage`, `localStorage`. Fold state is not persisted.
- Importing `testing/sampleList` from anything but a test file.
- `draggable`, drag events, a click handler on a non-interactive element, or a custom `role="button"`.
- Timers, effects that set state, and any new npm dependency.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** the modules exist with exactly the exports and markup in the Contract section; the named tests below pass; `RequirementFlow.test.tsx` passes unchanged.

**Named tests** in `requirements/Swimlane.test.tsx`. Render inside `MemoryRouter`. Use `sampleList()`: repositories `alpha` (eight requirements) and `beta` (three); the agent `builder` on seven requirements and no agent on four (`alpha:M1E1`, `alpha:M1E2`, `alpha:M1E3`, `alpha:M1E8`).

`describe('lanesFor')`:

- `none gives one lane holding every requirement in list order` — and with no items, still one lane, empty.
- `repository gives one lane per repository in the server's repository order` — `alpha` then `beta` with 8 and 3 items; reversed `repos` gives `beta` first.
- `a repository with no requirements gets no lane`
- `a requirement whose repository the list does not name still gets a lane, after the named ones`
- `agent gives one lane per agent in order of first appearance, with Unassigned last` — lanes `agent:builder` (7) then `agent:` labelled "Unassigned" (4), although the first requirement in the list has no agent.
- `agent gives no Unassigned lane when every requirement has an agent`
- `no grouping drops or repeats a requirement` — for each of `GROUPINGS`, the keys across lanes, sorted, equal the list's keys, sorted.

`describe('FlowCell')`:

- `folded, it shows the count and no cards` — three items: text "3", accessible text "3 requirements", no `article`, class `lc-flow-cell--folded`.
- `folded with one requirement it says requirement`
- `folded and empty, it says there are none` — "No requirements in Plan", classes `lc-flow-cell--folded` and `lc-flow-cell--empty`, no `.lc-lane-summary`.

`describe('Swimlane')`:

- `is a group named after the lane, with an expanded toggle that carries the lane's count` — the `alpha` lane: `getByRole('group', { name: 'alpha' })`; its toggle has `aria-expanded="true"` and an accessible name containing "alpha" and "8 requirements".
- `shows the lane's cards in the cells of their phases` — the `beta` lane: Build holds `beta:M1E1` and `beta:M1E2`, Review holds `beta:M1E3`, Define, Plan and Release are empty.
- `folded, it shows a count per phase and no cards` — the `alpha` lane: `aria-expanded="false"`, no `article`, counts 1, 2, 3, 1, 1 in phase order.
- `the toggle calls onToggle with the lane id` — `repo:alpha`.

`describe('RequirementFlow with swimlanes')`:

- `without a grouping it renders no lane, no corner and no toggle`
- `grouped by repository it renders a corner and one lane per repository` — the grid has the class `lc-flow-grid--lanes`; `.lc-flow-corner` is the first child of the head and is `aria-hidden`; two `[data-lane]` groups, `repo:alpha` then `repo:beta`; no `.lc-flow-row`.
- `grouped by agent it renders builder, then Unassigned`
- `phase header counts cover all lanes` — the Build header still says "5 requirements".
- `every requirement appears once across the lanes` — eleven `article` elements, eleven distinct `data-key` values, for both groupings.
- `folding a lane hides its cards and leaves the other lane alone` — after a click on the `alpha` toggle: three `article` elements remain, all inside the `beta` lane; the `alpha` toggle says `aria-expanded="false"`; a second click brings back eleven.
- `changing the grouping expands every lane again` — fold `alpha`, re-render with `grouping="agent"`: every toggle is expanded; re-render with `grouping="repository"`: the `alpha` toggle is expanded.
- `requirements it cannot place are in no lane and are still named` — the `status` notice is present and the unplaced item's key is on no `article`.

**Expected red-first failure:** the test file fails to import the modules under test (`Failed to resolve import "./Swimlane"` or `"./FlowCell"`).

## Do

1. Write `Swimlane.test.tsx`. Run the check command from `lenses-enterprise/`. Confirm the failure is the expected one and keep the output.
2. Add the lane model to `flowModel.ts`, write `FlowCell.tsx` and `Swimlane.tsx`, add grouping to `RequirementFlow.tsx`, add the styles.
3. Run the check command until green, then the type check, then lint, then the gate.

Write readable, normally formatted code and CSS (one declaration per line). Do not compress logic onto one line to save lines.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear
```

Then the type check (vitest does not type-check), from `lenses-enterprise/`:

```
npx tsc -p tsconfig.clear.json
```

Then lint, from `lenses-enterprise/`:

```
npx eslint src/features/clear
```

Then the gate, from the repository root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh C03
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: C03
RESULT: green | red
FILES CHANGED:
- path (new|edit, +N/-M)
RED OUTPUT (before implementation):
<last 15 lines>
GREEN OUTPUT (check command):
<last 15 lines>
TYPE CHECK OUTPUT:
<last 10 lines, or "clean">
LINT OUTPUT:
<last 10 lines, or "clean">
GATE OUTPUT:
<last 10 lines>
DEVIATIONS FROM THE LEAF:
- none | what and why
OPEN QUESTIONS:
- none | question
```

## Adjust

- If the check is red after your implementation, fix the implementation inside the allowlist. Do not touch the tests' assertions.
- If an existing test in `RequirementFlow.test.tsx` goes red, your change altered the ungrouped markup: restore it. Do not edit that file.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
