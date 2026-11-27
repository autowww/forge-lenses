# J-T — Feature test stage for P8 — Agents and release

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P8 — Agents and Release (frontend)
- Tester: Grok (one Task per step: T1, T2, T4)
- Remediator: Fable (main chat, T3)
- Kind: browser specs, desktop-light only

You are testing a delivered feature. You do not change product code. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

The feature under test is the clear UI on the fixture Studio at `http://127.0.0.1:17561`. `gotoStudio(page, route)` opens it with the clear UI flag on. The agents route is `/agents`. The release section is `/requirements/alpha:M1E7/release`.

The bundle the fixture serves is already built. Do not build it. Do not start, stop, or restart the fixture.

**This spec changes the fixture workspace.** Call `resetRequirementsState()` in `test.beforeEach` and in `test.afterAll`.

Fixture facts, on a reset workspace:

- No requirement has a ledger event, so every process queue is empty until this spec creates one.
- `orphan-run-1` is the only unlinked run. Repo `alpha`, run id `run-orphan-run-1-1`, verdict `pass`.
- `alpha:M1E3` is titled `Export requirement evidence` and can accept that run.
- `alpha:M1E1` has no change, so linking the orphan to it is refused.
- Alpha's next created id is `M1E9`.
- `alpha:M1E7` has a passing run `run-epic-m1e7-1`.

## Scenarios

- **J-S01** — The agents page is the process and the runs: `gotoStudio(page, '/agents')`. Exactly one `h1`, and it is `Agents`. The lead `Where the work moves, and which runs are not linked.` is visible. A button `Focus` is visible. Headings `Process` and `Runs` are visible. Lane headings `People`, `Agents`, and `Workcells` are visible. Node buttons `Define outcome`, `Draft plan`, `Approve plan`, `Prepare work`, `Implement & run`, `Test & check docs`, `Accept evidence`, `Approve release`, and `Deploy & verify` are visible. The text `orphan-run-1` is visible. The page text contains neither `request_path` nor `/home`.
- **J-S02** — A step opens its queue, and Focus toggles: on `/agents`, click `Define outcome`. The queue region contains `No requirements are at this step.` and `Hands off to Draft plan.` Click `Focus`. The button name is then `Exit focus`.
- **J-S03** — Trace follows a created requirement: `POST /api/requirements` with `{repo: "alpha", title: "Publish the audit", outcome: "An auditor can export the trail.", criteria: ["The export names the actor."]}` through `apiPost` and a new idempotency key. Status `200`, key `alpha:M1E9`. `gotoStudio(page, '/agents')`. In the combobox `Trace`, choose `Publish the audit`. The queue region contains `Define outcome` and `Publish the audit alpha:M1E9`. The `Define outcome` button is pressed.
- **J-S04** — Linking removes the orphan from the list: on `/agents`, click `Link orphan-run-1`. The dialog shows `Link orphan-run-1 to a requirement.` In the combobox `Requirement`, choose `Export requirement evidence`. Click `Link run`. The Runs section no longer shows `orphan-run-1`. Do not wait out the 60 second poll and do not reload to hide it.
- **J-S05** — A release request is visible on the requirement: open `/requirements/alpha:M1E7/evidence`. Approve the passing run through the existing evidence dialog (`Approve evidence`, then `Record evidence`). Open `/requirements/alpha:M1E7/release`. The section shows `A release has not been requested.` Click `Prepare release`. The dialog shows `This requests a release of` and the run's commit. Click `Request release`. The section then shows `A release has been requested.` and `Run run-epic-m1e7-1`.

## Allowlist

- `lenses-enterprise/e2e/clear-ui/agents.browser.spec.ts` — new
- `docs/prompts/fl-clear-ui-pdca/findings/J.md` — new; the detail sections only; Fable owns the index table's status, class, fix commit and re-test columns

Not allowed: any product source file, `helpers.ts` (report a helper gap as a finding), the fixture workspace builder, the other spec files, this file, `STATUS.md`. No `git commit`.

## T1 Specs

1. Read `lenses-enterprise/e2e/clear-ui/helpers.ts`, `lenses-enterprise/e2e/clear-ui/requirement.browser.spec.ts`, and `lenses-enterprise/playwright.clear-ui.config.ts`.
2. Write `agents.browser.spec.ts`. Import `test`, `expect`, and the helpers from `./helpers`.
3. One test per scenario, title prefixed with the scenario id (`'J-S01 the agents page is the process and the runs'`).
4. `test.beforeEach(() => resetRequirementsState())` and `test.afterAll(() => resetRequirementsState())`.
5. You may add exploratory tests titled `'J-X01 …'`. You may not drop or merge scenarios.
6. Do not run Playwright in T1. There is no `e2e/clear-ui/tsconfig.json`, so do not run `tsc`.

## T2 Run

One command per turn, in this order. Do not build, and do not start or restart the fixture.

1. `systemctl --user is-active fl-clear-ui-fixture.service` — if it is not `active`, stop and report; Fable starts it.
2. From `lenses-enterprise/`: `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/agents.browser.spec.ts --project=desktop-light`
3. Write `docs/prompts/fl-clear-ui-pdca/findings/J.md` in the format of `_test-stage-template.md`. A passing scenario gets no finding. Record the pass and fail counts read from that run. If everything passed, the index table has a header and no rows.

A failing test is a finding, not something to make pass: do not weaken an assertion or change a scenario to fit what the server does. If you believe the scenario is wrong, say so in the finding.

## T3 Remediate

Fable only. Classify each finding (product defect, spec defect, fixture or environment defect, accepted deviation with a reason). One fix, one commit. Add a unit test where the defect reproduces below the browser. Missing scope becomes a new leaf.

## T4 Re-test

Re-run the spec files Fable lists in the Round log, one file per command. For each finding append the re-test result and evidence path to its detail section. Do not edit the index table's status.

## Run limits

- One Playwright command per turn, one spec file per command, one worker, headless only. This stage uses `--project=desktop-light` only.
- No headed mode, UI mode, debug mode or report server.
- Never the operator's Edge profile, never ports 9222 or 9223.
- Never build. Never start, stop or restart the fixture service.
- The spec finishes in about 90 seconds; the per-test timeout is 30 seconds.
- Stop signals: an AppArmor denial, `Command failed to spawn: Aborted`, or any sign of the desktop session degrading. Do not retry. Report the exact command so the operator can run it.
- Never lock the screen, log out, or kill session processes.

## Report

```
STEP: J-T1 | J-T2 | J-T4
SPEC FILES:
- path (N tests)
SCENARIO COVERAGE:
- J-S01 -> test title
RUN (T2/T4 only):
- command -> passed N, failed M, duration
FINDINGS FILE: path (N findings: b blocker, m major, n minor)
STOP SIGNALS: none | what happened and the exact command
OPEN QUESTIONS:
- none | question
```

## Round log

Appended by Fable: round number, findings triaged, fix commits, the spec files to re-run.

- Round 1: F-J-001 is a product defect. The link posted and the dialog closed, and the Runs list stayed stale. `104ab24` refreshes the page only after HTTP 200 with `ok: true`. Studio 1.0.119 is what the fixture serves. Re-run `lenses-enterprise/e2e/clear-ui/agents.browser.spec.ts`.
