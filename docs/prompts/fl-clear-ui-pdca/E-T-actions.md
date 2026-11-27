# E-T — Feature test stage for P5 — Actions

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P5 — Actions (backend)
- Tester: Grok (one Task per step: T1, T2, T4)
- Remediator: Fable (main chat, T3)
- Kind: API specs through Playwright's request context, no browser

You are testing a delivered feature. You do not change product code. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

The feature under test, on the fixture Studio at `http://127.0.0.1:17561`. Every POST goes through `apiPost` with a new `Idempotency-Key` unless the scenario is about the key. Paths use `keySegment`.

- `POST /api/requirements` with `{repo, title, outcome, criteria}` creates the next Epic in the repository's highest milestone. Alpha's highest is M1 and M1E1 through M1E8 exist, so the first created id is `M1E9`.
- `POST /api/requirements/{key}/plan/request` writes the change from the requirement. A draft's `plan_revision` is `""` and that empty string is current.
- `POST /api/requirements/{key}/plan/approve` records the approval and, when the column is `ready`, places the Epic on the charge as `planned`.
- `POST /api/requirements/{key}/assign` and `POST /api/requirements/{key}/fix` record the decision and return. A worker may finish the fake workcell before the test reads the record again. Assert the event, the run id and the state, not how fast the verdict arrives.
- `POST /api/requirements/{key}/docs/refresh` records the request and returns while the record is still `docs_stale`. Do not sleep and do not wait for a handbook.
- `POST /api/requirements/{key}/runs/link` with `{run_slug}` attaches an existing run. It is not a next action.
- `POST /api/requirements/{key}/element/event` with `{kind, correlation_id}` records `prepared` or `copied` only.

Fixture facts, on a reset workspace:

- `alpha:M1E1` is `define` / `draft`, next action `plan.request`, and it has no change folder.
- `alpha:M1E3` is `plan` / `awaiting_approval`, next action `plan.approve`, change `epic-m1e3`, no run.
- `alpha:M1E4` is `build` / `ready`, column `charged`, next action `assign`, change `epic-m1e4`, no run. The repository `alpha` is clean.
- `alpha:M1E5` is `build` / `running` and already has a run.
- `alpha:M1E6` is `build` / `blocked`, next action `fix`. Its result is `.lenses-local/epic-runs/epic-m1e6/workcell-result.json`.
- `alpha:M1E7` is `review` / `in_review` and has a passing run `run-epic-m1e7-1`.
- `beta:M1E1` is `build` / `ready` and its next action `assign` is disabled because `beta` is dirty.
- `beta:M1E3` is `review` / `docs_stale`, next action `docs.refresh`. Its handbook shell is `flsw`.
- `orphan-run-1` is a passing run whose request names repo `alpha` and has no `epic_id`. Its result is `.lenses-local/epic-runs/orphan-run-1/workcell-result.json` and its run id is `run-orphan-run-1-1`.
- This loopback client without a session acts as `local-dev@lenses.loopback`.
- `helpers.ts` has `apiPost`, `apiGet`, `keySegment`, `ledgerEvents`, `resetRequirementsState`, `fixtureInfo`. Read a result file with `node:fs` from `fixtureInfo().workspace`. Do not add a helper.

**This spec changes the fixture workspace.** Call `resetRequirementsState()` in `test.beforeEach` and in `test.afterAll`.

## Scenarios

`revisions(key)` means `requirement_revision` and `plan_revision` read from that requirement's record.

- **E-S01** — Creating a requirement: `POST /api/requirements` with `{repo: "alpha", title: "Publish the audit", outcome: "An auditor can export the trail.", criteria: ["The export names the actor."]}` and a new key is `200`. The body has `key` `alpha:M1E9`, `epic_id` `M1E9`, `state` `draft`, `next_action.id` `plan.request`. The list item for `alpha:M1E9` has the same state and next action. One ledger event `requirement.created` has `actor` `local-dev@lenses.loopback`. A second create with a new idempotency key answers `alpha:M1E10`.
- **E-S02** — (negative) A create is checked before it is stored: no `Idempotency-Key` is `400` `idempotency_key_required`; `{repo: "alpha"}` with a key is `400`; `{repo: "no-such-repo", title: "T", outcome: "O", criteria: ["C"]}` is `404` `requirement_not_found`. After the three, no ledger file exists for `alpha:M1E9`.
- **E-S03** — The same create is answered once: send E-S01's body twice with one idempotency key. Both are `200` with `key` `alpha:M1E9`. The second response header `idempotent-replay` is `true`. The ledger has one `requirement.created` event.
- **E-S04** — Requesting a plan, then approving it: `POST …/plan/request` on `alpha:M1E1` with `revisions(alpha:M1E1)` is `200`, `state` `awaiting_approval`, `next_action.id` `plan.approve`, and `change_slug` `epic-m1e1`. One event `plan.requested`. Then `POST …/plan/approve` with the fresh revisions is `200`, `column` `charged`, `state` `ready`, `next_action.id` `assign`. One event `plan.approved`. The list item agrees on column, state and next action.
- **E-S05** — (negative) A plan request is only for a draft, and approval needs a charge file only when the column is ready: `POST …/plan/request` on `alpha:M1E4` with its revisions is `409` `action_not_available`. `alpha:M1E4` is still `ready` and has no `plan.requested` event.
- **E-S06** — Assigning an agent: `POST …/assign` on `alpha:M1E4` with its revisions is `200`. The body has `column` `apply`, `state` `running`, `next_action.id` `run.follow`, and `run.run_id` `run-epic-m1e4-1`. `run.verdict` is `pending` or `pass`. One event `run.assigned` has that run id. A second assign with a new idempotency key is `409` `action_not_available`, and the ledger still has one `run.assigned`.
- **E-S07** — (negative) A dirty repository is not assigned: `POST …/assign` on `beta:M1E1` with its revisions is `409` `action_not_available`. There is no `run.assigned` event for `beta:M1E1`.
- **E-S08** — Requesting a fix keeps the failed result: read the bytes of `alpha`'s `epic-m1e6` result first. `POST …/fix` on `alpha:M1E6` with its revisions is `200`, `state` `running`, and `run.run_id` `run-epic-m1e6-2`. The file `workcell-result.prev.json` in that run directory exists and its bytes equal the bytes read first. One event `fix.requested` has `run_id` `run-epic-m1e6-2` and payload `repair_of` `run-epic-m1e6-1`.
- **E-S09** — Refreshing documentation returns while the pages are still stale: `POST …/docs/refresh` on `beta:M1E3` with its revisions is `200` and `state` `docs_stale`. One event `docs.refresh_requested` has payload `change_slug` `beta-m1e3` and `shells` `["flsw"]`. Do not sleep.
- **E-S10** — Linking an orphan run shows its verdict and keeps the column: read the bytes of `orphan-run-1`'s `workcell-result.json` first. `POST …/runs/link` on `alpha:M1E3` with `{run_slug: "orphan-run-1"}` is `200`. The body has `state` `awaiting_approval`, `column` `ready`, `next_action.id` `plan.approve`, `run.verdict` `pass`, and `run.run_id` `run-orphan-run-1-1`. The result bytes are unchanged. One event `run.linked` has payload `run_slug` `orphan-run-1`. A second link with a new idempotency key is `409` `requirement_has_run`, and there is still one `run.linked` event.
- **E-S11** — (negative) A link is refused when the run does not belong here: `POST …/runs/link` on `beta:M1E1` with `orphan-run-1` is `409` `run_repo_mismatch`. `{run_slug: "no-such-run"}` on `alpha:M1E3` is `404` `run_not_found`. `{run_slug: "orphan/run-1"}` on `alpha:M1E3` is `400` `invalid_run`. `alpha:M1E5` with `orphan-run-1` is `409` `requirement_has_run`. `alpha:M1E1` with `orphan-run-1` is `409` `requirement_has_no_change`. No `run.linked` event exists for any of these keys.
- **E-S12** — Preparing a reply does not move the phase: `POST …/element/event` on `alpha:M1E7` with `{kind: "prepared", correlation_id: "corr-1"}` is `200`, `state` `in_review`, `next_action.id` `evidence.approve`. One event `element.prepared` has `run_id` `run-epic-m1e7-1` and `correlation_id` `corr-1`. `{kind: "copied", correlation_id: "corr-2"}` with a new key adds one `element.copied` event and the state is still `in_review`.
- **E-S13** — (negative) Sending is not recorded here: `{kind: "sent", correlation_id: "corr-1"}` and `{kind: "acknowledged", correlation_id: "corr-1"}` on `alpha:M1E7` are each `400` `invalid_element_event`. `{kind: "prepared", correlation_id: ""}` is `400` `invalid_correlation`. `{kind: "prepared", correlation_id: "corr-1"}` on `alpha:M1E1` is `409` `no_run`. No event of type `element.sent` or `element.prepared` exists for `alpha:M1E1`.

## Allowlist

- `lenses-enterprise/e2e/clear-ui/actions.api.spec.ts` — new
- `docs/prompts/fl-clear-ui-pdca/findings/E.md` — new; the detail sections only; Fable owns the index table's status, class, fix commit and re-test columns

Not allowed: any product source file, `helpers.ts` (report a helper gap as a finding), the fixture workspace builder, the other spec files, this file, `STATUS.md`. No `git commit`.

## T1 Specs

1. Read `lenses-enterprise/e2e/clear-ui/helpers.ts`, `lenses-enterprise/e2e/clear-ui/ledger-guards.api.spec.ts` (the style) and `lenses-enterprise/playwright.clear-ui.config.ts`.
2. Write `actions.api.spec.ts`. Import `test`, `expect` and the helpers from `./helpers`. Use only the `request` fixture; never `page`, so no browser starts.
3. One test per scenario, title prefixed with the scenario id (`'E-S01 creating a requirement answers the new record'`).
4. `test.beforeEach(() => resetRequirementsState())` and `test.afterAll(() => resetRequirementsState())`.
5. You may add exploratory tests titled `'E-X01 …'`. You may not drop or merge scenarios.
6. Do not run Playwright in T1. The only command is `npx tsc --noEmit -p e2e/clear-ui/tsconfig.json` from `lenses-enterprise/`, if that tsconfig exists.

## T2 Run

One command per turn, in this order:

1. `systemctl --user is-active fl-clear-ui-fixture.service` — if it is not `active`, stop and report; Fable starts it. Do not restart it yourself.
2. From `lenses-enterprise/`: `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/actions.api.spec.ts --project=api`
3. From `lenses-enterprise/`: `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/ledger-guards.api.spec.ts --project=api` — the previous stage must still pass.
4. Write `docs/prompts/fl-clear-ui-pdca/findings/E.md` in the format of `_test-stage-template.md`. A passing scenario gets no finding. Record the pass and fail counts read from those runs. If everything passed, the index table has a header and no rows.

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
STEP: E-T1 | E-T2 | E-T4
SPEC FILES:
- path (N tests)
SCENARIO COVERAGE:
- E-S01 -> test title
RUN (T2/T4 only):
- command -> passed N, failed M, duration
FINDINGS FILE: path (N findings: b blocker, m major, n minor)
STOP SIGNALS: none | what happened and the exact command
OPEN QUESTIONS:
- none | question
```

## Round log

Appended by Fable: round number, findings triaged, fix commits, the spec files to re-run.

- Round 1 (2026-11-27): T2 actions spec 9 passed, 4 failed; ledger-guards 19 passed, 4 failed. F-E-001 through F-E-005, F-E-007 and F-E-008 are one fixture defect: reset did not restore repository files or the run directory. Fixed in `3432bd0`. F-E-006 is a spec defect: `POST /api/requirements` with `{}` is `400 missing_repository` now that the route exists. Corrected in `edce306`. Restart the fixture service before T4 so the run-directory snapshot is taken from a clean workspace. Re-run, in order: `e2e/clear-ui/actions.api.spec.ts`, then `e2e/clear-ui/ledger-guards.api.spec.ts`, both with `--project=api`.
- Round 2 (2026-11-27): T4 actions spec 13 passed. Ledger-guards 22 passed and D-S16 failed: `plan/approve` with `{}` is `400 missing_revision`, because that route exists. The assertion was corrected and D-S16 re-ran: 1 passed in 1.2 s. No open finding.
