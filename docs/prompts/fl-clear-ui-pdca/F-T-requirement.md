# F-T — Feature test stage for P6 — Requirement record

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P6 — Requirement record (frontend)
- Tester: Grok (one Task per step: T1, T2, T4)
- Remediator: Fable (main chat, T3)
- Kind: browser specs, desktop-light only

You are testing a delivered feature. You do not change product code. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

The feature under test is the requirement page on the fixture Studio at `http://127.0.0.1:17561`, with the clear UI flag on (the shared `test` fixture sets it). Open it with `gotoStudio`. There is no create form: the journey uses the fixture records that are already at each step.

Fixture facts, on a reset workspace:

- `alpha:M1E1` is `draft`. Its next action is `Create a plan`. Overview is Define.
- `alpha:M1E3` is `awaiting_approval`. Its next action is `Approve plan`. Its current section is `plan`.
- `alpha:M1E4` is `ready`. Its next action is `Assign agent`, and `alpha` is clean.
- `alpha:M1E6` is `blocked`. Its next action is `Request a fix`. It has a run.
- `alpha:M1E7` is `in_review`. Its next action is `Approve evidence`. Its run id is `run-epic-m1e7-1`. Read the commit from the record; do not guess it.
- `beta:M1E1` is `ready` and `Assign agent` is disabled because `beta` is dirty. The reason is `The repository has uncommitted changes.`
- `beta:M1E3` is `docs_stale`. Its next action is `Refresh documentation`. Its handbook shell is `flsw`.
- Loopback without a session acts as `local-dev@lenses.loopback` and may mutate.
- `FIXTURE_POLICY` makes `vera` a viewer of `alpha`. Her session cookie is `FIXTURE_SESSIONS.vera`.

**These specs change the fixture workspace.** Call `resetRequirementsState()` in `test.beforeEach` and in `test.afterAll`.

## Scenarios

Read the record with `apiGet` before asserting its title, commit, or run id. The page has one `h1`, the requirement title. The section navigation is named `Requirement sections`.

- **F-S01** — A deep link opens that section: `gotoStudio` to `/requirements/alpha%3AM1E3/plan`. The `h1` is the record's title. In `Requirement sections`, only Plan has `aria-current="page"`. The document has one `h1`.
- **F-S02** — Back and forward keep the section: from that plan page, follow the Define link. The URL ends with `/overview` and only Define has `aria-current="page"`. `goBack` returns to `/plan` and only Plan is current. `goForward` returns to `/overview` and only Define is current.
- **F-S03** — An unknown section opens the current one: `gotoStudio` to `/requirements/alpha%3AM1E3/nope`. The URL ends with `/plan` and only Plan is current.
- **F-S04** — A plan is requested and then approved: on `/requirements/alpha%3AM1E1/overview`, click `Create a plan`. Wait until `Approve plan` is visible. The ledger for `alpha:M1E1` has one `plan.requested`. Click `Approve plan`. Wait until `Assign agent` is visible. The ledger has one `plan.approved`. The `h1` is still the record's title.
- **F-S05** — Assign posts once: on `/requirements/alpha%3AM1E4/agent`, click `Assign agent`. The dialog shows `This starts a run for the current plan.` and the ledger has no `run.assigned`. `dblclick` `Start the run`. The ledger has one `run.assigned`.
- **F-S06** — (negative) A dirty repository is not assigned: on `/requirements/beta%3AM1E1/agent`, `Assign agent` is disabled and the page shows `The repository has uncommitted changes.` The ledger has no `run.assigned`.
- **F-S07** — A failed run stays on Build: on `/requirements/alpha%3AM1E6/agent`, the page shows `Verdict ` followed by the record's verdict and `Run ` followed by the record's run id. The page text does not contain `request_path`, `workcell-request.json`, or `/home`.
- **F-S08** — Refreshing documentation leaves it stale: on `/requirements/beta%3AM1E3/evidence`, the page shows `Documentation is stale.` and `flsw is stale.` Click `Refresh documentation`. The stale sentence is still visible. The ledger has one `docs.refresh_requested`. Do not sleep and do not wait for a handbook.
- **F-S09** — Evidence is recorded only after confirm: on `/requirements/alpha%3AM1E7/evidence`, the page shows `This run can be recorded as evidence.` Click `Approve evidence`. The dialog shows `This records evidence for run-epic-m1e7-1 at ` plus the record's commit. Click `Cancel`. The ledger has no `evidence.approved`. Open it again and click `Record evidence`. The ledger has one `evidence.approved`.
- **F-S10** — (negative) A viewer cannot approve: `setAccessPolicy(FIXTURE_POLICY)` and add the `vera` session cookie for the fixture origin. On `/requirements/alpha%3AM1E3/plan`, `Approve plan` is disabled and the page shows `You have read-only access to this repository.` The ledger has no `plan.approved`.
- **F-S11** — Ask does not send: on `/requirements/alpha%3AM1E1/overview`, click `Ask about this requirement`, fill `What changed?`, and submit `Ask`. The dialog shows `Ask is not available for this requirement yet.` No `POST` was made to a path that contains `/api/requirements`.

## Allowlist

- `lenses-enterprise/e2e/clear-ui/requirement.browser.spec.ts` — new
- `docs/prompts/fl-clear-ui-pdca/findings/F.md` — new; the detail sections only; Fable owns the index table's status, class, fix commit and re-test columns

Not allowed: any product source file, `helpers.ts` (report a helper gap as a finding), the fixture workspace builder, the other spec files, this file, `STATUS.md`. No `git commit`.

## T1 Specs

1. Read `lenses-enterprise/e2e/clear-ui/helpers.ts`, `lenses-enterprise/e2e/clear-ui/requirements-flow.spec.ts` (how a browser spec uses `gotoStudio` and `apiGet`) and `lenses-enterprise/playwright.clear-ui.config.ts`.
2. Write `requirement.browser.spec.ts`. Import `test`, `expect`, `gotoStudio`, `apiGet`, `resetRequirementsState`, `ledgerEvents`, `setAccessPolicy`, `FIXTURE_POLICY`, `FIXTURE_SESSIONS`, and `ORIGIN` from `./helpers`.
3. One test per scenario, title prefixed with the scenario id (`'F-S01 a deep link opens that section'`).
4. `test.beforeEach(() => resetRequirementsState())` and `test.afterAll(() => resetRequirementsState())`.
5. You may add exploratory tests titled `'F-X01 …'`. You may not drop or merge scenarios.
6. Do not run Playwright in T1. There is no `e2e/clear-ui/tsconfig.json`, so do not run `tsc`.

## T2 Run

One command per turn, in this order. Do not build, and do not start or restart the fixture.

1. `systemctl --user is-active fl-clear-ui-fixture.service` — if it is not `active`, stop and report; Fable starts it.
2. From `lenses-enterprise/`: `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/requirement.browser.spec.ts --project=desktop-light`
3. Write `docs/prompts/fl-clear-ui-pdca/findings/F.md` in the format of `_test-stage-template.md`. A passing scenario gets no finding. Record the pass and fail counts read from that run. If everything passed, the index table has a header and no rows.

A failing test is a finding, not something to make pass: do not weaken an assertion or change a scenario to fit what the page does. If the page shows the old Spec / Breakdown / Agent panels instead of `Requirement sections`, record an environment finding and stop. Do not rebuild.

## T3 Remediate

Fable only. Classify each finding (product defect, spec defect, fixture or environment defect, accepted deviation with a reason). One fix, one commit. Add a unit test where the defect reproduces below the browser. Missing scope becomes a new leaf.

## T4 Re-test

Re-run the spec files Fable lists in the Round log, one file per command. For each finding append the re-test result and evidence path to its detail section. Do not edit the index table's status.

## Run limits

- One Playwright command per turn, one spec file per command, one worker, headless only. This stage uses `--project=desktop-light` only.
- No headed mode, UI mode, debug mode or report server.
- Never the operator's Edge profile, never ports 9222 or 9223.
- Never build. Never start, stop or restart the fixture service.
- The spec file should finish in about 90 seconds; the per-test timeout is 30 seconds.
- Stop signals: an AppArmor denial, `Command failed to spawn: Aborted`, or any sign of the desktop session degrading. Do not retry. Report the exact command so the operator can run it.
- Never lock the screen, log out, or kill session processes.

## Report

```
STEP: F-T1 | F-T2 | F-T4
SPEC FILES:
- path (N tests)
SCENARIO COVERAGE:
- F-S01 -> test title
RUN (T2/T4 only):
- command -> passed N, failed M, duration
FINDINGS FILE: path (N findings: b blocker, m major, n minor)
STOP SIGNALS: none | what happened and the exact command
OPEN QUESTIONS:
- none | question
```

## Round log

Appended by Fable: round number, findings triaged, fix commits, the spec files to re-run.

- Round 1: F-F-001 and F-F-002 are one product defect. A hidden splash kept an `h1`, so the requirement page had two headings. Fix `e814511` leaves the splash word as a paragraph while the splash is hidden, and the visible splash still has one heading. Re-test `lenses-enterprise/e2e/clear-ui/requirement.browser.spec.ts` on `desktop-light`. The fixture was restarted after Studio 1.0.117 was built.
