# C-T — Feature test stage for P3 — Requirements flow

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P3 — Requirements flow (frontend)
- Tester: Grok (one Task per step: T1, T2, T4)
- Remediator: Fable (main chat, T3)
- Kind: browser specs at 1440, 768 and 390 px, light and dark

You are testing a delivered feature. You do not change product code. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

The feature under test is the Requirements page of the clear UI, served by the fixture Studio at `http://127.0.0.1:17561/studio/requirements`. The clear UI is on when `localStorage.lenses_clear_ui` is `'1'` (the helpers set this by default; `test.use({ clearFlag: 'off' })` sets `'0'`).

What the page is, as delivered:

- Root `[data-testid="requirements-flow-page"]` inside the clear shell's `main#lc-main`. One `h1` "Requirements" and a button "Focus".
- It reads `GET /api/requirements` once on load, again when the document becomes visible (`visibilitychange`), and every 60 seconds while visible. The fixture workspace has eleven requirements in two repositories: `alpha` (eight, clean working tree) and `beta` (three, uncommitted changes).
- Toolbar: a group "Filter requirements" with four buttons (All, Needs you, In progress, Shipped), each carrying a count in `.lc-filter-tab__count`, the current one `aria-pressed="true"`; a group "View" with Flow and List; a select labelled "Repository" (All repositories, alpha, beta); in the flow view a select labelled "Swimlanes" (None, Repository, Agent) and a list "Legend".
- The view state is in the address: `view=list`, `filter=needs_you|in_progress|shipped`, `repo=<name>`, `lanes=repository|agent`. Defaults (flow, all, all repositories, no lanes) are not written. Each change adds a history entry.
- Flow view: a region named "Requirements flow" (`.lc-flow-scroll`), five phase header buttons `.lc-phase-head[data-phase]` (define, plan, build, review, release) with a count, and cells `.lc-flow-cell[data-phase]` holding cards `article.lc-flow-card[data-key][data-state]`. A card has a title button (opens quick inspect), a state badge, and an action: a link `[data-action]` to `/requirements/<key>/<section>`, or nothing when the server's action id is `none`. A blocked action is still a link, with the server's reason below it as its description.
- With swimlanes: lanes `.lc-swimlane[data-lane]` (`repo:alpha`, `repo:beta`, or `agent:builder`, `agent:`), each with a toggle `.lc-lane-toggle[aria-expanded]`. A folded lane shows a count per phase and no cards.
- List view: a `table` named "Requirements", one body row `tr[data-key]` per requirement, columns Requirement, Phase, Status, Agent, Next step; every body cell has `data-label`.
- Footer `.lc-req-footer`: "N of 11 requirements", and either "All working trees are clean" or "Uncommitted changes in" with a link per dirty repository.
- Quick inspect: a native `dialog[open]` with an `h2` (the title), a list "Lifecycle" whose current phase has `aria-current="step"`, a block "Next step", and a link "Open requirement" to `/requirements/<key>`. Phase queue: a `dialog[open]` whose `h2` reads "<Phase> · N requirements", with rows `.lc-queue__row[data-key]`; a title in it switches to quick inspect.
- Focus mode: the Focus button puts `data-lc-focus="true"` on `.lc-root`, hides `.lc-sidebar`, `.lc-topbar` and the bottom navigation, and reads "Exit focus". Escape or the button ends it; while a dialog is open Escape closes the dialog only.
- Data states: "Loading the flow"; "The flow could not be loaded" with "Try again"; "Start with an outcome" (no requirements); a notice "Refresh this flow before changing or approving work." with "Refresh" when a refresh failed (every action becomes a disabled button described by that notice); a notice naming repositories that could not be read; "No work matches these filters" with "Clear filters".
- A requirement address `/requirements/<repo>%3A<EPIC>[/<section>]` is still answered by the old record page in this phase: a heading with the Epic id, and a navigation "Requirement panels" (Spec, Breakdown, Agent, Evidence, Ship; the active button has the class `le-btn--primary`). Sections map to panels in order: overview, plan, agent, evidence, release.

The server is the authority for what each requirement is. Where a scenario says "as the API reports", the test reads `GET /api/requirements` through `apiGet(request, '/api/requirements')` and compares the page with that answer, instead of hard-coding titles or states.

To put the page in a data state the fixture does not have, intercept the list request in the test with `page.route('**/api/requirements', …)`: fulfil with a changed JSON body, hold it, or `route.abort('failed')`. Do not fulfil with a 5xx status: the helpers fail a test on any 5xx response. A test that aborts a request calls `allowConsoleError(page, /Failed to load resource/)`. Requirement record requests (`/api/requirements/<key>`) must not be caught by that route: match the list path exactly.

## Scenarios

Flow (`requirements-flow.spec.ts`; run on `desktop-light`, `desktop-dark`, `tablet-light`, `mobile-light`, `mobile-dark`). A scenario that depends on the viewport reads `page.viewportSize()` and asserts the behaviour for that width in the same test; it never skips.

- **C-S01** — Given the clear UI is on, when `/requirements` is opened, then the page root, exactly one `h1` "Requirements" and the region "Requirements flow" are visible; the five phase headers appear in the order define, plan, build, review, release; the number of cards equals the number of requirements the API reports; the footer reads "N of N requirements"; and the address is exactly `/studio/requirements` with no query once the page has settled.
- **C-S02** — Every card is where the server says: for each requirement the API reports, the card with that `data-key` is inside the cell of its `phase`, shows its `title` and `state_label`, has `data-state` equal to its `state`, and its action is a link with the text of `next_action.label` whose path is `/studio/requirements/<key, encoded once>/<next_action.section>`; or, when `next_action.id` is `none`, the card has no `[data-action]` element. Each phase header's count equals the number of requirements in that phase.
- **C-S03** — The filters split the list: the counts on Needs you, In progress and Shipped add up to the count on All; after a click on each filter the address has that `filter` (none for All), the button is pressed, the number of cards equals the count on the button, and the footer reads "<count> of <total> requirements". Under Needs you every card's requirement has `needs_you` true in the API answer.
- **C-S04** — The address is the view: opening `/requirements?view=list&filter=needs_you&repo=beta` shows the table with exactly the beta requirements whose `needs_you` is true; a reload shows the same; opening `/requirements?view=board&filter=mine&repo=nowhere&lanes=team` shows the default flow with every card.
- **C-S05** — Back returns to the previous view: from the default view, click Shipped, then List; `goBack` shows the Shipped flow again (Shipped pressed, region visible), a second `goBack` the default view with every card.
- **C-S06** — The repository choice narrows everything: choosing "beta" gives `?repo=beta`, only cards whose key starts with `beta:`, the All count equal to that number, and no `.lc-flow-card__repo` text; with all repositories shown the beta cards do carry the repository name; choosing "All repositories" removes `repo` from the address.
- **C-S07** — Swimlanes show every requirement once and fold: with Swimlanes "Repository" the address has `lanes=repository`, the lanes are `repo:alpha` then `repo:beta`, the cards total the API's count with no key twice, and each lane holds only its repository's cards. Folding the first lane sets its toggle to `aria-expanded="false"`, removes its cards, leaves the other lane's cards, and shows a number in each of its cells that has requirements; unfolding brings every card back. With "Agent" the lanes are `agent:builder` then `agent:`, and each card's lane matches its `agent` in the API answer.
- **C-S08** — The List view is a real table: after a click on List the table "Requirements" has one body row per requirement, in the API's order, each with the title, state label and the same action link as its card had; there is no flow region and no legend. At 700 px and below, the column header row is not visible and the first body row's Phase cell shows the label "Phase" before its value (its `::before` content); above 700 px the header row is visible.
- **C-S09** — The page never scrolls sideways and the flow pans inside its region: `expectNoHorizontalOverflow` passes in the flow view without lanes, with Repository lanes, and in the List view. At widths below 1050 px the region's `scrollWidth` is greater than its `clientWidth` and its `scrollLeft` can be set to a positive value; the Release header can be scrolled into view inside it.
- **C-S10** — (negative) Nothing moves by dragging: no element on the page has `draggable="true"`; after a pointer drag of the first card from its place to the Release column (mouse down, several moves, mouse up), the card is still in its original cell, it is still there after a reload, and no request with a method other than GET was sent from the start of the drag onwards. (The shell's blog provider posts `/api/forgesdlc-blog/sync` once whenever the application loads; that request is not caused by dragging and is not counted.)
- **C-S11** — Dark is dark here too: on a dark project the computed background of a card is `rgb(17, 24, 39)` and of the region is the same; on a light project a card's background is `rgb(255, 255, 255)`. The state badge text is visible in both. Headings follow the theme: the page's `h1` and a card's title have the same computed colour as `.lc-root`, which on a dark project is `rgb(248, 250, 252)`.

Dialogs and navigation (`requirements-dialogs.spec.ts`; run on `desktop-light` and `mobile-light`):

- **C-S20** — A title opens quick inspect: a click on a card's title opens one `dialog[open]` whose `h2` is that title; the list "Lifecycle" has five items and exactly one `aria-current="step"`, on the phase the API reports; the "Next step" block holds the same action as the card; there is a link "Open requirement". The Close button closes it and focus is back on the title button.
- **C-S21** — Escape closes quick inspect and focus is back on the title button (`expectFocusReturns` from the helpers).
- **C-S22** — A phase header opens that phase's queue: a click on the Build header opens a dialog whose `h2` reads "Build · N requirements" with N the API's build count, the text "Assign and implement", and one row per build requirement in the API's order. With the Needs you filter on, the same header gives the count and rows of the build requirements whose `needs_you` is true.
- **C-S23** — A title in the queue hands over to quick inspect: after a click on a row's title there is exactly one `dialog[open]`, its `h2` is that requirement's title, the queue heading is gone, and the dialog is still open after the page has had time to process the queue's close (assert with `expect(...).toBeVisible()` after `page.waitForFunction` on the open-dialog count, not with a fixed delay). After Close no dialog is open and focus is on the Build phase header that started the journey.
- **C-S24** — "Open requirement" opens the record: from quick inspect of the first plan-phase requirement the API reports, the link lands on `/studio/requirements/<key, encoded once>`; the record page shows a heading with the Epic id and never the text "Missing WBS scope"; `goBack` returns to the flow.
- **C-S25** — A card's action opens its section: for a requirement whose action section is `plan` (take it from the API answer), a click on the card's action lands on `/studio/requirements/<key>/plan` and in the navigation "Requirement panels" the button "Breakdown" is the active one; the link "← Requirements" returns to `/studio/requirements`.
- **C-S26** — A blocked action explains itself: for a requirement the API reports with a non-empty `next_action.blocked_reason`, the card's action is a link whose accessible description is that reason, and the reason is visible on the card.
- **C-S27** — Focus mode gives the flow the window: before, the visible primary navigation and the top bar are visible. After a click on "Focus": `.lc-root` has `data-lc-focus="true"`, the sidebar, the bottom navigation and the top bar are all not visible, the button reads "Exit focus", and above 700 px the flow region is wider than it was. Escape brings the navigation back. Focus again, then "Exit focus": the same.
- **C-S28** — In focus mode Escape belongs to an open dialog first: with focus mode on and quick inspect open, one Escape closes the dialog and focus mode is still on; a second Escape ends focus mode.
- **C-S29** — Focus mode does not follow the person to another page: with focus mode on, open a requirement's record from quick inspect; on the record page the visible primary navigation is shown and `.lc-root` has no `data-lc-focus`.

Data states (`requirements-states.spec.ts`; run on `desktop-light`):

- **C-S40** — Loading is shown, not a blank page: with the list request held by the test, the page shows "Loading the flow" in a `status` element, with no filter group and no flow region; when the test releases the request the flow appears with every card.
- **C-S41** — A failed first load can be retried: with the list request aborted, an `alert` shows "The flow could not be loaded" and a button "Try again"; the page shows no stack trace (no "Traceback", no "at http"); after the test stops intercepting, "Try again" brings the flow.
- **C-S42** — An empty workspace is a designed state: with the list fulfilled as the API's own answer but `requirements: []`, the page shows "Start with an outcome", no group "Filter requirements" and no `.lc-req-footer`.
- **C-S43** — Stale data blocks actions until refreshed: load normally; then abort further list requests and dispatch `visibilitychange` on the document; the notice "Refresh this flow before changing or approving work." appears, every card is still shown, no `[data-action]` element is a link, and each is a disabled button whose `aria-describedby` is the id of the notice's sentence. Stop intercepting and click "Refresh": the notice is gone and the actions are links again.
- **C-S44** — An unreadable repository is named, its error text is not shown: with the list fulfilled as the API's own answer plus `errors: [{ repo: 'gamma', error: 'Traceback (most recent call last): boom' }]`, the page shows "1 repository could not be read: gamma. Its requirements are not shown." and the document text contains neither "Traceback" nor "boom".
- **C-S45** — Filters that match nothing offer the way back: `/requirements?filter=shipped&repo=beta` shows "No work matches these filters" and the toolbar, with no flow region; "Clear filters" removes `filter` and `repo` from the address and shows every card.
- **C-S46** — (negative) With the clear UI off (`clearFlag: 'off'`), `/requirements` shows the old page: no `[data-testid="requirements-flow-page"]`, no clear shell, and `.le-studio-chrome` is visible with text.
- **C-S47** — The page does not hammer the server: count the list requests (`page.on('request')`, URL path exactly `/api/requirements`). The initial load makes exactly one; nothing more arrives while the test opens and closes a dialog and changes a filter; a dispatched `visibilitychange` makes exactly one more.

The P2 specs are re-run in this stage as well, because the requirements route now renders the new page. Fable has restored their comparison of path and query for a landing on `/studio/requirements`. They get no new scenarios here; a failure in them is a finding of this stage.

## Allowlist

- `lenses-enterprise/e2e/clear-ui/requirements-flow.spec.ts` — new
- `lenses-enterprise/e2e/clear-ui/requirements-dialogs.spec.ts` — new
- `lenses-enterprise/e2e/clear-ui/requirements-states.spec.ts` — new
- `docs/prompts/fl-clear-ui-pdca/findings/C.md` — new; the detail sections only; Fable owns the index table's status, class, fix commit and re-test columns

Not allowed: any product source file, `helpers.ts` (report a helper gap as a finding), the fixture workspace or its builder, other spec files (including `shell.spec.ts` and `legacy-routes.spec.ts`), this file, `STATUS.md`. No `git commit`.

## T1 Specs

1. Read `lenses-enterprise/e2e/clear-ui/helpers.ts`, `lenses-enterprise/e2e/clear-ui/shell.spec.ts` (the conventions of an existing browser spec in this suite) and `lenses-enterprise/playwright.clear-ui.config.ts`. For selectors read, under `lenses-enterprise/src/features/clear/`: `requirements/RequirementsFlowPage.tsx`, `RequirementsToolbar.tsx`, `RequirementFlow.tsx`, `FlowCell.tsx`, `Swimlane.tsx`, `RequirementCard.tsx`, `RequirementAction.tsx`, `RequirementTable.tsx`, `RequirementInspectDialog.tsx`, `PhaseQueueDialog.tsx`, `ui/Dialog.tsx`, `ui/FocusButton.tsx`. For the record page read `lenses-enterprise/src/pages/RequirementPage.tsx`.
2. Write the three spec files: one test per scenario, title prefixed with the scenario id (`'C-S01 …'`). Import `test`, `expect`, `gotoStudio`, `expectNoHorizontalOverflow`, `expectFocusReturns`, `allowConsoleError`, `apiGet`, `keySegment` from `./helpers` as needed. Put the flag-off scenario in its own `test.describe` with `test.use({ clearFlag: 'off' })`.
3. Share small helpers inside a spec file (for example a function that fetches the API list and types it). Do not create a shared module.
4. Use role and name selectors first, test ids and `data-` attributes second, classes last.
5. Wait on conditions (`expect(page).toHaveURL(...)`, `expect(locator).toBeVisible()`, `expect.poll`), never on fixed delays.
6. After a `page.reload()` or a `page.goBack()` wait for the shell or the page root again before asserting (the workspace splash can show first after a reload).
7. Keep each test independent: each starts from its own `gotoStudio`. No test relies on another's state.
8. You may add exploratory tests titled `'C-X01 …'`. You may not drop or merge scenarios. Never `.skip`, `.only` or `.fixme`.
9. Do not run Playwright in T1.

## T2 Run

One command per turn, from `lenses-enterprise/` unless stated, in this order:

1. `systemctl --user is-active fl-clear-ui-fixture.service` — if it is not `active`, stop and report; Fable starts it.
2. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/requirements-flow.spec.ts --project=desktop-light`
3. **Early stop.** If that first command has more than three failing tests, do not run the other projects of that file yet: go on with step 5 and step 6 on `desktop-light` only, then write the findings and report. Failures that repeat on every project add nothing until the first ones are fixed.
4. Otherwise the same file for `--project=desktop-dark`, then `--project=tablet-light`, then `--project=mobile-light`, then `--project=mobile-dark`: one command each.
5. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/requirements-dialogs.spec.ts --project=desktop-light`, then (unless the early stop applies) `--project=mobile-light`.
6. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/requirements-states.spec.ts --project=desktop-light`
7. Unless the early stop applies, the P2 specs: `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/shell.spec.ts --project=desktop-light`, then the same for `--project=mobile-light`; then `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/legacy-routes.spec.ts --project=desktop-light --grep "\[batch1\]"` and the same for `batch2`, `batch3`, `batch4`: one command each.
8. Write `docs/prompts/fl-clear-ui-pdca/findings/C.md` in the format of `_test-stage-template.md`. A passing scenario gets no finding. Record the pass and fail counts read from each run, and which commands were not run because of the early stop. One finding per distinct defect, not per project: list the projects where it shows. If everything passed, the index table has a header and no rows.

If a spec is wrong (a selector that does not match what the product files say, a wrong wait), fix the spec and re-run that one command; say so in the report. If the product is wrong, do not fix it and do not weaken the test: record the finding. If you cannot tell which it is, record the finding and say what you checked.

## T3 Remediate

Fable only. Classify each finding (product defect, spec defect, fixture or environment defect, accepted deviation with a reason). One fix, one commit. Add a unit test where the defect reproduces below the browser. Missing scope becomes a new leaf. After a product fix Fable rebuilds the bundle and restarts the fixture service.

## T4 Re-test

Re-run the spec files Fable lists in the Round log, one file and one project per command. For each finding append the re-test result and evidence path to its detail section. Do not edit the index table's status.

## Run limits

- One Playwright command per turn, one spec file and one project per command, one worker, headless only.
- No headed mode, UI mode, debug mode or report server.
- Bundled Chromium with a temporary profile. Never the operator's Edge profile, never ports 9222 or 9223.
- Never build. Never start, stop or restart the fixture service. The bundle is built once per stage by Fable.
- Each command should finish in about 60 seconds; the per-test timeout is 30 seconds. If a command runs past two minutes, stop it and report.
- Stop signals: an AppArmor denial, `Command failed to spawn: Aborted`, or any sign of the desktop session degrading. Do not retry. Report the exact command so the operator can run it.
- Never lock the screen, log out, or kill session processes.

## Report

```
STEP: C-T1 | C-T2 | C-T4
SPEC FILES:
- path (N tests)
SCENARIO COVERAGE:
- C-S01 -> test title
RUN (T2/T4 only):
- command -> passed N, failed M, duration
FINDINGS FILE: path (N findings: b blocker, m major, n minor)
STOP SIGNALS: none | what happened and the exact command
OPEN QUESTIONS:
- none | question
```

## Round log

Appended by Fable: round number, findings triaged, fix commits, the spec files to re-run.

- **Round 1** (2026-11-27) — four findings triaged (see the triage notes in `findings/C.md`).
  - Product fixes: F-C-001 `d1ee639`, F-C-003 `4bfcd86`, F-C-004 `ec9a610`.
  - Spec change by Fable (scenario C-S10 above updated to match): F-C-002, requests are judged from the start of the drag, the shell's blog sync is left out, and a reload proves the card stayed.
  - Bundle rebuilt and fixture restarted after the fixes.
  - Re-run, one command each, from `lenses-enterprise/`:
    1. `requirements-flow.spec.ts` on `desktop-light`, `desktop-dark`, `tablet-light`, `mobile-light`, `mobile-dark`.
    2. `requirements-dialogs.spec.ts` on `desktop-light`, `mobile-light`.
    3. `requirements-states.spec.ts` on `desktop-light` (the dialog and the page changed).
    4. `shell.spec.ts` on `desktop-light`, `mobile-light`.
  - Not re-run: `legacy-routes.spec.ts` (64 of 64 passed in T2; the fixes change no routing, and the Markdown renderer behaves as before wherever it is not given a heading level).
  - C-S09 never reached its pan check on tablet or mobile in T2. If it fails there now, that is a new finding, not a re-test result of F-C-001.
  - Result: 10 commands, 117 passed, 0 failed.
- **Round 2** (2026-11-27) — one finding from Fable's UX review at gate G3, F-C-005 (titles dark on dark in the dark theme), which no test had caught.
  - Product fix: `50430a8`. Scenario C-S11 above and its test now compare title colours with the page's text colour.
  - Bundle rebuilt and fixture restarted after the fix.
  - Re-run, one command each, from `lenses-enterprise/`:
    1. `requirements-flow.spec.ts` on `desktop-light`, `desktop-dark`, `mobile-dark`.
    2. `requirements-dialogs.spec.ts` on `desktop-light` (the fix also changes dialog titles and one dialog heading's selector).
    3. `requirements-states.spec.ts` on `desktop-light` (state-panel titles).
