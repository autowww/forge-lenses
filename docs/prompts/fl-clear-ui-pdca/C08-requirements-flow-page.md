# C08 — The Requirements page: loading, error, empty, stale and no-match states around the flow and the list, with the view kept in the address, mounted only when the clear UI is on

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P3 — Requirements flow (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: C07 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

Everything this page assembles already exists. Read the props of each piece before you write the page:

1. `lenses-enterprise/src/features/clear/requirements/useRequirements.ts` — `useRequirements()` gives `{ status, data, error, stale, refreshing, refresh }`.
2. `lenses-enterprise/src/features/clear/requirements/viewState.ts` — `parseViewState(search, repoNames)`, `viewStateSearch(state, currentSearch)`, `ViewState`.
3. `lenses-enterprise/src/features/clear/requirements/filters.ts` — `filterCounts`, `requirementsInRepo`, `visibleRequirements`.
4. `lenses-enterprise/src/features/clear/requirements/RequirementsToolbar.tsx`, `RequirementFlow.tsx`, `RequirementTable.tsx`, `RequirementInspectDialog.tsx`, `PhaseQueueDialog.tsx` — the components, with their props.
5. `lenses-enterprise/src/features/clear/ui/StatePanel.tsx`, `ui/Button.tsx`, `ui/FocusButton.tsx`, `ui/Dialog.tsx`.
6. `lenses-enterprise/src/features/clear/ui/testing/dialogStandIn.ts` and `requirements/testing/sampleList.ts` — test support only. `requirements/RequirementDialogs.test.tsx` shows both in use.
7. `lenses-enterprise/src/App.tsx` lines 40 to 50 (how a page is lazy-loaded) and 174 to 180 (the `requirements` route). `lenses-enterprise/src/util/lensesStudioFlags.ts` — `lensesClearUiEnabled()`.
8. `lenses-enterprise/src/features/clear/styles/featureStyles.test.ts` — rules every stylesheet in that directory must meet; your new stylesheet is picked up automatically.
9. `lenses-enterprise/eslint.config.js` — `react-hooks/set-state-in-effect` and `react-refresh/only-export-components`.

### What this leaf builds

The page behind `/requirements` in the clear UI. It reads the list once through `useRequirements`, keeps the person's view (filter, Flow or List, repository, swimlanes) in the address, and shows the right thing for each state of the data. It changes nothing on the server: every action on it is navigation.

Rules from the design contract:

- One `h1` per page. The shell renders none; this page renders "Requirements".
- Every data state is designed: loading, a failed first load, an empty workspace, stale data, repositories that could not be read, and filters that match nothing.
- Stale data blocks actions. When a refresh has failed, the last list stays on screen, a notice says to refresh, and every action is disabled and described by that notice.
- A message never shows raw server error text for a repository. It names the repository.
- The view is in the address. Changing it adds a history entry, so Back returns to the previous view.

### Contract

`requirements/RequirementsFlowPage.tsx` — `RequirementsFlowPage()`, no props. It imports `'../styles/clear-page.css'`.

Always:

```html
<div class="lc-page" data-testid="requirements-flow-page">
  <header class="lc-page-head">
    <div class="lc-page-head__text">
      <h1 class="lc-page-head__title">Requirements</h1>
      <p class="lc-page-head__lead">From outcome to delivery. See where the work stands.</p>
    </div>
    <div class="lc-page-head__actions"><FocusButton /></div>
  </header>
  <!-- then exactly one of the states below -->
</div>
```

State by state (`state` is the parsed view state, `data` the list):

1. `status` `loading`: `<StatePanel variant="loading" title="Loading the flow" description="Reading the requirements of every repository in the workspace." />`. Nothing else.
2. `status` `error`: `<StatePanel variant="error" title="The flow could not be loaded" description={error} action={<Button onClick={refresh}>Try again</Button>} />`. Nothing else.
3. `status` `ready`, in this order:
   - When `stale`:

     ```html
     <div class="lc-notice lc-notice--stale" role="status">
       <p class="lc-notice__text" id="{staleId}">Refresh this flow before changing or approving work.</p>
       <Button compact onClick={refresh} disabled={refreshing}>Refresh</Button>
     </div>
     ```

     `staleId` comes from `useId()`. While stale, it is passed as `blockedBy` to the flow, the table and both dialogs. When not stale, `blockedBy` is `undefined` and there is no notice.
   - When `data.errors` is not empty: `<div class="lc-notice lc-notice--warning" role="status"><p class="lc-notice__text">…</p></div>` reading `1 repository could not be read: gamma. Its requirements are not shown.` or `2 repositories could not be read: gamma, delta. Their requirements are not shown.` The `error` text of an entry is never rendered.
   - When `data.requirements` is empty: `<StatePanel variant="empty" title="Start with an outcome" description="This workspace has no requirements yet. A requirement starts as an outcome in a repository's work breakdown." />`. No toolbar, no footer.
   - Otherwise:
     - `<RequirementsToolbar state counts repos onChange />` with `counts = filterCounts(requirementsInRepo(data.requirements, state.repo))` and `repos = data.repos`.
     - `visible = visibleRequirements(data.requirements, state)`.
     - `visible` empty: `<StatePanel variant="empty" title="No work matches these filters" action={<Button onClick={clearFilters}>Clear filters</Button>} />`. Clear filters sets `filter` to `all` and `repo` to `''` and leaves `view` and `lanes` as they are.
     - Else, `state.view` `flow`: `<RequirementFlow phases={data.phases} items={visible} grouping={state.lanes} repos={data.repos} showRepo blockedBy onInspect onOpenPhase />`. `state.view` `list`: `<RequirementTable items={visible} phases={data.phases} showRepo blockedBy onInspect />`.
     - `showRepo` is true only when the workspace has more than one repository, no single repository is selected (`state.repo === ''`), and, in the flow view, the lanes are not by repository.
     - Footer:

       ```html
       <footer class="lc-req-footer">
         <span class="lc-req-footer__count">{visible.length} of {data.requirements.length} requirements</span>
         <span class="lc-req-footer__trees">…</span>
       </footer>
       ```

       The trees span reads `All working trees are clean` when no entry of `data.repos` is `dirty`; otherwise `Uncommitted changes in ` followed by one react-router `Link` per dirty repository, to `/repos/` + `encodeURIComponent(name)`, with the name as its text, separated by `, `.
   - Both dialogs are always rendered in the ready state:
     - `<RequirementInspectDialog item phases blockedBy onClose />` — `item` is the requirement of the whole list (not only the visible ones) whose key is being inspected, or `null`.
     - `<PhaseQueueDialog phase items showRepo blockedBy onInspect onClose />` — `phase` is the entry of `data.phases` being shown or `null`; `items` are the visible requirements of that phase.

View state:

- `state = parseViewState(location.search, data.repos.map((repo) => repo.name))`, from react-router's `useLocation()`.
- Every change goes through one function that calls `navigate({ search: viewStateSearch(next, location.search) })` from `useNavigate()` (a push, not a replace). The page keeps no copy of the view state in component state.

Dialog state:

- One piece of component state: `null`, `{ kind: 'inspect', key }` or `{ kind: 'phase', phase }`. A title opens inspect; a phase header opens the queue; a title inside the queue switches to inspect.
- The inspect dialog's `onClose` clears the state only when its kind is `inspect`; the queue's only when its kind is `phase`. (When the queue hands over to inspect, the queue's `<dialog>` closes and reports it; that report must not close the inspect dialog that has just opened.)

`styles/clear-page.css` (new, under 140 lines; tokens only; every selector contains an `.lc-` class):

- `.lc-page-head`: a row with the text on the left and the actions on the right, `--lc-space-4` gap, centred vertically, wrapping, `--lc-space-5` bottom margin. `.lc-page-head__title`: no margin, 29px, weight 700, line-height 1.2. `.lc-page-head__lead`: `--lc-space-1` top margin, no bottom margin, 14px, `--lc-muted`. `.lc-page-head__actions`: a row with `--lc-space-2` gaps.
- `.lc-notice`: a wrapping row, `--lc-space-3` gaps, centred vertically, `--lc-space-3` by `--lc-space-4` padding, 1px border, 8px radius, `--lc-space-4` bottom margin, 14px. `.lc-notice__text`: no margin, takes the remaining width. `.lc-notice--stale`: `--lc-accent-soft` background, `--lc-accent-border` border. `.lc-notice--warning`: `--lc-red-soft` background, `--lc-border` border.
- `.lc-req-footer`: a wrapping row, space between, `--lc-space-3` gaps, `--lc-space-3` top margin, 13px, `--lc-muted`. Links inside it inherit the colour and are underlined.
- At `max-width: 700px`: `.lc-page-head__title` is 27px.

`App.tsx` (edit, three small changes and nothing else):

- import `lensesClearUiEnabled` from `./util/lensesStudioFlags` (extend the existing import from that module if there is one);
- add a lazy `RequirementsFlowPage` beside the other lazy pages, loaded from `./features/clear/requirements/RequirementsFlowPage`;
- change the `requirements` route to `<Route path="requirements" element={lensesClearUiEnabled() ? <RequirementsFlowPage /> : <RequirementsPage />} />`.

## Allowlist

- `lenses-enterprise/src/features/clear/requirements/RequirementsFlowPage.tsx` — new
- `lenses-enterprise/src/features/clear/requirements/RequirementsFlowPage.test.tsx` — new
- `lenses-enterprise/src/features/clear/styles/clear-page.css` — new
- `lenses-enterprise/src/App.tsx` — edit (the three changes above only)

## Denylist

- Any file not in the allowlist, including every component, hook and stylesheet this page uses, `pages/RequirementsPage.tsx`, `components/Layout.tsx`, `util/lensesStudioFlags.ts`, `STATUS.md`, `ORDER.txt`, other leaf files and this file. If a piece does not do what the page needs, stop and report it; do not change it.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- Prototype data or keys (`LENSES_SEED`, `lenses-clear-v1`, `example.org`), `sessionStorage`, `localStorage`.
- Importing `testing/sampleList` or `ui/testing/dialogStandIn` from anything but a test file.
- A "New requirement" button, or any control that changes server state. Creation arrives in a later phase.
- Fetching in the page. The page reads `useRequirements()` and nothing else.
- A copy of the view state in `useState`; an effect that writes the address; `window.location`, `window.history`.
- Timers, and effects that set state.
- Rendering `data.errors[].error`, a stack trace, or `error` from the hook anywhere except the description of the failed-first-load panel.
- A second `h1`.
- Any new npm dependency.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** the page exists with exactly the markup and behaviour in the Contract section; `App.tsx` has the three changes; the named tests below pass.

**Named tests** in `requirements/RequirementsFlowPage.test.tsx`. Mock `./useRequirements` so `useRequirements` returns a state object the test controls (`refresh` a `vi.fn()`); keep the module's other exports. Call `installDialogStandIn()` at the top level. Render the page in a `MemoryRouter` with `initialEntries`, beside a small helper component that shows `location.search` and offers a Back button calling `navigate(-1)`, so tests can read and move through the address. Default data is `sampleList()` with status `ready`.

- `has one h1, the lead and the Focus button` — exactly one level-1 heading, "Requirements"; the lead sentence; a button "Focus".
- `while loading it shows the loading panel and nothing else` — "Loading the flow"; no toolbar group, no region, no table, no footer.
- `a failed first load shows the message and Try again calls refresh` — an `alert` with "The flow could not be loaded" and the hook's message; the click calls `refresh` once.
- `an empty workspace invites an outcome and has no toolbar` — "Start with an outcome"; no group "Filter requirements".
- `shows the flow with every requirement by default` — the region "Requirements flow" with eleven `article` elements; All is pressed; Flow is pressed.
- `the footer counts the requirements shown and in total` — "11 of 11 requirements"; at `?filter=needs_you`, "6 of 11 requirements".
- `a dirty repository is a link to it, and a clean workspace says so` — the sample: "Uncommitted changes in" and a link "beta" to `/repos/beta`; with every repository clean: "All working trees are clean" and no such link.
- `the filter in the address is applied` — at `?filter=needs_you`: six `article` elements and Needs you pressed.
- `choosing a filter updates the address and the flow` — a click on Shipped: the address search is `?filter=shipped` and one `article` remains.
- `Back returns to the previous view` — after the click above, Back: the address search is empty and eleven `article` elements are shown.
- `List shows the table instead of the flow` — at `?view=list`: the table "Requirements" with eleven body rows; no region "Requirements flow"; no list "Legend".
- `the repository choice narrows the requirements, the counts and the footer` — at `?repo=beta`: three `article` elements, the All button's name contains "3", footer "3 of 11 requirements".
- `shows the repository on cards only when several repositories are shown together` — by default the beta cards carry `.lc-flow-card__repo`; at `?repo=beta` none does; at `?lanes=repository` none does; with a one-repository list none does.
- `swimlanes follow the address` — at `?lanes=agent`: lane groups `agent:builder` then `agent:`.
- `an unknown value in the address falls back to the default view` — at `?view=board&filter=mine&repo=nowhere&lanes=team`: the default flow with eleven `article` elements.
- `filters that match nothing offer to clear them` — at `?filter=shipped&repo=beta`: "No work matches these filters"; no region and no table; the toolbar is still there.
- `Clear filters keeps the view and the swimlanes` — at `?view=list&filter=shipped&repo=beta`, a click on Clear filters: the address search is `?view=list` and the table shows eleven rows.
- `a title opens the quick inspect dialog for that requirement, and Close ends it` — a click on "Export requirement evidence": a level-2 heading with that title and the link "Open requirement"; after Close, that link is gone.
- `a phase header opens the queue of that phase with the requirements currently shown` — at `?filter=needs_you`, a click on the Build header: the heading "Build · 2 requirements".
- `a title in the queue replaces the queue with the quick inspect dialog, which stays open` — from the Build queue, a click on a title inside `.lc-queue`: the queue heading is gone, the inspect heading with that title is shown, and "Open requirement" is still there after the queue's close has been reported.
- `inspect still shows a requirement the filters hide` — open inspect for a card, then change the filter so the card is hidden: the dialog still shows it.
- `stale data shows the refresh notice and disables every action` — with `stale: true`: the sentence "Refresh this flow before changing or approving work."; no element with `data-action` is a link; every button with `data-action` is disabled and its `aria-describedby` is the id of that sentence; a click on Refresh calls `refresh` once.
- `the Refresh button is disabled while a refresh is in flight` — `stale: true, refreshing: true`.
- `fresh data shows no refresh notice and its actions are links` — no such sentence; the action of `alpha:M1E3` is a link.
- `names the repositories that could not be read and never the server's error text` — errors `[{ repo: 'gamma', error: 'Traceback: boom' }]`: "1 repository could not be read: gamma. Its requirements are not shown."; "Traceback" is nowhere in the document; with two entries, the plural sentence.
- `the requirements route renders this page only when the clear UI is on` — read `src/App.tsx` as text (the way `shell/legacyRouteOutcomes.test.ts` does) and expect it to contain `lensesClearUiEnabled() ? <RequirementsFlowPage /> : <RequirementsPage />` on the `path="requirements"` route.

**Expected red-first failure:** the test file fails to import the module under test (`Failed to resolve import "./RequirementsFlowPage"`).

## Do

1. Write `RequirementsFlowPage.test.tsx`. Run the check command from `lenses-enterprise/`. Confirm the failure is the expected one and keep the output.
2. Write `RequirementsFlowPage.tsx` and `styles/clear-page.css`. Make the three changes in `App.tsx`.
3. Run the check command until green, then the type check, then lint, then the gate.

Write readable, normally formatted code and CSS (one declaration per line). Do not compress logic onto one line to save lines. If the page grows past about 220 lines, move pure helpers (the two sentences, the footer) into small functions in the same file rather than squeezing the JSX.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear
```

Then the type check (vitest does not type-check), from `lenses-enterprise/`. It covers the clear tree; the orchestrator runs the whole-project type check, which covers `App.tsx`, after you report:

```
npx tsc -p tsconfig.clear.json
```

Then lint, from `lenses-enterprise/`:

```
npx eslint src/features/clear src/App.tsx
```

Then the gate, from the repository root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh C08
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: C08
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
- If a piece this page uses behaves differently from what this leaf says, do not change the piece: report `RESULT: red` with what you observed.
- If eslint reports a problem in `App.tsx` on a line you did not change, do not fix it: quote it under OPEN QUESTIONS. Lint counts as clean when your own lines are clean.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
