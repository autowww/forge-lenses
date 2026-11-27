# Findings — P3 — Requirements flow

Run: 2026-11-27, 14 commands, passed 129, failed 52. Early stop did not apply (the first flow command had one failure). No command was skipped. No spec file was edited.

| id | scenario | severity | status | class | fix commit | re-test |
|---|---|---|---|---|---|---|
| F-C-001 | C-S09 | major | closed | product defect | `d1ee639` | passed |
| F-C-002 | C-S10 | major | closed | spec defect | spec change (round 1) | passed |
| F-C-003 | C-S23 | major | closed | product defect | `4bfcd86` | passed |
| F-C-004 | B-S15 | minor | closed | product defect (predates the program) | `ec9a610` | passed |
| F-C-005 | C-S11 | major | closed | product defect | `50430a8` | passed |

Re-test: 2026-11-27, 10 commands, passed 117, failed 0.
Re-test round 2: 2026-11-27, 5 commands, passed 51, failed 0.

### Triage notes (Fable, round 1)

- **F-C-001** — Not the grid's minimum width: the region contained that correctly. The phase headers and empty cells carry text hidden for screen readers, which is absolutely positioned. The scrolling region was not positioned, so that text was laid out against the page and sat up to a thousand pixels to the right, which widened the document. The flow region and the table wrapper are now positioned. A stylesheet check (`featureStyles.test.ts`, "a region that scrolls sideways is positioned") fails for any future region that repeats this; it was red for the table wrapper before the fix. This one defect accounts for 44 of the 52 failures.
- **F-C-002** — The card did not move and nothing was stored. The single POST is the shell's blog provider syncing whenever the application loads, on every page and in every shell; it has nothing to do with dragging. The scenario forbade any non-GET for the whole test, which was wider than its purpose. It now judges requests from the start of the drag, leaves that one path out, and additionally reloads to prove the card is still in its cell. That the clear shell still mounts the blog provider at all is recorded for P10 and P13.
- **F-C-003** — The quick inspect's opener is the queue row, which leaves the document with the queue, so there was nothing to return focus to. The page now remembers what opened the queue and the dialog returns focus there (`returnFocusTo`). The first unit test for this passed without the fix, because the dialog stand-in used in unit tests let focus move behind an open dialog, which a browser does not. The stand-in now ignores focus outside an open modal; with that the test fails without the fix and passes with it.
- **F-C-004** — Before C09 the old record page could not open this address at all and showed "Missing WBS scope", so the proposal was never rendered in a browser test. Now it is, and the proposal's own `# heading` became a second `h1`. Author text in the record panel now starts at `h4`, under the panel's "Proposal" and "Lite spec" headings; unit test in `MarkdownBody.test.tsx`. The new record page (P6) must do the same.

### Triage notes (Fable, round 2)

- **F-C-005** — Not found by a test. All 117 tests of the round 1 re-test passed with this defect present; Fable found it by looking at screenshots for the UX review at gate G3. C-S11 checked the background of a card and that the badge was legible, and never the titles. The scenario and its test now compare the colour of the page title and of a card title with the colour of the page's text.

## F-C-005

- Spec and test: `e2e/clear-ui/requirements-flow.spec.ts` › `C-S11 card and region backgrounds follow the project theme` (assertion added in round 2)
- Severity: major (an acceptance criterion fails: the page must be usable on a dark project)
- Expected: on a dark project the page title and the card titles are light, like the rest of the text.
- Observed: the `h1` "Requirements" and every card title were dark on the dark background and close to unreadable. The List view's titles, the phase headers and the badges were fine. Projects: desktop-dark, and by the same cause mobile-dark.
- Evidence: `lenses-enterprise/test-results/ux-g3/flow-desktop-dark.png` and `lanes-desktop-dark.png` at the time of the review (the directory is cleared by later Playwright runs).
- Suspected area: the shared site theme (`/__ks/css/forge-theme.css`, `h1, h2, h3, h4, h5, h6 { color: var(--forge-text) }`), which follows the old shell's palette, not the clear theme. Any heading in the clear UI without its own colour was affected, including dialog titles and state-panel titles.
- Re-test: passed (2026-11-27). Covered by `requirements-flow.spec.ts` C-S11 on desktop-light (11 passed, 34.9s), desktop-dark (11 passed, 37.1s), and mobile-dark (11 passed, 39.0s). The same fix's dialog titles and state-panel titles were covered by `requirements-dialogs.spec.ts` on desktop-light (10 passed, 26.2s) and `requirements-states.spec.ts` on desktop-light (8 passed, 20.3s). No failure, so no evidence path.

## F-C-001

- Spec and test: `e2e/clear-ui/requirements-flow.spec.ts` › `C-S09 the page does not scroll sideways and the flow pans in its region`. The same overflow is what the page fixture reports, after a passing body, for every other test that finishes on the flow. Flow, tablet-light, mobile-light, and mobile-dark: C-S01, C-S02, C-S03, C-S04, C-S05, C-S06, C-S07, C-S11. Dialogs, mobile-light: C-S20, C-S21, C-S22, C-S24, C-S26, C-S27, C-S28. Shell, mobile-light: `B-S01 clear shell shows the project theme and replaces the old header`, `B-S04 exactly one primary navigation is visible`, `B-S05 bottom navigation links are at least 44px and stay inside the viewport`, `B-S06 skip link is the first tab stop and focuses main`, `B-S07 theme toggle flips, is stored, and survives reload`, `B-S08 dark root background is rgb(7, 11, 18) and light is not`, `B-S13 back from deploy returns to requirements and stays there`, `B-S16 an unknown path ends on requirements inside the shell`, `B-S17 shell pages do not scroll sideways`.
- Severity: major (an acceptance criterion fails)
- Expected: `document.documentElement` does not scroll sideways (`scrollWidth` at most `clientWidth + 1`) in the flow view, with Repository lanes, and in the List view. Below 1050 px the flow region pans inside itself, and the Release header can be scrolled into view there.
- Observed: with the flow on screen the document is wider than the viewport. Tablet-light (768): `scrollWidth` 1138 against `clientWidth` 768 (1168 with repository swimlanes). Mobile-light and mobile-dark (390): `scrollWidth` 935 against `clientWidth` 390 (956 with swimlanes). C-S09 stops on that first check, so the pan check and the List-view check in that test never ran. C-S08, which ends on the List view, passed on all five flow projects. Tests that end on another page (record, ship, settings) passed the same check. Desktop-light and desktop-dark did not overflow.
- Evidence: `lenses-enterprise/test-results/clear-ui/requirements-flow-requirem-6b834-the-flow-pans-in-its-region-tablet-light/error-context.md`; `lenses-enterprise/test-results/clear-ui/requirements-flow-requirem-c8993-heading-and-a-clean-address-mobile-light/error-context.md`; `lenses-enterprise/test-results/clear-ui/shell-shell-B-S17-shell-pages-do-not-scroll-sideways-mobile-light/error-context.md`. Later commands in this run clear `test-results`, so those files may no longer be on disk; the numbers above are what those commands printed.
- Suspected area: `lenses-enterprise/src/features/clear/styles/clear-flow.css` (`.lc-flow-grid` `min-width: 1050px`, `1030px` below 700 px, inside `.lc-flow-scroll`) and `.lc-main` in `clear-ui.css`, which does not keep that minimum inside the viewport. The overflow grows a little more with swimlanes.
- Re-test: passed (2026-11-27). Covered by `requirements-flow.spec.ts` on desktop-light, desktop-dark, tablet-light, mobile-light, and mobile-dark (11 passed on each). C-S09 passed on all five, including the pan check below 1050 px on tablet-light, mobile-light, and mobile-dark. The same document-overflow check also passed in `requirements-dialogs.spec.ts` on mobile-light (10 passed) and `shell.spec.ts` on mobile-light (17 passed, including B-S17).

## F-C-002

- Spec and test: `e2e/clear-ui/requirements-flow.spec.ts` › `C-S10 nothing moves by dragging a card`
- Severity: major (an acceptance criterion fails)
- Expected: nothing is `draggable="true"`; after a pointer drag of the first card onto the Release column the card is still in its original cell; no request during the test uses a method other than GET.
- Observed: the draggable count was 0 and the card was still in its original cell (`toHaveCount(1)` passed). The methods list then contained one `POST`. The desktop-light trace has a single non-GET: `POST http://127.0.0.1:17561/api/forgesdlc-blog/sync`. That call is `ForgesdlcBlogProvider` syncing on mount (`App.tsx` wraps the studio in the provider; `syncRemote` posts from the effect in `ForgesdlcBlogContext.tsx`). The clear requirements feature does not post. The same single-POST failure was printed on desktop-dark, tablet-light, mobile-light, and mobile-dark. On the narrow projects this assertion failed inside the test, so the overflow fixture did not also report. The scenario text forbids every non-GET for the whole test, which includes opening the page. The drag itself did not move the card. The test was left as written.
- Evidence: `lenses-enterprise/test-results/clear-ui/requirements-flow-requirem-e7e61-ng-moves-by-dragging-a-card-desktop-light/error-context.md` and that run's `trace.zip` (`0-trace.network`). The trace was read during this stage; a later command may have cleared `test-results`.
- Suspected area: `lenses-enterprise/src/context/ForgesdlcBlogContext.tsx` (`POST /api/forgesdlc-blog/sync` on mount), not the card drag
- Re-test: passed (2026-11-27). Covered by `requirements-flow.spec.ts` C-S10 on desktop-light, desktop-dark, tablet-light, mobile-light, and mobile-dark (11 passed on each project). The drag assertion held on every project.

## F-C-003

- Spec and test: `e2e/clear-ui/requirements-dialogs.spec.ts` › `C-S23 a queue title hands over to quick inspect and Close returns to Build`
- Severity: major (an acceptance criterion fails)
- Expected: after Close, no `dialog[open]` remains and focus is on the Build phase header that opened the queue.
- Observed: the open-dialog count was 0. `button.lc-phase-head[data-phase="build"]` was not focused (Playwright: resolved the button, value `inactive`, 10s). The handover itself had already passed: one open dialog, its `h2` the requirement title, the queue heading gone. Projects: desktop-light and mobile-light. On mobile the failure is this focus check, not the page-overflow fixture.
- Evidence: `lenses-enterprise/test-results/clear-ui/requirements-dialogs-requi-2ba03--and-Close-returns-to-Build-desktop-light/error-context.md`
- Suspected area: `lenses-enterprise/src/features/clear/ui/Dialog.tsx` (on close it focuses the element that was active when that dialog opened) together with `RequirementsFlowPage.tsx` (a queue title replaces the phase dialog with inspect). The inspect dialog's opener is the queue row button, which is no longer in the document, so focus does not land on the Build header.
- Re-test: passed (2026-11-27). Covered by `requirements-dialogs.spec.ts` C-S23 on desktop-light (10 passed, 26.7s) and mobile-light (10 passed, 25.8s). Close returned focus to the Build header on both.

## F-C-004

- Spec and test: `e2e/clear-ui/shell.spec.ts` › `B-S15 a record section URL is kept and an unknown section folds back`
- Severity: minor (visual deviation that does not affect the task)
- Expected: at most one visible `h1`. The test's own URL checks had already passed: `/requirements/alpha%3AM1E3/plan` stays on `/studio/requirements/alpha:M1E3/plan`, and `/requirements/alpha%3AM1E3/nonsense` folds back to `/studio/requirements/alpha:M1E3`, with Requirements current.
- Observed: visible `h1` count 2. The snapshot shows `h1` `M1E3` on the record page and, inside the Proposal region, `h1` `Export requirement evidence`. Projects: desktop-light and mobile-light. On mobile the overflow check runs first and passed, so this page is not the flow overflow; the failure is the second heading.
- Evidence: `lenses-enterprise/test-results/clear-ui/shell-shell-B-S15-a-record-01da0--unknown-section-folds-back-desktop-light/error-context.md`
- Suspected area: `lenses-enterprise/src/pages/RequirementPage.tsx` and the proposal body rendered in the Spec panel for `alpha:M1E3` (that body starts with a heading the page leaves as `h1`)
- Re-test: passed (2026-11-27). Covered by `shell.spec.ts` B-S15 on desktop-light (17 passed, 1.2m) and mobile-light (17 passed, 1.1m).
