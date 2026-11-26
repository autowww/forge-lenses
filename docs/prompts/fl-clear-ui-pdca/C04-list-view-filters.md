# C04 — The filter model and the List view: a real table of the same requirements, with the same action as the card

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P3 — Requirements flow (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: C03 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/api/requirements.ts` — `RequirementItem`, `PhaseSummary`.
2. `lenses-enterprise/src/features/clear/requirements/RequirementAction.tsx` — the action shown on a card. The table shows the same component.
3. `lenses-enterprise/src/features/clear/requirements/RequirementCard.tsx` and `RequirementFlow.test.tsx` — the conventions of this folder (queries by role, `MemoryRouter`, items taken from `sampleList()` by key).
4. `lenses-enterprise/src/features/clear/requirements/testing/sampleList.ts` — test data only.
5. `lenses-enterprise/src/features/clear/ui/Badge.tsx` — `Badge`, `stateTone`.
6. `lenses-enterprise/src/features/clear/styles/clear-flow.css` (style conventions) and `styles/featureStyles.test.ts` (rules every stylesheet there must meet; your new stylesheet is picked up automatically).
7. `lenses-enterprise/eslint.config.js` — a `.tsx` file exports components only; helpers go in `filters.ts`.

### What this leaf builds

Two things the Requirements page will use: the model behind the four filter tabs, and the List view, which shows the filtered requirements as a table for people who prefer rows to a board. Nothing here is mounted in the app yet.

Rules from the design contract:

- The filters read server fields. They do not interpret titles or labels.
- The three specific filters split the list: every requirement is in exactly one of Needs you, In progress and Shipped, so their counts add up to All.
- The List view is a real `table`. A row is not a click target; the title is a button and the action is a link.
- On a narrow screen each row stacks into a block, with every value labelled by its column name.

### Contract

`filters.ts`:

```ts
export const FILTER_IDS = ['all', 'needs_you', 'in_progress', 'shipped'] as const
export type FilterId = (typeof FILTER_IDS)[number]
export const FILTER_LABELS: Record<FilterId, string>
export function matchesFilter(filter: FilterId, item: RequirementItem): boolean
export function requirementsInRepo(items: RequirementItem[], repo: string): RequirementItem[]
export function filterCounts(items: RequirementItem[]): Record<FilterId, number>
export function visibleRequirements(
  items: RequirementItem[],
  view: { filter: FilterId; repo: string },
): RequirementItem[]
```

- Labels: "All", "Needs you", "In progress", "Shipped".
- `matchesFilter`: `all` is always true. `shipped` is true when `state` is `shipped` or `closed`. `needs_you` is true when the item is not shipped (as just defined) and `item.needs_you === true`. `in_progress` is true when the item is neither shipped nor needs you.
- `requirementsInRepo(items, '')` returns every item; otherwise the items whose `repo` equals the name. Order is kept.
- `filterCounts(items)` counts `items` under each filter.
- `visibleRequirements` applies the repository, then the filter, and keeps the list order.

For `sampleList()` the counts are all 11, needs_you 6, in_progress 4 (`alpha:M1E2`, `alpha:M1E5`, `beta:M1E1`, `beta:M1E2`), shipped 1 (`alpha:M1E8`).

`RequirementTable.tsx` — `RequirementTable({ items, phases, showRepo, blockedBy, onInspect })`, props `{ items: RequirementItem[]; phases: PhaseSummary[]; showRepo?: boolean; blockedBy?: string; onInspect: (key: string) => void }`. It imports `'../styles/clear-requirements.css'`. With no items it renders nothing.

```html
<div class="lc-table-wrap">
  <table class="lc-req-table">
    <caption class="lc-sr-only">Requirements</caption>
    <thead>
      <tr>
        <th scope="col">Requirement</th>
        <th scope="col">Phase</th>
        <th scope="col">Status</th>
        <th scope="col">Agent</th>
        <th scope="col">Next step</th>
      </tr>
    </thead>
    <tbody>
      <!-- one per item, in the order of `items` -->
      <tr data-key="{key}" data-state="{state}">
        <th scope="row" data-label="Requirement">
          <button type="button" class="lc-req-table__title" aria-haspopup="dialog">{title}</button>
          <span class="lc-req-table__meta">{epic_id}</span>
        </th>
        <td data-label="Phase">{label of the phase}</td>
        <td data-label="Status"><Badge tone={stateTone(state)}>{state_label}</Badge></td>
        <td data-label="Agent">{agent, or "Unassigned"}</td>
        <td data-label="Next step"><RequirementAction item blockedBy /></td>
      </tr>
    </tbody>
  </table>
</div>
```

- The meta span reads `{epic_id}`, or `{epic_id} · {repo}` when `showRepo` is true.
- The phase label is the `label` of the entry of `phases` whose `id` equals `item.phase`; when there is none, the phase id itself.
- "Unassigned" is wrapped in `<span class="lc-req-table__none">`.
- When `item.next_action.id === 'none'` the Next step cell holds `<span class="lc-req-table__none">{next_action.label}</span>` and no link or button.
- The title button calls `onInspect(item.key)`. There is no handler on the row or on a cell.

`styles/clear-requirements.css` (new, under 200 lines; tokens only; every selector contains an `.lc-` class):

- `.lc-table-wrap`: 1px `--lc-border` border, `--lc-radius` corners, `--lc-surface` background, `overflow-x: auto`.
- `.lc-req-table`: full width, `border-collapse: collapse`, 14px text. Cells: `--lc-space-3` by `--lc-space-4` padding, left-aligned, top-aligned, a 1px `--lc-border` line between rows and none after the last.
- Column headers: 12px, weight 600, `--lc-muted`, `--lc-subtle` background. The row header has normal weight.
- `.lc-req-table__title`: looks like text (no border or background, inherits font, left-aligned), weight 600, underlines on hover. `.lc-req-table__meta`: on its own line, 12px, `--lc-muted`. `.lc-req-table__none`: `--lc-muted`.
- Inside the table the action has no top margin: `.lc-req-table .lc-card-action { margin-top: 0 }`.
- At `max-width: 700px`: the header row is hidden visually but kept for assistive technology (clip it the way `.lc-sr-only` does; do not use `display: none`); `table`, `tbody`, `tr`, `th` and `td` are `display: block`; each row is a block with `--lc-space-3` padding and a line below it; each `td` shows its `data-label` before the value (`content: attr(data-label)`, 12px, `--lc-muted`, fixed width 96px, inline-block); cell padding shrinks to `--lc-space-1` 0.
- No animation. Nothing fixed or sticky.

## Allowlist

- `lenses-enterprise/src/features/clear/requirements/filters.ts` — new
- `lenses-enterprise/src/features/clear/requirements/filters.test.ts` — new
- `lenses-enterprise/src/features/clear/requirements/RequirementTable.tsx` — new
- `lenses-enterprise/src/features/clear/requirements/RequirementTable.test.tsx` — new
- `lenses-enterprise/src/features/clear/styles/clear-requirements.css` — new

## Denylist

- Any file not in the allowlist, including `RequirementAction.tsx`, `RequirementCard.tsx`, `flowModel.ts`, `clear-flow.css`, `clear-ui.css`, `api/requirements.ts`, `sampleList.ts`, `App.tsx`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- Prototype data or keys (`LENSES_SEED`, `lenses-clear-v1`, `example.org`), `sessionStorage`, `localStorage`.
- Importing `testing/sampleList` from anything but a test file.
- A filter that reads `title`, `state_label`, `column` or the action's label. The filters read `state` and `needs_you` only.
- `onClick` on a `tr`, `th` or `td`, `role="button"`, `tabIndex` on a row, `draggable`, a `div`-based grid in place of the table, sorting or pagination.
- Timers, effects, and any new npm dependency.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** the modules and the stylesheet exist with exactly the exports and markup in the Contract section, and the named tests below pass, together with `featureStyles.test.ts` for the new stylesheet.

**Named tests** in `requirements/filters.test.ts`:

- `the four filters are All, Needs you, In progress and Shipped, in that order`
- `needs_you follows the server's needs_you field` — true for `alpha:M1E3`, false for `alpha:M1E5`; flipping only `needs_you` on a copy flips the answer; changing only the title or the state label does not.
- `shipped holds the shipped and the closed requirements` — `alpha:M1E8` (closed), and a copy of any item with state `shipped`.
- `a shipped requirement is never in needs_you, even if the server flags it` — a copy with state `closed` and `needs_you: true` matches `shipped` only.
- `in_progress holds what is neither waiting for the person nor shipped` — exactly `alpha:M1E2`, `alpha:M1E5`, `beta:M1E1`, `beta:M1E2` in the sample.
- `every requirement is in exactly one of needs_you, in_progress and shipped` — for every sample item, and for the copies used above.
- `filterCounts counts the sample as 11, 6, 4 and 1`
- `requirementsInRepo keeps the order and treats the empty name as every repository` — `beta` gives the three beta keys in order; `''` gives all eleven; an unknown name gives none.
- `filterCounts of one repository counts only that repository` — for `beta`: all 3, needs_you 1, in_progress 2, shipped 0.
- `visibleRequirements applies the repository, then the filter, and keeps list order` — `{ filter: 'needs_you', repo: 'beta' }` gives `beta:M1E3`; `{ filter: 'needs_you', repo: '' }` gives the six keys in list order; `{ filter: 'all', repo: '' }` gives the list unchanged.

**Named tests** in `requirements/RequirementTable.test.tsx` (render inside `MemoryRouter`):

- `is a table named Requirements with the five column headers` — `getByRole('table', { name: 'Requirements' })`; column headers Requirement, Phase, Status, Agent, Next step, in order.
- `has one row per requirement, in list order, each with a row header` — eleven body rows whose `data-key` values equal the list's keys in order; each has one `rowheader`.
- `shows the title, the Epic id, the phase label, the state label and the agent` — the `alpha:M1E7` row: "Audit trail for approvals", "M1E7", "Review", "In review", "builder".
- `shows the phase label the server sent, or the phase id when the list names no such phase` — plan labelled "Planning" in `phases`; and an item whose phase is absent from `phases`.
- `shows Unassigned when the server reports no agent` — the `alpha:M1E3` row.
- `shows the repository beside the Epic id only when asked` — "M1E1 · beta" with `showRepo`; without it, no "beta" text in the row.
- `the title button calls onInspect with the key`
- `the next step is the same link the card shows` — the `alpha:M1E3` row: link "Approve plan" with `href` `/requirements/alpha%3AM1E3/plan`.
- `a blocked reason is the link's description` — the `beta:M1E1` row: `toHaveAccessibleDescription('The repository has uncommitted changes.')`.
- `a requirement with no action shows the server's label as text` — the `alpha:M1E8` Next step cell reads "Closed" and holds no link and no button.
- `blockedBy disables every action` — there is no link in the table; every button with a `data-action` is disabled and described by the given id.
- `a click on a cell does nothing, and nothing is draggable` — clicking the Phase cell does not call `onInspect`; no `[draggable]`, no `tr[tabindex]`, no `[role="button"]`.
- `every cell names its column` — in each body row the `data-label` values are Requirement, Phase, Status, Agent, Next step.
- `with no requirements it renders nothing`

**Expected red-first failure:** both test files fail to import the modules under test (`Failed to resolve import "./filters"` and `"./RequirementTable"`).

## Do

1. Write the two test files. Run the check command from `lenses-enterprise/`. Confirm the failure is the expected one and keep the output.
2. Write `filters.ts`, `RequirementTable.tsx` and `styles/clear-requirements.css`.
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
./scripts/fl-clear-ui-pdca/check-phase-gate.sh C04
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: C04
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
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
