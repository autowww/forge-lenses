# Status — Forge Lenses clear UI

Owned by Fable. One row per step in `ORDER.txt`. Status is one of `planned` (leaf not written yet), `ready` (leaf written and linted), `red`, `green`, `blocked`, `n/a`.

Branch `feature/clear-ui`, from the baseline commit on `ux/11-onboarding-qa-telemetry`. Nothing is pushed.


## P0 Baseline and scaffold (Fable)

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| S00 | green | 1 | 41ff30d | Baseline committed on `ux/11-onboarding-qa-telemetry` (472 files; secret scan clean; `workbench/studio-ribbon-prep/` ignored, about 25 MB of capture output). Branch `feature/clear-ui` created from it. |
| S01 | green | 1 | c50c24e | Pack unpacked to `workbench/clear-ui-pack/`; four JSON contracts copied to `docs/design/ux-interface/clear-ui/`. |
| S02 | green | 1 | c50c24e | `ORDER.txt` (146 steps), templates, `_locked-design.md`, gate script with all guards, runner rule `Code/.cursor/rules/forge-lenses-clear-ui-pdca.mdc`. |
| S03 | green | 1 | c50c24e | `IMPLEMENTATION-MAP.md`; leaf files A01 to A06 pass `--lint`. |
| S04 | green | 1 | c50c24e | Fixture builder, fake workcell, fake Fleet, launcher, Playwright config, `helpers.ts`. `python3 -m pytest tests/test_clear_ui_fixture_workspace.py -q`: 7 passed. |
| S05 | green | 2 | c50c24e | Canary: 2 passed in 1.3 s (`desktop-light`). First attempt failed before launch on a missing Chromium build (1217), since downloaded. No session stop signal. Details in `gates/G0.md`. |
| G0 | green | 1 | c50c24e | `check-phase-gate.sh --gate G0`. Assumptions and the Testing review are in `gates/G0.md`: proceed with conditions. |

## P1 Read model (backend)

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| A01 | green | 1 | bba4282 | Column-to-phase mapping. 9 tests passed; gate ok; diff read by Fable, no deviation. |
| A02 | green | 1 | 39a1172 | Next-action resolver. 21 tests passed (30 with A01); gate ok; diff read by Fable, no deviation. |
| A03 | green | 1 | 9a0f103 | Requirement and plan revisions. 14 tests passed; gate ok; diff read by Fable, no deviation. |
| A04 | green | 1 | 504d3ab | List read model. 17 tests passed; gate ok; diff read by Fable. For the G4 Security review: `run.request_path` is an absolute path and per-repository `errors` carry the exception message. |
| A05 | green | 1 | 58d7543 | Record read model. 12 tests passed; gate ok; diff read by Fable, no deviation. |
| A06 | green | 1 | 4fc0698 | GET handlers and a 14-line `serve.py` hook. 12 tests passed; all P1 unit files together: 92 passed in 11 s; gate ok; diff read by Fable, no deviation. |
| A-T1 | green | 1 | 3ed9903 | `read-model.api.spec.ts`, 20 scenarios, one test each. |
| A-T2 | green | 1 | 3ed9903 | 20 passed, 0 failed, 8.2 s. No finding from the run. |
| A-T3 | green | 1 | 3ed9903 | Fable raised F-A-001 from a live record (absolute host path in `run.request_path`); fixed with unit tests. |
| A-T4 | green | 1 | 68c1a7b | `A-X01` added; 21 passed, 0 failed, 8.3 s. F-A-001 closed. |
| G1 | green | 1 | 68c1a7b | `check-phase-gate.sh --gate G1`. Evidence and the Architecture review are in `gates/G1.md`: proceed. Full Python suite is the operator's to run. |

## P2 Shell and tokens (frontend)

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| B01 | green | 1 | d6cce29 | `lensesClearUiEnabled`, off by default, no Electron auto-on. 8 tests passed (re-run by Fable); lint clean; gate ok; diff read, no deviation. |
| B02 | green | 1 | b63c988 | Scoped light and dark tokens, `Button`, `Badge`, `StatePanel`. 20 tests passed (re-run by Fable); lint clean; gate ok; files read. One deviation accepted: an `eslint-disable-next-line react-refresh/only-export-components` on `stateTone` in `Badge.tsx`. |
| B03 | green | 1 | 3c14bb3 | `ClearShell`, `PrimaryNav`, `TopBar`, `pickStudioShell`; `Layout.tsx` picks the clear shell first. 22 tests passed (re-run by Fable); gate ok. Reported red on an existing eslint error at `Layout.tsx:139` outside the diff; closed by Fable (leaf Adjust log). Fable rewrote the executor's one-line shell choice as a constant and a formatted conditional. |
| B04 | green | 1 | c03e8e2 | `MobileNav`, skip link, top-bar Settings link, breakpoints 1200, 900, 700. 33 tests passed in the leaf check, 45 across `src/features/clear` (re-run by Fable); lint clean; gate ok; diff read. Deviations accepted: the shell test installs the real stylesheet into jsdom, and the small-screen Settings link is asserted by `aria-label` because a hidden link has no accessible name there. Icons are repeated in three files; to consolidate when the icon set grows. |
| B05 | green | 1 | b3785f1 | Native `Dialog` (focus returns to the opener, backdrop and Escape close through the `close` event) and `useClearTheme` with the top-bar toggle. 64 tests passed across `src/features/clear` (re-run by Fable); lint clean; gate ok; files read. Deviation accepted: the dialog test defines `showModal` and `close` stand-ins because jsdom has none; a real browser checks the dialog from P3. |
| B06 | green | 1 | 125d937 | `clearRedirectTarget`, four new routes, `SetupPage`, `ShipPage` path form; the shell redirects before the routed page renders. 81 tests passed (re-run by Fable); lint clean; gate ok; diff read. Fable tightened one test: the executor counted wizard renders in an effect, which a render that never commits would escape; it is now a spy called in the render body, and lint still passes. |
| B07 | green | 1 | c265c79 | `LEGACY_ROUTES`: 13 redirect, 2 same, 14 fold (9 in P6, 4 in P8, 1 in P9), 30 optional, 5 leave. 10 tests passed against the JSON contract, `clearRedirectTarget` and the `App.tsx` route table; lint clean; gate ok; table read by Fable against the contract. |
| B-T1 | green | 1 | | `shell.spec.ts` (17 tests) and `legacy-routes.spec.ts` (64 tests) written by Grok; every scenario B-S01 to B-S20 has a test. Fable corrected two scenarios before the run (B-S01 and B-S09 asserted on a wrapper the clear shell also has). |
| B-T2 | green | 1 | | Nine commands, 149 tests: 95 passed, 54 failed, 8 findings (1 blocker, 6 major, 1 minor). Commands ran 48 s to 2.2 min, over the stage's limit; no stop signal. |
| B-T3 | green | 1 | 4e32a4a, 473a96f, 85345a7, 1992477 | Four product fixes with unit tests (deploy query, injected setup bar, nested page heading, hook after early return), three scenario corrections, one accepted deviation (server-served `/studio/wizards`). Bundle rebuilt, fixture restarted. |
| B-T4 | green | 1 | | The same nine commands: 149 passed, 0 failed; shell commands 1.1 to 1.2 min each. Fable then added the panel-text assertion for the missing docs-health session and ran that one test: passed. |
| G2 | green | 1 | | `gates/G2.md`. Full vitest and Python suites not run by the agent; operator commands are in the gate file. |

## P3 Requirements flow (frontend)

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| C01 | green | 1 | 69ea176 | API adapter and useRequirements. Fable fix at verification: the hook stayed on "loading" under StrictMode (the in-flight marker survived the first effect's teardown); the marker is now the request's controller, cleared on unmount, with a test. |
| C02 | green | 1 | ad39fdf | RequirementCard, PhaseHeader, five-column flow. One deviation accepted (a space before the hidden count word so the header reads "5 requirements"). Fable polish: status-line spacing; card actions wrap and carry no underline. |
| C03 | green | 1 | f9ec3ba | swimlanes with collapse. Deviations accepted: lane separator on following lanes only, `z-index: 1` on the sticky lane label. |
| C04 | green | 1 | 2bf5cdc | List view and filter model. Decision: the three specific filters split the list (Shipped = shipped or closed; Needs you = the server's flag on what is not shipped; In progress = the rest), so their counts add up to All. Fable fix: no doubled border under the last stacked row. Lint evidence is the executor's run. |
| C05 | green | 1 | bbfe3c2 | quick-inspect and phase-queue dialogs. Known gap: quick inspect shows no outcome text until P6 (the list does not carry it). Fable: link-as-button underline rule in `clear-ui.css`, committed separately. |
| C06 | green | 1 | 023c992 | Focus mode. Decision: the button reads "Focus" or "Exit focus" (no `aria-pressed`, so the visible and accessible names agree); coming back to the page the mode was turned on for restores it. |
| C07 | green | 1 | 04016a3 | toolbar and view state in the URL. The executor found a false positive in Fable's stylesheet check (a modifier class before `::before` read as a custom property); Fable fixed the check (with a test of the reader) and restored the plain selectors. Default swimlanes are None; UX review at G3 may revisit. |
| C08 | green | 1 | 6c4480b | page assembly with data states behind the flag. Whole-project type check clean (48 s). To examine in the browser stage: where focus lands after closing a quick inspect that was opened from a phase queue. |
| C09 | green | 1 | bcef9d3 | old record page opens key and section URLs (added at G2: until P6 the record page is the old one, which could not open a key URL). The scope comes from `GET /api/requirements/<key>`, not from a path convention. Whole-project type check clean. |
| C-T1 | green | 1 | | Three spec files written by Grok (11, 10 and 8 tests); every scenario C-S01 to C-S47 has a test. Fable restored the path-and-query comparison in the two P2 specs first. |
| C-T2 | green | 1 | | Fourteen commands, 181 tests: 129 passed, 52 failed, 4 findings (3 major, 1 minor); 44 of the failures were one defect. The two `shell.spec.ts` commands ran 1.1 and 1.2 min, over the stage's guideline; no stop signal. |
| C-T3 | green | 2 | d1ee639, 4bfcd86, ec9a610, 50430a8 | Round 1: three product fixes with unit tests (sideways page scroll, focus after queue to inspect, second `h1` on the old record page) and one scenario correction (drag). Round 2: one product fix for a defect no test had caught, found by Fable in the G3 screenshots (titles dark on dark); C-S11 extended. Bundle rebuilt and fixture restarted after each round. |
| C-T4 | green | 2 | | Round 1: ten commands, 117 passed, 0 failed; Fable re-ran the flow spec on `mobile-light` independently, 11 passed. Round 2: five commands, 51 passed, 0 failed. `legacy-routes.spec.ts` was not re-run after the fixes (64 of 64 in T2). |
| G3 | green | 1 | | `gates/G3.md`. Full vitest and Python suites not run by the agent; operator commands are in the gate file. |

## P4 Ledger and guards (backend)

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| D01 | green | 1 | c07b9f4 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 13 passed in 1.8 s, gate ok; diff read. |
| D02 | green | 1 | dd3ac18 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 10 passed in 2.1 s, gate ok; diff read. |
| D03 | green | 1 | b52119b | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 21 passed in 4.0 s (the ten D02 tests unchanged), gate ok; diff read. |
| D04 | green | 1 | a34bdaa | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 16 passed in 0.2 s, gate ok; diff read. |
| D05 | green | 1 | 5b5ccb9 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 16 passed in 2.7 s, gate ok; both files read. The GET wiring is D09. |
| D06 | green | 1 | fe9c8f8 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 52 passed in 9.2 s, gate ok; diff and tests read. Note for G4: the record reads the ledger twice in one request (item, then approvals). Before the leaf, Fable moved `make_key`/`split_key` to `keys.py` (82af2e4, no behavior change, 76 tests re-run) so the read model can read approvals without an import cycle. |
| D07 | green | 1 | 80e9c0c | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 47 passed in 2.1 s, gate ok; diff read; Fable moved the new docstring sentence out of the summary line. Added at G3. |
| D08 | green | 1 | 50e718d | Grok 4.7 High, one attempt. Deviation in evidence only: collection stopped on the ImportError, so the red output does not show the two phase tests' TypeError. Fable re-ran: 67 passed in 6.7 s, gate ok; diff read. Added at G3. |
| D09 | green | 1 | 7ddc568 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 63 passed in 9.4 s, gate ok; diff read. One existing assertion changed by contract (`errors[].error` is the type name). Known gap: a caller without a session on an enforced workspace gets an empty list with no hint to sign in (UI, P10). Split from D05 when its leaf was written (seven files). |
| D10 | green | 1 | a92f08e | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 68 passed in 14.1 s (the executor's run took 25.3 s: one test called `monkeypatch.undo()`, which also dropped the fixture's validator patch and ran the real one; Fable replaced it with a restore of the one name), gate ok; module and diff read. Added at G3. For the reviews at G4: the handler sends inside its `try`, so a failed send is followed by a second send. |
| D-T1 | green | 1 | 9f9b5d3 | Grok 4.7 High: `ledger-guards.api.spec.ts`, 23 tests, one per scenario D-S01 to D-S23; type check passed; Fable read the spec. Stage file `D-T-ledger-guards.md`. Fable prepared the fixture first: two sessions for the fixture Studio (`--sessions`), and helpers for POST, access policy, file edits and reset. |
| D-T2 | green | 1 | | Grok 4.7 High: ledger-guards 22 passed, 1 failed in 4.1 s; read-model 21 passed in 3.2 s after it. One finding, F-D-001 (major). `findings/D.md`. |
| D-T3 | green | 1 | b4d09b1 | Fable: F-D-001 `70dac46` (one decision at a time per requirement), F-D-002 `597ad78` (answer sent once; Fable's read), F-D-003 `b4d09b1` (no decision without a name; security review). Each unit test run once without its fix. 77 passed in 14.0 s for mutations, access and per-caller. |
| D-T4 | green | 1 | | Grok 4.7 High: ledger-guards 23 passed in 3.2 s, read-model 21 passed in 5.0 s; D-S22 passed; no new finding. |
| G4 | green | 1 | | `gates/G4.md`. Architecture and Security review; one finding from the review fixed (F-D-003). Full Python suite not run by the agent; operator command is in the gate file. |

## P5 Actions (backend)

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| E01 | green | 1 | 2470950 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 48 passed in 17.8 s, gate ok; `create.py` and the create branch read. |
| E02 | green | 1 | 25fd8d8 | Grok 4.7 High, one attempt. Two accepted deviations, recorded in the leaf: a draft's empty plan revision is current, and an empty change folder is refused before the hub reads a missing proposal. Fable re-ran: 46 passed in 5.8 s (actions, next action, and the list), gate ok. |
| E03 | green | 1 | a381e0b | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 4 passed in 1.4 s, gate ok. The starter is a daemon thread and does not rewrite the request. |
| E04 | green | 1 | b964126 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 2 passed in 0.6 s. The failed result is moved aside unchanged and the charge stays in progress. |
| E05 | green | 1 | 023b3cd | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 3 passed in 1.0 s. The refresh starts on a daemon thread; the answer stays stale. |
| E06 | n/a | 0 | a92f08e | approve evidence — delivered by D10 (amendment of 2026-11-27) |
| E07 | green | 1 | 3d8a801 | Grok 4.7 High, one attempt. Accepted: the second link uses a new idempotency key, because the same key is a replay. Fable re-ran: 8 passed in 1.8 s, and the list tests stayed 18 passed. The result file is not opened. |
| E08 | green | 1 | da4674b | Grok 4.7 High, one attempt. Accepted: the function is packed onto fewer lines so `actions.py` stays inside the footprint band. Fable re-ran: 5 passed in 1.4 s. Sent and acknowledged are refused, and the phase stays in review. |
| E09 | green | 1 | 4aceaf4 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 6 passed in 1.0 s. The catalog lists every requirements route, and the dev preflight allows Idempotency-Key. |
| E-T1 | green | 1 | 1413358 | Grok 4.7 High: `actions.api.spec.ts`, 13 tests, one per scenario E-S01 to E-S13. No `e2e/clear-ui/tsconfig.json`, so the type check was not run. Fable read the spec. |
| E-T2 | green | 1 | | Grok 4.7 High: actions spec 9 passed, 4 failed (8.8 s); ledger-guards 19 passed, 4 failed (13.7 s). Eight findings in `findings/E.md`. |
| E-T3 | green | 1 | 3432bd0, edce306 | Reset restores the built repositories and the run directory, and keeps beta's uncommitted marker. D-S16 now expects create's empty body to be 400 missing_repository. |
| E-T4 | green | 1 | | Grok 4.7 High: actions spec 13 passed in 7.7 s. Ledger-guards 22 passed, D-S16 failed because `plan/approve` with `{}` is `400`. Fable corrected that assertion and re-ran D-S16: 1 passed in 1.2 s. No open finding. |
| G5 | green | 1 | | Security review. Eight findings, none open. One residual: two requirements can link one orphan run only if they overlap. Recommendation: Proceed. `gates/G5.md`. |

## P6 Requirement record (frontend)

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| F01 | green | 1 | 004e406 | Grok 4.7 High, one attempt. Accepted: the idempotency test returns a new Response per fetch, because one body can be read only once. Fable re-ran: 8 passed in 2.8 s. The client loads one record and posts a fresh idempotency key. |
| F02 | green | 1 | 1367dac | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 51 passed in 3.6 s. The page names the requirement, marks only the open section, and one click posts one action. |
| F03 | green | 1 | e698a67 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 55 passed in 3.2 s. Define shows the outcome and the criteria as text, and Ask reports that it is not available. |
| F04 | green | 1 | f98467c | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 25 passed in 2.2 s. The plan section shows the spec as text and names the revisions an approval binds. |
| F05 | green | 1 | 9b0fdf5 | Grok 4.7 High, one attempt. Accepted: line counts were read with git diff --numstat, which did not change files. Fable re-ran: 29 passed in 2.0 s. Build shows the run, records one prepare or copy, and assign posts only after confirm. |
| F06 | green | 1 | ca74320 | Grok 4.7 High. The first check failed because the old evidence test still expected an immediate post. Fable updated that one test to confirm in the dialog. Fable re-ran: 31 passed in 1.9 s. Review names the run and the documentation, and evidence posts only after confirm. |
| F-T1 | green | 1 | 4e96d77 | Grok 4.7 High: `requirement.browser.spec.ts`, 11 tests, one per scenario F-S01 to F-S11. No `e2e/clear-ui/tsconfig.json`, so the type check was not run. Fable read the spec. |
| F-T2 | green | 1 | | Grok 4.7 High: requirement spec 9 passed, 2 failed (49.7 s). Two blockers, both a hidden splash heading. |
| F-T3 | green | 1 | e814511 | A hidden splash keeps the word Studio as a paragraph. The visible splash still has one heading. Splash unit test: 2 passed. Studio bundle 1.0.117. |
| F-T4 | green | 1 | | Grok 4.7 High: requirement spec 11 passed, 0 failed (27.5 s). No open finding. |
| G6 | green | 1 | | UX review. Two findings, both fixed. Recommendation: Proceed. `gates/G6.md`. |

## P7 Release and process (backend)

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| H01 | green | 1 | ae283d9 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 11 passed in 0.06 s. A complete status stays verifying until a deploy or promote event reports success. |
| H02 | green | 1 | e802a23 | Grok 4.7 High, one attempt, no deviation. Fable re-ran the release tests with the record tests: 28 passed in 2.2 s. A release request stays requested, and another commit is refused. |
| H03 | green | 1 | 14df206 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 10 passed in 0.11 s. A fix fails verify and retries assign. A release request leaves deploy current. |
| H04 | green | 1 | 6f0b6f9 | Grok 4.7 High. The hook was first placed after a handler that already answers every /api/agents path. Fable moved it ahead of that prefix. Fable re-ran: 5 passed in 0.9 s. The catalog freshness test passed. Queues follow the ledger, and the orphan run is the only unlinked run. |
| H-T1 | green | 1 | e1cfe83 | Grok 4.7 High: `process.api.spec.ts`, 5 tests, one per scenario H-S01 to H-S05. No Playwright in T1. Fable read the spec. |
| H-T2 | green | 1 | | Grok 4.7 High: process spec 5 passed in 4.7 s; actions spec 13 passed in 5.7 s. No finding. `findings/H.md`. |
| H-T3 | green | 1 | | Fable: no open finding. No product change. |
| H-T4 | green | 1 | | Grok 4.7 High: process spec 5 passed in 4.5 s; actions spec 13 passed in 5.9 s. No open finding. |
| G7 | green | 1 | | No extra review. No open finding. Recommendation: Proceed. `gates/G7.md`. |

## P8 Agents and Release (frontend)

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| J01 | green | 1 | 9701f24 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 15 passed in 3.9 s. The release section names the eight states, and a release posts only after confirm. |
| J02 | green | 1 | 128ad37 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 3 passed in 3.2 s. The map lists the three lanes and their nodes, and a path on a queue item is not copied. |
| J03 | green | 1 | 84bb15b | Grok 4.7 High. Two J02 expectations now name edges and the state word. Fable re-ran: 6 passed in 1.8 s. Handoff lines are solid, the fix-and-retest line is dashed, and a node state comes from its queue. |
| J04 | green | 1 | 876c581 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 9 passed in 4.3 s. A step click lists its queue and handoff. Trace follows the requirement when it moves. |
| J05 | green | 2 | 60be0b3 | Grok 4.7 High. The first check still rejected `unlinked_runs` on the model. Fable named that one assertion. Second check: 13 passed in 3.9 s. An unlinked run is listed, and a link posts only after confirm. |
| J06 | green | 1 | 9d449d5 | Grok 4.7 High, one attempt, no deviation. Fable re-ran: 6 passed in 2.9 s. The agents route shows the process map, the unlinked runs, and Focus when the clear UI is on. |
| J-T1 | green | 1 | 372d38c | Grok 4.7 High: `agents.browser.spec.ts`, 5 tests, one per scenario J-S01 to J-S05. No Playwright in T1. Fable read the spec. |
| J-T2 | green | 1 | | Grok 4.7 High: agents spec 4 passed, 1 failed (27.1 s). One major: the Runs list stayed stale after a link. |
| J-T3 | green | 1 | 104ab24 | The page reloads the process only after a link returns HTTP 200 with ok true. RunsView unit tests: 5 passed in 2.4 s. Studio bundle 1.0.119. |
| J-T4 | green | 1 | | Grok 4.7 High: agents spec 5 passed, 0 failed (15.3 s). No open finding. |
| G8 | green | 1 | | UX review. One finding, fixed. Recommendation: Proceed. `gates/G8.md`. |

## P9 Repos and Ship (frontend)

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| K01 | green | 1 | db1b439 | Grok 4.7 High: 7 passed in 1.3 s. The page lists repositories from the requirements list and flags a dirty one. |
| K02 | green | 1 | 1ca667d | Grok 4.7 High: 4 passed in 1.1 s. Review changes opens a dialog that names no file and posts nothing. |
| K03 | green | 1 | f2ddb75 | Grok 4.7 High: 6 passed in 1.1 s. Three ship routes. A card keeps id and status and drops a host. |
| K04 | green | 1 | 463828e | Grok 4.7 High: 7 passed in 1.1 s. A pipeline row links the release-phase requirement. The deploy path is not requested. |
| K05 | green | 1 | bbed9e2 | Grok 4.7 High: 9 passed in 1.5 s. The flows panel lists ids and states when Fleet is not configured. |
| K-T1 | green | 1 | a89bdf7 | Grok 4.7 High: `repos.browser.spec.ts`, 3 tests, one per scenario K-S01 to K-S03. Href assertions include the `/studio` basename, matching the other clear-ui specs. No Playwright in T1. |
| K-T2 | green | 1 | | Grok 4.7 High: repos spec 3 passed, 0 failed (13.5 s). No finding. `findings/K.md`. |
| K-T3 | green | 1 | | Fable: no open finding. No product change. |
| K-T4 | green | 1 | | Grok 4.7 High: repos spec 3 passed, 0 failed (11.7 s). No open finding. |
| G9 | green | 1 | | No extra review. No open finding. Recommendation: Proceed. `gates/G9.md`. |

## P10 Settings and optional surfaces (frontend)

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| L01 | green | 1 | 0008ee9 | Grok 4.7 High: 2 passed in 0.8 s. The settings nav marks the current section and adds no heading. |
| L02 | green | 1 | 267e0ac | Grok 4.7 High: 5 passed in 3.7 s. Ctrl+K or Meta+K opens search. An empty field asks for text. A requirement links to itself. |
| L03 | green | 1 | 98f1995 | Grok 4.7 High: 2 passed in 2.6 s. Guide links Requirements, Agents, Repos, and Ship. It offers no sample. |
| L04 | green | 1 | 015fb59 | Grok 4.7 High: 6 passed in 2.5 s. An enabled surface links from Features. A disabled surface stays off the primary nav. |
| L-T1 | green | 1 | 865f430 | Grok 4.7 High: `settings.browser.spec.ts`, 4 tests, one per scenario L-S01 to L-S04. Href assertions include the `/studio` basename. No Playwright in T1. |
| L-T2 | green | 1 | | Grok 4.7 High: settings spec 2 passed, 2 failed (37.2 s). F-L-001 and F-L-002, both blocker. `findings/L.md`. |
| L-T3 | green | 1 | 3de006e | Fable: Ctrl+K was arriving during the splash. `gotoStudio` now waits until `.le-splash` is hidden. The command bar also leaves that shortcut to clear-ui search. |
| L-T4 | green | 1 | | Grok 4.7 High: settings spec 4 passed, 0 failed (16.1 s). Both findings fixed. |
| G10 | green | 1 | | No extra review. Two findings, fixed and re-tested. Recommendation: Proceed. `gates/G10.md`. |

## P11 Hardening

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| M01 | green | 1 | 2ca61b8 | 2 passed in 1.7s. A pointer press focuses an enabled button. A disabled button does not. |
| M02 | green | 1 | 977efee | 38 passed. Filter labels stay on one line below 700 px. The flow says to swipe below 1100 px. |
| M03 | green | 1 | 39a7504 | 12 passed. Bare links, strong text, and code inherit the clear colour. Muted text is at least 4.5:1 on both themes. |
| M04 | green | 1 | da63e60 | 1 passed. The keyboard journey spec uses Tab and Enter only. |
| M05 | green | 1 | 0579635 | 2 passed in 0.11s. Ten invariants name an existing test. The product trees do not embed the fixture. |
| M-T1 | green | 1 | 68cec8b | 3 tests written. Theme, swipe hint, and narrow filter labels. Playwright not run. |
| M-T2 | planned | 0 | | run and findings (Grok) |
| M-T3 | planned | 0 | | remediation (Fable) |
| M-T4 | planned | 0 | | re-test (Grok) |
| G11 | planned | 0 | | gate |

## P12 Flip and document

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| N01 | planned | 0 | | default the flag on |
| N02 | planned | 0 | | in-repo docs and ADR |
| N03 | planned | 0 | | to-be JSON and check-interface |
| N04 | planned | 0 | | handbook rebuild (Fable) |
| N-T1 | planned | 0 | | specs (Grok) |
| N-T2 | planned | 0 | | run and findings (Grok) |
| N-T3 | planned | 0 | | remediation (Fable) |
| N-T4 | planned | 0 | | re-test (Grok) |
| G12 | planned | 0 | | gate |

## P13 Retire (separate PR)

| step | status | attempts | commit | evidence |
|---|---|---|---|---|
| R01 | planned | 0 | | legacy header path |
| R02 | planned | 0 | | StudioShellV2 and the ribbon |
| R03 | planned | 0 | | StudioShellV3 and the square UI |
| R04 | planned | 0 | | copilot rail, SpecFlowBoard, EpicHubPanel, old pages |
| R05 | planned | 0 | | flags and dead tests |
| R-T1 | planned | 0 | | specs (Grok) |
| R-T2 | planned | 0 | | run and findings (Grok) |
| R-T3 | planned | 0 | | remediation (Fable) |
| R-T4 | planned | 0 | | re-test (Grok) |
| G13 | planned | 0 | | gate |
