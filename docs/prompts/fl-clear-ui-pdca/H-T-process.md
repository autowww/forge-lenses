# H-T — Feature test stage for P7 — Release and process

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P7 — Release and process (backend)
- Tester: Grok (one Task per step: T1, T2, T4)
- Remediator: Fable (main chat, T3)
- Kind: API specs through Playwright's request context, no browser

You are testing a delivered feature. You do not change product code. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

The feature under test, on the fixture Studio at `http://127.0.0.1:17561`. Every POST goes through `apiPost` with a new `Idempotency-Key` unless the scenario is about the key. Paths use `keySegment`. `GET /api/agents/process` goes through `apiGet`.

- `POST /api/requirements/{key}/evidence/approve` with the record's revisions, `run_id` and `commit` records evidence.
- `POST /api/requirements/{key}/release` with the record's revisions and that same `commit` records `release.requested`. The record's `release.state` is `requested`. It is not `complete`, `failed` or `rolled_back`.
- `GET /api/agents/process` returns `lanes`, `nodes`, `edges` and `unlinked_runs`. A requirement appears only in the queue of its current node. A requirement with no ledger events is in no queue.

Fixture facts, on a reset workspace:

- `alpha:M1E1` is a draft with no ledger events. Its title is `Capture the onboarding outcome`.
- `alpha:M1E6` is `build` / `blocked`, next action `fix`.
- `alpha:M1E7` is `review` / `in_review` and has a passing run `run-epic-m1e7-1`.
- `orphan-run-1` is a passing run, repo `alpha`, no Epic, run id `run-orphan-run-1-1`.
- Alpha's highest milestone is M1 and M1E1 through M1E8 exist, so the first created id is `M1E9`.
- This loopback client without a session acts as `local-dev@lenses.loopback`.

**This spec changes the fixture workspace.** Call `resetRequirementsState()` in `test.beforeEach` and in `test.afterAll`.

Failed and rolled-back release states are covered by `tests/test_requirements_release_state.py`. This stage does not write an orchestrator file. A submitted release in this API is `requested`.

## Scenarios

`revisions(key)` means `requirement_revision` and `plan_revision` read from that requirement's record. `queue(body, nodeId)` means that node's `queue` in the process body.

- **H-S01** — A release request is not complete: approve evidence on `alpha:M1E7` with its revisions, `run.run_id` and `run.commit`. Then `POST …/release` with the fresh revisions and that commit is `200`. `release.state` is `requested`, `release.run_id` is `run-epic-m1e7-1`, and `release.commit` is that commit. One ledger event `release.requested` has that run id and commit. `GET /api/agents/process` is `200`. `queue` of `deploy` contains key `alpha:M1E7` with `retries` `0` and `failed` false. No other queue contains that key.
- **H-S02** — (negative) Evidence for another commit is refused: after the same approval, `POST …/release` with commit `ffffffffffffffff` is `409` `evidence_commit_mismatch`. No `release.requested` event exists. The process `deploy` queue does not contain `alpha:M1E7`.
- **H-S03** — A fresh process lists only the orphan run: `GET /api/agents/process` is `200`. Every queue is empty. `unlinked_runs` has one row, `run_slug` `orphan-run-1`, `run_id` `run-orphan-run-1-1`, `verdict` `pass`, `repo` `alpha`. The body text contains neither `request_path` nor `/home`. `epic-m1e7` is not an unlinked run slug. The retry edge from `verify` to `assign` has type `retry` and label `Fix & retest`.
- **H-S04** — A created requirement is queued on define: `POST /api/requirements` with `{repo: "alpha", title: "Publish the audit", outcome: "An auditor can export the trail.", criteria: ["The export names the actor."]}` is `200` and `key` `alpha:M1E9`. `GET /api/agents/process` puts only that key in the `define` queue, with title `Publish the audit`, repo `alpha`, epic id `M1E9`, retries `0` and failed false.
- **H-S05** — A fix is a failed verify and a retried assign: `POST …/fix` on `alpha:M1E6` with its revisions is `200`. `GET /api/agents/process` puts `alpha:M1E6` only in the `execute` queue, with `retries` `1` and `failed` true.

## Allowlist

- `lenses-enterprise/e2e/clear-ui/process.api.spec.ts` — new
- `docs/prompts/fl-clear-ui-pdca/findings/H.md` — new; the detail sections only; Fable owns the index table's status, class, fix commit and re-test columns

Not allowed: any product source file, `helpers.ts` (report a helper gap as a finding), the fixture workspace builder, the other spec files, this file, `STATUS.md`. No `git commit`.

## T1 Specs

1. Read `lenses-enterprise/e2e/clear-ui/helpers.ts`, `lenses-enterprise/e2e/clear-ui/actions.api.spec.ts` and `lenses-enterprise/playwright.clear-ui.config.ts`.
2. Write `process.api.spec.ts`. Import `test`, `expect` and the helpers from `./helpers`. Use only the `request` fixture; never `page`, so no browser starts.
3. One test per scenario, title prefixed with the scenario id (`'H-S01 a release request is not complete'`).
4. `test.beforeEach(() => resetRequirementsState())` and `test.afterAll(() => resetRequirementsState())`.
5. You may add exploratory tests titled `'H-X01 …'`. You may not drop or merge scenarios.
6. Do not run Playwright in T1. There is no `e2e/clear-ui/tsconfig.json`, so do not run `tsc`.

## T2 Run

One command per turn, in this order. Do not build, and do not start or restart the fixture.

1. `systemctl --user is-active fl-clear-ui-fixture.service` — if it is not `active`, stop and report; Fable starts it.
2. From `lenses-enterprise/`: `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/process.api.spec.ts --project=api`
3. From `lenses-enterprise/`: `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/actions.api.spec.ts --project=api`
4. Write `docs/prompts/fl-clear-ui-pdca/findings/H.md` in the format of `_test-stage-template.md`. A passing scenario gets no finding. Record the pass and fail counts read from those runs. If everything passed, the index table has a header and no rows.

A failing test is a finding, not something to make pass: do not weaken an assertion or change a scenario to fit what the server does. If you believe the scenario is wrong, say so in the finding.

## T3 Remediate

Fable only. Classify each finding (product defect, spec defect, fixture or environment defect, accepted deviation with a reason). One fix, one commit. Add a unit test where the defect reproduces below the browser. Missing scope becomes a new leaf.

## T4 Re-test

Re-run the spec files Fable lists in the Round log, one file per command. For each finding append the re-test result and evidence path to its detail section. Do not edit the index table's status.

## Run limits

- One Playwright command per turn, one spec file per command, one worker, headless only. This stage uses the `api` project only: no browser.
- No headed mode, UI mode, debug mode or report server.
- Never the operator's Edge profile, never ports 9222 or 9223.
- Never build. Never start, stop or restart the fixture service.
- Each spec file finishes in about 90 seconds; the per-test timeout is 30 seconds.
- Stop signals: an AppArmor denial, `Command failed to spawn: Aborted`, or any sign of the desktop session degrading. Do not retry. Report the exact command so the operator can run it.
- Never lock the screen, log out, or kill session processes.

## Report

```
STEP: H-T1 | H-T2 | H-T4
SPEC FILES:
- path (N tests)
SCENARIO COVERAGE:
- H-S01 -> test title
RUN (T2/T4 only):
- command -> passed N, failed M, duration
FINDINGS FILE: path (N findings: b blocker, m major, n minor)
STOP SIGNALS: none | what happened and the exact command
OPEN QUESTIONS:
- none | question
```

## Round log

Appended by Fable: round number, findings triaged, fix commits, the spec files to re-run.

- Round 1: no findings. Nothing to fix. Re-run `lenses-enterprise/e2e/clear-ui/process.api.spec.ts` and `lenses-enterprise/e2e/clear-ui/actions.api.spec.ts`.
