# C05 — Quick-inspect and phase-queue dialogs built on the clear Dialog, showing only what the list already reports

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P3 — Requirements flow (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: C04 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/ui/Dialog.tsx` — `Dialog({ open, onClose, title, description?, children, footer?, size? })`. It is a native `<dialog>` opened with `showModal()`; Escape, the Close button and a backdrop click all end in `onClose`. It renders its content only while `open`.
2. `lenses-enterprise/src/features/clear/ui/testing/dialogStandIn.ts` — `installDialogStandIn()`. jsdom has no `showModal`; call this once at the top level of your test file. Test support only.
3. `lenses-enterprise/src/features/clear/requirements/RequirementAction.tsx` — the action component. Both dialogs show it.
4. `lenses-enterprise/src/features/clear/requirements/flowModel.ts` — `PHASE_CAPTIONS`.
5. `lenses-enterprise/src/features/clear/api/requirements.ts` — `RequirementItem`, `PhaseSummary`, `requirementPath`.
6. `lenses-enterprise/src/features/clear/requirements/RequirementTable.tsx` and `RequirementTable.test.tsx` — the conventions of this folder.
7. `lenses-enterprise/src/features/clear/styles/clear-requirements.css` — you add the dialog styles here. `styles/featureStyles.test.ts` holds the rules it must meet.
8. `lenses-enterprise/src/features/clear/styles/clear-ui.css` lines 530 to 590 — the dialog's own styles, so you do not repeat them.

### What this leaf builds

Two dialogs the flow opens. A click on a requirement's title opens a quick look at it. A click on a phase header opens the queue of that phase. Both show only what the requirements list already carries; neither fetches anything. The page that opens them comes in a later leaf.

Rules from the design contract:

- The lifecycle shows where the requirement is. Only the phase the server reports is marked as current. The client does not mark other phases as done.
- The next step in a dialog is the same action, with the same blocked reason, as on the card.
- A dialog has an explicit Close control (the `Dialog` component provides it) and returns focus to what opened it (also provided).

### Contract

`RequirementInspectDialog.tsx` — `RequirementInspectDialog({ item, phases, blockedBy, onClose })`, props `{ item: RequirementItem | null; phases: PhaseSummary[]; blockedBy?: string; onClose: () => void }`.

It always renders one `Dialog`, open exactly when `item` is not null, titled with `item.title` (an empty title when there is no item), with this content when there is an item:

```html
<p class="lc-inspect-meta">
  <Badge tone={stateTone(state)}>{state_label}</Badge>
  <span>{epic_id}</span>
  <span>{repo}</span>
  <span>{agent, or "Unassigned"}</span>
</p>
<ol class="lc-lifecycle lc-lifecycle--mini" aria-label="Lifecycle">
  <!-- one per entry of `phases`, in order -->
  <li class="lc-lifecycle__step" data-phase="{id}">{label}</li>
  <!-- the entry whose id equals item.phase also has: class lc-lifecycle__step--current, aria-current="step" -->
</ol>
<div class="lc-inspect-next">
  <h3 class="lc-inspect-next__title">Next step</h3>
  <!-- next_action.id is 'none': -->
  <p class="lc-inspect-next__none">{next_action.label}</p>
  <!-- otherwise: -->
  <RequirementAction item blockedBy />
</div>
```

Footer: one react-router `Link` to `requirementPath(item.key)` reading "Open requirement", classes `lc-button lc-button--primary`.

`PhaseQueueDialog.tsx` — `PhaseQueueDialog({ phase, items, showRepo, blockedBy, onInspect, onClose })`, props `{ phase: PhaseSummary | null; items: RequirementItem[]; showRepo?: boolean; blockedBy?: string; onInspect: (key: string) => void; onClose: () => void }`. `items` are the requirements of that phase the page currently shows; this component does not filter them.

It always renders one `Dialog` with `size="wide"`, open exactly when `phase` is not null:

- Title: `{label} · {n} requirements`, or `{label} · 1 requirement` for exactly one.
- Description: `PHASE_CAPTIONS[phase.id]` when there is one.
- With items:

```html
<ul class="lc-queue">
  <!-- one per item, in the order of `items` -->
  <li class="lc-queue__row" data-key="{key}">
    <div class="lc-queue__main">
      <button type="button" class="lc-queue__title">{title}</button>
      <span class="lc-queue__meta">{epic_id}</span>
    </div>
    <Badge tone={stateTone(state)}>{state_label}</Badge>
    <div class="lc-queue__action"><RequirementAction item blockedBy /></div>
  </li>
</ul>
```

  The meta span reads `{epic_id} · {repo}` when `showRepo` is true. The title button calls `onInspect(item.key)`.
- With no items: `<p class="lc-queue__empty">No requirements in {label} match this view.</p>` and no list.

Additions to `styles/clear-requirements.css` (keep the file under 300 lines; tokens only; every selector contains an `.lc-` class):

- `.lc-inspect-meta`: a wrapping row with `--lc-space-2` gaps, centred vertically, 13px, `--lc-muted`. It is a direct `p` child of the dialog body, which gives it a bottom margin already; set `margin: 0 0 var(--lc-space-4)`.
- `.lc-lifecycle`: a list with no markers and no padding. `.lc-lifecycle--mini`: one row of five equal steps (`display: grid; grid-template-columns: repeat(5, minmax(0, 1fr))`) with `--lc-space-1` gaps. `.lc-lifecycle__step`: 12px, centred, `--lc-space-1` by `--lc-space-2` padding, 6px radius, `--lc-subtle` background, `--lc-muted` text. `.lc-lifecycle__step--current`: `--lc-accent-soft` background, 1px `--lc-accent-border` border, `--lc-text` colour, weight 600.
- `.lc-inspect-next`: `--lc-space-4` top margin, `--lc-space-3` padding, 1px `--lc-border` border, 8px radius. `.lc-inspect-next__title`: no margin, 13px, weight 600, `--lc-muted`. `.lc-inspect-next__none`: `--lc-space-1` top margin, no bottom margin.
- `.lc-queue`: a list with no markers, padding or margin. `.lc-queue__row`: a row with `--lc-space-3` gaps and vertical padding, a 1px `--lc-border` line between rows, wrapping on narrow screens. `.lc-queue__main`: takes the remaining width (`flex: 1 1 220px; min-width: 0`). `.lc-queue__title`: looks like text, weight 600, left-aligned, underlines on hover. `.lc-queue__meta`: on its own line, 12px, `--lc-muted`. `.lc-queue__action .lc-card-action`: no top margin. `.lc-queue__empty`: `--lc-muted`.

## Allowlist

- `lenses-enterprise/src/features/clear/requirements/RequirementInspectDialog.tsx` — new
- `lenses-enterprise/src/features/clear/requirements/PhaseQueueDialog.tsx` — new
- `lenses-enterprise/src/features/clear/requirements/RequirementDialogs.test.tsx` — new
- `lenses-enterprise/src/features/clear/styles/clear-requirements.css` — edit (append; leave the table rules as they are)

## Denylist

- Any file not in the allowlist, including `ui/Dialog.tsx`, `ui/testing/dialogStandIn.ts`, `RequirementAction.tsx`, `flowModel.ts`, `clear-ui.css`, `clear-flow.css`, `api/requirements.ts`, `sampleList.ts`, `App.tsx`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- Prototype data or keys (`LENSES_SEED`, `lenses-clear-v1`, `example.org`), `sessionStorage`, `localStorage`.
- Importing `testing/sampleList` or `ui/testing/dialogStandIn` from anything but a test file.
- Fetching anything, or showing a field the list does not carry (no outcome text, no plan, no run detail).
- Marking a lifecycle step as done, complete or upcoming. Only the current step is marked.
- A second Close button, a custom overlay, a `div` with `role="dialog"`, focus-trap code, key handlers. The `Dialog` component already does these.
- Timers, effects, and any new npm dependency.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** the two components exist with exactly the props and markup in the Contract section, and the named tests below pass.

**Named tests** in `requirements/RequirementDialogs.test.tsx`. Call `installDialogStandIn()` at the top level. Render inside `MemoryRouter`. Take items from `sampleList()` by key.

`describe('RequirementInspectDialog')`:

- `with no requirement it shows no dialog content` — no heading, no link, no list; the `dialog` element has no `open` attribute.
- `is an open dialog named after the requirement` — `alpha:M1E3`: the `dialog` element has `open`, and a level-2 heading reads "Export requirement evidence".
- `shows the state, the Epic id, the repository and the agent the server reported` — `alpha:M1E7`: "In review", "M1E7", "alpha", "builder" inside `.lc-inspect-meta`.
- `shows Unassigned when the server reports no agent`
- `lists the server's phases in order and marks only the requirement's phase as current` — a list named "Lifecycle" with five items reading Define, Plan, Build, Review, Release; for `alpha:M1E3` only Plan has `aria-current="step"` and the class `lc-lifecycle__step--current`.
- `uses the phase labels the server sent` — plan labelled "Planning".
- `marks no step when the requirement's phase is not in the list`
- `the next step is the same link the card shows` — `alpha:M1E3`: under the heading "Next step", a link "Approve plan" to `/requirements/alpha%3AM1E3/plan`.
- `a blocked reason is the action's description` — `beta:M1E1`.
- `with no action it shows the server's label as text` — `alpha:M1E8`: "Closed" in `.lc-inspect-next__none`; the only link in the dialog is "Open requirement".
- `blockedBy disables the action` — a disabled button "Approve plan" described by the given id; "Open requirement" is still a link.
- `has a link that opens the requirement record` — "Open requirement" to `/requirements/alpha%3AM1E3`.
- `the Close button calls onClose` — once.

`describe('PhaseQueueDialog')`:

- `with no phase it shows no dialog content`
- `is named with the phase label and the number of requirements` — Build with the five build items: heading "Build · 5 requirements"; Define with one: "Define · 1 requirement"; with none: "Plan · 0 requirements".
- `describes the phase with its caption` — "Assign and implement" is in the dialog and is the dialog's accessible description (`aria-describedby` points at it).
- `lists the requirements in the order given, each with its state and its action` — the five build rows' `data-key` values in order; the `alpha:M1E4` row shows "Ready to build" and a link "Assign agent".
- `a title calls onInspect with the key`
- `shows the repository beside the Epic id only when asked`
- `with no requirements it says that none match this view` — "No requirements in Plan match this view." and no list.
- `blockedBy disables every action in the list` — no link inside `.lc-queue`.
- `the Close button calls onClose` — once.

**Expected red-first failure:** the test file fails to import the modules under test (`Failed to resolve import "./RequirementInspectDialog"` or `"./PhaseQueueDialog"`).

## Do

1. Write `RequirementDialogs.test.tsx`. Run the check command from `lenses-enterprise/`. Confirm the failure is the expected one and keep the output.
2. Write the two components and append the styles.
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
./scripts/fl-clear-ui-pdca/check-phase-gate.sh C05
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: C05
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
