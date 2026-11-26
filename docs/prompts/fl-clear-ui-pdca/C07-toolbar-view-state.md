# C07 — The requirements toolbar and a view state that lives in the URL, so a filtered view can be reloaded, shared and reached with Back

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P3 — Requirements flow (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: C06 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/requirements/filters.ts` — `FILTER_IDS`, `FilterId`, `FILTER_LABELS`.
2. `lenses-enterprise/src/features/clear/requirements/flowModel.ts` — `GROUPINGS`, `Grouping`.
3. `lenses-enterprise/src/features/clear/api/requirements.ts` — `RepoSummary`.
4. `lenses-enterprise/src/features/clear/requirements/RequirementTable.tsx` and `RequirementTable.test.tsx` — the conventions of this folder.
5. `lenses-enterprise/src/features/clear/styles/clear-requirements.css` — you append the toolbar styles here. `styles/featureStyles.test.ts` holds the rules it must meet. `styles/clear-flow.css` shows which colour each card tone uses (`.lc-flow-card--waiting` and the three after it).
6. `lenses-enterprise/eslint.config.js` — a `.tsx` file exports components only; the view-state helpers go in `viewState.ts`.

### What this leaf builds

The controls above the flow: four filter buttons with counts, a Flow or List switch, a repository choice, a swimlane choice and a legend. And the small model that turns those choices into a query string and back, so the page (a later leaf) can keep them in the URL. The toolbar holds no state: it shows the state it is given and reports the next one.

Rules from the design contract:

- The view state is in the URL, not in storage. Defaults are not written, so the plain address stays plain.
- A value the application does not know falls back to the default. It never throws and never shows an empty page.
- Controls are native elements: `button` and `select`.

### Contract

`viewState.ts`:

```ts
export const VIEW_IDS = ['flow', 'list'] as const
export type ViewId = (typeof VIEW_IDS)[number]
export type ViewState = { view: ViewId; filter: FilterId; repo: string; lanes: Grouping }
export const DEFAULT_VIEW_STATE: ViewState = { view: 'flow', filter: 'all', repo: '', lanes: 'none' }
export function parseViewState(search: string, repoNames: string[]): ViewState
export function viewStateSearch(state: ViewState, currentSearch?: string): string
```

- `parseViewState` reads the query parameters `view`, `filter`, `repo` and `lanes` from `search` (with or without the leading `?`). A missing or unknown `view`, `filter` or `lanes` gives the default. A `repo` that is not in `repoNames` gives `''` (all repositories).
- `viewStateSearch` starts from the parameters of `currentSearch` (default `''`), removes the four keys, then adds each value that differs from `DEFAULT_VIEW_STATE`, in the order `view`, `filter`, `repo`, `lanes`. It returns `''` when no parameter is left, otherwise `'?'` followed by the encoded parameters. Parameters that are not its own are kept, in their original order, before its own.
- For every valid state, `parseViewState(viewStateSearch(state), names)` gives the state back.

`RequirementsToolbar.tsx` — `RequirementsToolbar({ state, counts, repos, onChange })`, props `{ state: ViewState; counts: Record<FilterId, number>; repos: RepoSummary[]; onChange: (next: ViewState) => void }`. It imports `'../styles/clear-requirements.css'`.

```html
<div class="lc-req-toolbar">
  <div class="lc-filter-tabs" role="group" aria-label="Filter requirements">
    <!-- one per FILTER_IDS entry, in order -->
    <button type="button" class="lc-filter-tab" data-filter="{id}" aria-pressed="{true for the current filter}">
      {FILTER_LABELS[id]} <span class="lc-filter-tab__count">{counts[id]}</span>
    </button>
  </div>
  <div class="lc-req-toolbar__options">
    <div class="lc-view-switch" role="group" aria-label="View">
      <button type="button" data-view="flow" aria-pressed="{view is flow}">Flow</button>
      <button type="button" data-view="list" aria-pressed="{view is list}">List</button>
    </div>
    <!-- only when there is more than one repository -->
    <label class="lc-field">
      <span class="lc-field__label">Repository</span>
      <select class="lc-select">
        <option value="">All repositories</option>
        <!-- one option per repository, in the order of `repos`, value and text the name -->
      </select>
    </label>
    <!-- only in the flow view -->
    <label class="lc-field">
      <span class="lc-field__label">Swimlanes</span>
      <select class="lc-select">
        <option value="none">None</option>
        <option value="repository">Repository</option>
        <option value="agent">Agent</option>
      </select>
    </label>
  </div>
  <!-- only in the flow view -->
  <ul class="lc-legend" aria-label="Legend">
    <li class="lc-legend__item lc-legend__item--waiting">Needs you</li>
    <li class="lc-legend__item lc-legend__item--running">Running</li>
    <li class="lc-legend__item lc-legend__item--blocked">Blocked</li>
    <li class="lc-legend__item lc-legend__item--done">Done</li>
  </ul>
</div>
```

- Each control calls `onChange` with a copy of `state` in which only its own field differs. Choosing the value that is already current still calls `onChange` (the page decides whether anything changes).
- The selects are controlled: their value is `state.repo` and `state.lanes`.

Additions to `styles/clear-requirements.css` (keep the file under 420 lines; tokens only; every selector contains an `.lc-` class):

- `.lc-req-toolbar`: a wrapping row, `--lc-space-3` gaps, items centred vertically, `--lc-space-4` bottom margin. `.lc-req-toolbar__options`: a wrapping row with `--lc-space-3` gaps, pushed to the right (`margin-left: auto`).
- `.lc-filter-tabs` and `.lc-view-switch`: a row of buttons that reads as one control: 1px `--lc-border` border, 8px radius, `--lc-surface` background, `--lc-space-1` padding and gaps. Their buttons: no border, transparent background, 6px radius, 13px, weight 550, `--lc-muted`, `--lc-space-1` by `--lc-space-3` padding, at least 32px tall, pointer cursor; hover `--lc-subtle`; `[aria-pressed='true']`: `--lc-accent-soft` background and `--lc-text` colour.
- `.lc-filter-tab__count`: `--lc-space-1` left margin, 12px, `--lc-muted`.
- `.lc-field`: an inline row of label and control with `--lc-space-2` gap. `.lc-field__label`: 13px, `--lc-muted`. `.lc-select`: inherits font, 13px, `--lc-space-1` by `--lc-space-2` padding, at least 32px tall, 1px `--lc-border` border, 7px radius, `--lc-surface` background, `--lc-text` colour, `max-width: 220px`.
- `.lc-legend`: a list with no markers or padding, a wrapping row with `--lc-space-4` gaps, full width (`flex-basis: 100%`), 12px, `--lc-muted`. `.lc-legend__item::before`: a 10px square with 2px radius and `--lc-space-1` right margin, inline-block; its background is the tone's colour: waiting `--lc-accent`, running `--lc-blue`, blocked `--lc-red`, done `--lc-green`.
- At `max-width: 700px`: `.lc-filter-tabs` takes the full width and its buttons share it equally; `.lc-req-toolbar__options` takes the full width and is not pushed right.

## Allowlist

- `lenses-enterprise/src/features/clear/requirements/viewState.ts` — new
- `lenses-enterprise/src/features/clear/requirements/viewState.test.ts` — new
- `lenses-enterprise/src/features/clear/requirements/RequirementsToolbar.tsx` — new
- `lenses-enterprise/src/features/clear/requirements/RequirementsToolbar.test.tsx` — new
- `lenses-enterprise/src/features/clear/styles/clear-requirements.css` — edit (append; leave the existing rules as they are)

## Denylist

- Any file not in the allowlist, including `filters.ts`, `flowModel.ts`, `clear-flow.css`, `clear-ui.css`, `api/requirements.ts`, `sampleList.ts`, `App.tsx`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- `sessionStorage`, `localStorage`, cookies. Reading `window.location` or calling the router from `viewState.ts` or the toolbar: both work only on what they are given.
- State inside the toolbar (`useState`, `useReducer`), effects, timers.
- `role="tab"`, `role="tablist"`, `role="listbox"`, a custom dropdown, `div` or `span` elements with click handlers.
- A text search box, sorting, or any control not in the Contract.
- Any new npm dependency.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** the modules exist with exactly the exports and markup in the Contract section, and the named tests below pass.

**Named tests** in `requirements/viewState.test.ts`:

- `an empty search gives the defaults` — for `''` and for `'?'`.
- `reads view, filter, repo and lanes` — `?view=list&filter=needs_you&repo=beta&lanes=agent` with names `['alpha', 'beta']`; also without the leading `?`.
- `falls back to the default for a value it does not know` — `view=board`, `filter=mine`, `lanes=team`, each alone and all together; the known values beside an unknown one are still read.
- `a repository the workspace does not have is treated as all repositories`
- `writes nothing for the defaults` — `viewStateSearch(DEFAULT_VIEW_STATE)` is `''`.
- `writes only what differs from the defaults, in a fixed order` — `{ view: 'list', filter: 'needs_you', repo: 'beta', lanes: 'agent' }` gives `?view=list&filter=needs_you&repo=beta&lanes=agent`; `{ ...defaults, filter: 'shipped' }` gives `?filter=shipped`.
- `keeps parameters that are not its own` — current search `?q=x&view=list&tab=1` with the default state gives `?q=x&tab=1`; with `{ ...defaults, lanes: 'repository' }` gives `?q=x&tab=1&lanes=repository`.
- `replaces its own parameters instead of repeating them` — current search `?filter=shipped&filter=all` with `{ ...defaults, filter: 'needs_you' }` gives `?filter=needs_you`.
- `round-trips every combination` — every `VIEW_IDS` × `FILTER_IDS` × `GROUPINGS` × repo in `['', 'beta']`.
- `round-trips a repository name that needs encoding` — `'my repo/α&b'`.

**Named tests** in `requirements/RequirementsToolbar.test.tsx` (counts `{ all: 11, needs_you: 6, in_progress: 4, shipped: 1 }`, repositories from `sampleList()`):

- `offers the four filters with their counts and marks the current one` — a group named "Filter requirements" with four buttons in order; names contain "All" and "11", "Needs you" and "6", "In progress" and "4", "Shipped" and "1"; only the current filter has `aria-pressed="true"`.
- `choosing a filter reports the new state and changes nothing else` — from `{ view: 'list', filter: 'all', repo: 'beta', lanes: 'agent' }`, a click on Needs you calls `onChange` once with `{ view: 'list', filter: 'needs_you', repo: 'beta', lanes: 'agent' }`.
- `offers Flow and List and marks the current view` — a group named "View".
- `choosing List reports the new state`
- `offers the repositories when there is more than one` — a select labelled "Repository" with options "All repositories", "alpha", "beta"; its value follows `state.repo`.
- `choosing a repository reports the new state` — and choosing "All repositories" reports `repo: ''`.
- `offers no repository choice for a single repository`
- `offers swimlanes None, Repository and Agent in the flow view` — a select labelled "Swimlanes"; its value follows `state.lanes`.
- `choosing a swimlane grouping reports the new state`
- `offers no swimlanes and no legend in the list view`
- `shows a legend of the card colours in the flow view` — a list named "Legend" reading Needs you, Running, Blocked, Done.
- `every control is a native button or select` — nothing in the toolbar matches `[role="tab"], [role="tablist"], [role="listbox"], [role="button"], [contenteditable]`, and every element found through the roles `button` and `combobox` is a `BUTTON` or a `SELECT` element.

**Expected red-first failure:** both test files fail to import the modules under test (`Failed to resolve import "./viewState"` and `"./RequirementsToolbar"`).

## Do

1. Write the two test files. Run the check command from `lenses-enterprise/`. Confirm the failure is the expected one and keep the output.
2. Write `viewState.ts` and `RequirementsToolbar.tsx`, append the styles.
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
./scripts/fl-clear-ui-pdca/check-phase-gate.sh C07
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: C07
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
