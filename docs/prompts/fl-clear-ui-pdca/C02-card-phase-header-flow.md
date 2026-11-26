# C02 — Requirement card, phase headers and the five-column flow, rendered from the server's list with no client-side state derivation

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P3 — Requirements flow (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: C01 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/api/requirements.ts` — the types (`RequirementItem`, `PhaseSummary`, `PhaseId`, `NextAction`) and `requirementPath(key, section?)`.
2. `lenses-enterprise/src/features/clear/requirements/testing/sampleList.ts` — `sampleList()`, the eleven-requirement list every test in this leaf uses. Test data only; product code never imports it.
3. `lenses-enterprise/src/features/clear/ui/Badge.tsx` (`Badge`, `stateTone(state)`) and `ui/primitives.test.tsx` (test conventions of this tree).
4. `lenses-enterprise/src/features/clear/styles/clear-ui.css` lines 1 to 165 — the colour and spacing tokens (`--lc-*`), `.lc-sr-only`, and the `.lc-button` rules you reuse for the action.
5. `lenses-enterprise/src/features/clear/styles/featureStyles.test.ts` — rules every stylesheet in that directory must meet. Your new stylesheet is picked up by it automatically.
6. `lenses-enterprise/eslint.config.js` — `react-refresh/only-export-components` means a `.tsx` file exports components only. Helpers and constants go in `flowModel.ts`.

### What this leaf builds

The Requirements page will show every requirement as a card in one of five phase columns. This leaf builds the card, the action on the card, the phase headers and the grid. Later leaves add swimlanes (C03), the list view (C04), the dialogs the buttons open (C05) and the page (C08). Nothing in this leaf is mounted in the app yet.

Rules from the design contract that apply here:

- The server decides the phase, the state, the state label, whether the requirement needs the person, and the next action. The client shows them. It does not work out a phase or an action from a label or a column.
- A card moves to another phase only when the server says so. Nothing is draggable.
- Colour is never the only signal: the state is always written on the card.
- In this phase of the program a card's action does not change anything. It is a link to the section of the requirement record where the person acts.
- The grid is wider than a narrow screen. It pans inside its own region; the page never scrolls sideways.

### Contract

`flowModel.ts`:

```ts
export type CardTone = 'idle' | 'waiting' | 'running' | 'blocked' | 'done'
export function cardTone(item: RequirementItem): CardTone
export const PHASE_CAPTIONS: Record<PhaseId, string>
export type FlowColumn = { phase: PhaseSummary; items: RequirementItem[] }
export function columnsFor(
  phases: PhaseSummary[],
  items: RequirementItem[],
): { columns: FlowColumn[]; unplaced: RequirementItem[] }
```

- `cardTone` is a display choice made from server fields, checked in this order: `state === 'blocked'` gives `blocked`; `state` `shipped` or `closed` gives `done`; `state` `running` or `planning` gives `running`; `needs_you === true` gives `waiting`; anything else gives `idle`.
- `PHASE_CAPTIONS`: define "Describe the outcome", plan "Break down and approve", build "Assign and implement", review "Check the evidence", release "Approve and deliver".
- `columnsFor` returns one column per entry of `phases`, in that order, each holding the items whose `phase` equals the column's id, in the order they appear in `items`. An item whose `phase` matches no entry of `phases` goes to `unplaced`. No item is dropped and none appears twice.

`RequirementAction.tsx` — `RequirementAction({ item, blockedBy })`, props `{ item: RequirementItem; blockedBy?: string }`:

- `item.next_action.id === 'none'`: renders nothing.
- `blockedBy` given (the id of an element on the page that explains why actions are unavailable, for example a stale-data notice): a native `<button type="button" disabled>` with the action's label, classes `lc-button lc-button--compact lc-card-action`, `aria-describedby={blockedBy}`, `data-action={id}`. No link.
- Otherwise a react-router `Link` to `requirementPath(item.key, item.next_action.section)` with the action's label, `data-action={id}` and `data-enabled="true"` or `"false"`:
  - enabled: classes `lc-button lc-button--compact lc-card-action`, plus `lc-button--primary` when `item.needs_you`.
  - not enabled: classes `lc-button lc-button--compact lc-button--quiet lc-card-action`. When `blocked_reason` is not empty, a `<p className="lc-card-reason">` with the reason follows the link, and the link's `aria-describedby` is that paragraph's id (`useId`).

`RequirementCard.tsx` — `RequirementCard({ item, showRepo, blockedBy, onInspect })`, props `{ item: RequirementItem; showRepo?: boolean; blockedBy?: string; onInspect: (key: string) => void }`:

```html
<article class="lc-flow-card lc-flow-card--{tone}" data-key="{key}" data-state="{state}" aria-labelledby="{titleId}">
  <p class="lc-flow-card__meta"><span>{epic_id}</span><span class="lc-flow-card__repo">{repo}</span></p>
  <h3 class="lc-flow-card__title" id="{titleId}"><button type="button" aria-haspopup="dialog">{title}</button></h3>
  <p class="lc-flow-card__status"><Badge tone={stateTone(state)}>{state_label}</Badge><span class="lc-flow-card__agent">{agent}</span></p>
  <RequirementAction item blockedBy />
</article>
```

- The repository span is rendered only when `showRepo` is true. The agent span is rendered only when `agent` is not empty.
- The title button calls `onInspect(item.key)`.
- No element has a `draggable` attribute and there are no drag handlers.

`RequirementFlow.tsx` — `RequirementFlow({ phases, items, showRepo, blockedBy, onInspect, onOpenPhase })`, props `{ phases: PhaseSummary[]; items: RequirementItem[]; showRepo?: boolean; blockedBy?: string; onInspect: (key: string) => void; onOpenPhase: (phase: PhaseId) => void }`. It imports `'../styles/clear-flow.css'`.

```html
<div class="lc-flow-scroll" role="region" aria-label="Requirements flow" tabindex="0">
  <div class="lc-flow-grid">
    <div class="lc-flow-head">
      <!-- one per column -->
      <button type="button" class="lc-phase-head" data-phase="{id}" aria-haspopup="dialog">
        <span class="lc-phase-head__label">{label}</span>
        <span class="lc-phase-head__count">{n}<span class="lc-sr-only"> requirements</span></span>
        <span class="lc-phase-head__caption">{PHASE_CAPTIONS[id]}</span>
      </button>
    </div>
    <div class="lc-flow-row">
      <!-- one per column -->
      <div class="lc-flow-cell" data-phase="{id}" role="group" aria-label="{label}">
        <!-- the column's cards, or, when it has none: -->
        <span class="lc-sr-only">No requirements in {label}</span>
      </div>
    </div>
  </div>
  <!-- only when columnsFor reports unplaced items: -->
  <p class="lc-flow-notice" role="status">…</p>
</div>
```

- The hidden count word is ` requirement` for exactly one and ` requirements` otherwise.
- An empty cell also carries the class `lc-flow-cell--empty`.
- A phase header calls `onOpenPhase(id)`.
- The notice reads `1 requirement is in a phase this version of Studio does not show: <title>.` or `N requirements are in a phase this version of Studio does not show: <title>, <title>.`
- The phase label comes from the server (`phase.label`). The caption comes from `PHASE_CAPTIONS`; a phase id with no caption shows no caption span.

`styles/clear-flow.css` (new, under 260 lines):

- Every selector contains an `.lc-` class. Colours and spacing come from the `--lc-*` tokens only: no hex, `rgb()` or `hsl()` literal, and no new custom property. (`featureStyles.test.ts` enforces this.)
- `.lc-flow-scroll`: `overflow-x: auto`, a 1px `--lc-border` border, `--lc-radius` corners, `--lc-surface` background.
- `.lc-flow-grid`: `min-width: 1050px`. `.lc-flow-head` and `.lc-flow-row`: `display: grid; grid-template-columns: repeat(5, minmax(0, 1fr))`. Column separators are 1px `--lc-border` lines.
- `.lc-phase-head`: a full-width, left-aligned button with no default button chrome, label in bold, count beside it, caption below in `--lc-muted`; hover background `--lc-subtle`. The head row has a bottom border.
- `.lc-flow-cell`: a vertical stack of cards with `--lc-space-2` gaps and `--lc-space-2` padding, `min-height: 96px`.
- `.lc-flow-card`: `--lc-surface` background, 1px `--lc-border` border, 8px radius, `--lc-space-3` padding, and a 3px left border whose colour shows the tone: `waiting` `--lc-accent`, `running` `--lc-blue`, `blocked` `--lc-red`, `done` `--lc-green`, `idle` `--lc-border`.
- `.lc-flow-card__meta` and `.lc-flow-card__agent`: 12px, `--lc-muted`. `.lc-flow-card__title`: no margin, 14px, weight 600; its button looks like text (no border or background, inherits font, left-aligned, underlines on hover).
- `.lc-card-action`: sits below the status line with a `--lc-space-2` top margin. `.lc-card-reason`: 12px, `--lc-muted`, no bottom margin.
- `.lc-flow-notice`: `--lc-space-3` padding, 13px, `--lc-muted`, top border.
- At `max-width: 700px`: `.lc-flow-grid { min-width: 1030px }`.
- No animation. No `position: fixed` or `sticky`.

## Allowlist

- `lenses-enterprise/src/features/clear/requirements/flowModel.ts` — new
- `lenses-enterprise/src/features/clear/requirements/RequirementAction.tsx` — new
- `lenses-enterprise/src/features/clear/requirements/RequirementCard.tsx` — new
- `lenses-enterprise/src/features/clear/requirements/RequirementFlow.tsx` — new
- `lenses-enterprise/src/features/clear/requirements/RequirementFlow.test.tsx` — new
- `lenses-enterprise/src/features/clear/styles/clear-flow.css` — new

## Denylist

- Any file not in the allowlist, including `api/requirements.ts`, `sampleList.ts`, `clear-ui.css`, `featureStyles.test.ts`, `App.tsx`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- Prototype data or keys (`LENSES_SEED`, `lenses-clear-v1`, `example.org`), `sessionStorage`, `localStorage`.
- Importing `testing/sampleList` from anything but a test file.
- Working out a phase, a state, a label or an action from a column name, a title or any other text. `cardTone` and the captions are the only client-side choices, and they are specified above.
- `draggable`, drag events, `onClick` on the `article`, a click handler on a non-interactive element, or a custom `role="button"`.
- Timers, effects that fetch, and any new npm dependency.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** the four modules and the stylesheet exist with exactly the exports and markup in the Contract section, and the named tests below pass, together with `featureStyles.test.ts` for the new stylesheet.

**Named tests** in `requirements/RequirementFlow.test.tsx`. Render inside `MemoryRouter` from `react-router-dom`. Take items from `sampleList()` by key. Query by role and accessible name first; use `data-*` attributes only where the test is about them.

`describe('flowModel')`:

- `cardTone follows the server state: blocked, done, running, waiting, idle` — `alpha:M1E6` blocked; `alpha:M1E8` done; `alpha:M1E5` and `alpha:M1E2` running; `alpha:M1E3` waiting; `beta:M1E1` idle; and an item with state `shipped` is done.
- `columnsFor keeps the server's phase order and the list order inside a phase` — the sample gives 1, 2, 5, 2, 1 items for define, plan, build, review, release; build holds `alpha:M1E4`, `alpha:M1E5`, `alpha:M1E6`, `beta:M1E1`, `beta:M1E2` in that order; a reversed `phases` array gives reversed columns.
- `columnsFor reports a requirement whose phase the list does not carry as unplaced` — the item is in `unplaced`, in no column, and the other ten are still placed.
- `every phase has a caption`

`describe('RequirementAction')`:

- `an enabled action is a link to the requirement's section` — `alpha:M1E3`: a link named "Approve plan" whose `href` is `/requirements/alpha%3AM1E3/plan`, `data-enabled="true"`.
- `the action of a requirement that needs the person is the primary one` — `alpha:M1E3` has the class `lc-button--primary`; `alpha:M1E5` does not.
- `an action that is not enabled is still a link, marked quiet, with the server's reason as its description` — `beta:M1E1`: link "Assign agent" to `/requirements/beta%3AM1E1/agent`, `data-enabled="false"`, class `lc-button--quiet`, and `toHaveAccessibleDescription('The repository has uncommitted changes.')`.
- `an action that is not enabled and has no reason has no description` — `alpha:M1E5`: link "Follow the run", no `aria-describedby`, no `.lc-card-reason`.
- `the none action renders nothing` — `alpha:M1E8`: the container is empty.
- `blockedBy turns the action into a disabled button described by that element` — `alpha:M1E3` with `blockedBy="stale-note"`: a disabled button "Approve plan" with `aria-describedby="stale-note"`, and no link.

`describe('RequirementCard')`:

- `shows the Epic id, title, state label and agent the server reported` — `alpha:M1E7`: "M1E7", "Audit trail for approvals", "In review", "builder"; the article's accessible name is the title.
- `shows no agent when the server reports none` — `alpha:M1E3`: no `.lc-flow-card__agent`.
- `shows the repository only when asked`
- `the title button calls onInspect with the key`
- `carries the key, the state and the tone` — `alpha:M1E6`: `data-key="alpha:M1E6"`, `data-state="blocked"`, class `lc-flow-card--blocked`.
- `nothing on the card is draggable` — no element matches `[draggable]`.

`describe('RequirementFlow')`:

- `is a labelled, focusable region` — `getByRole('region', { name: 'Requirements flow' })` has `tabindex="0"`.
- `has one phase header per server phase, in order, with its count and caption` — five buttons with `data-phase` define, plan, build, review, release in document order; the Build one's accessible name contains "Build", "5 requirements" and "Assign and implement"; with a list that has one requirement in Define the name contains "1 requirement" and not "1 requirements".
- `shows the phase label the server sent` — a `phases` array whose plan label is "Planning" gives a header and a cell group named with "Planning".
- `a phase header calls onOpenPhase with the phase id`
- `places every requirement in the cell of its phase, once` — eleven `article` elements; each cell (`[data-phase]` group) holds the keys `columnsFor` reports; no `data-key` appears twice.
- `an empty phase says so` — with only `alpha:M1E1` in the list, the Plan cell has the class `lc-flow-cell--empty` and the text "No requirements in Plan", and the Define cell has neither.
- `names the requirements it cannot place` — two items given a phase the list does not carry: a `status` element reading `2 requirements are in a phase this version of Studio does not show: <title>, <title>.`; with one such item the singular sentence; with none, no `status` element.
- `passes blockedBy and showRepo to its cards` — with `blockedBy="stale-note"` there is no link in the region and every action button is disabled; with `showRepo` the text "beta" appears on the beta cards.

**Expected red-first failure:** the test file fails to import the modules under test (`Failed to resolve import "./flowModel"` or the first of the missing modules Vite reports).

## Do

1. Write `RequirementFlow.test.tsx`. Run the check command from `lenses-enterprise/`. Confirm the failure is the expected one and keep the output.
2. Write `flowModel.ts`, `RequirementAction.tsx`, `RequirementCard.tsx`, `RequirementFlow.tsx` and `styles/clear-flow.css`.
3. Run the check command until green, then the type check, then lint, then the gate.

Write readable, normally formatted code and CSS (one declaration per line). Do not compress logic onto one line to save lines.

If the router changes the encoded key in the link's `href` (for example to `alpha:M1E3`), do not change the assertion and do not decode or re-encode in a workaround: report it under OPEN QUESTIONS with the `href` you observed.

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
./scripts/fl-clear-ui-pdca/check-phase-gate.sh C02
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: C02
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
