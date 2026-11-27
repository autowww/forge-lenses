# D-T — Feature test stage for P4 — Ledger and guards

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P4 — Ledger and guards (backend)
- Tester: Grok (one Task per step: T1, T2, T4)
- Remediator: Fable (main chat, T3)
- Kind: API specs through Playwright's request context, no browser

You are testing a delivered feature. You do not change product code. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

The feature under test, on the fixture Studio at `http://127.0.0.1:17561`:

- `POST /api/requirements/{key}/evidence/approve` with the header `Idempotency-Key` and the JSON body `{requirement_revision, plan_revision, run_id, commit}`. It records that a person approved the evidence of one run at one commit, for one revision of the requirement and of its plan. It answers `200` with the requirement's fresh record.
- The record (`GET /api/requirements/{key}`) now carries `approvals` (`{kind, seq, ts, actor, requirement_revision, plan_revision, run_id, commit, valid, invalid_reason}`, oldest first) and `events`. Whether an approval is still valid is computed on every read.
- The list (`GET /api/requirements`) and the record answer for the caller: a repository the caller cannot read is absent, and each `repos` row has `can_mutate`.
- Every decision is one line in an append-only file, `<workspace>/.lenses-local/requirements/<repo>/<EPIC>.events.jsonl`. Earlier lines never change.

The answers of the POST, in the order they are checked:

| Status | `error` | When |
|---|---|---|
| `404` | `not_found` | the path is not `/api/requirements/<key>/evidence/approve` |
| `400` | `invalid_key` | `<key>` is not `<repo>:<EPIC_ID>` |
| `404` | `requirement_not_found` | the repository does not exist, or the caller cannot read it (the same body for both) |
| `403` | `read_only` | the caller can read the repository and cannot change it |
| `400` | `idempotency_key_required` | no `Idempotency-Key` header |
| `400` | `invalid_idempotency_key` | the header is not 8 to 128 characters of `A-Z a-z 0-9 . _ : -` |
| `422` | `idempotency_key_reused` | the key was used for another request (another body, path or person) |
| stored | stored | the key was used for this same request: the stored status and body, with the response header `idempotent-replay: true` |
| `404` | `requirement_not_found` | the repository has no such requirement |
| `400` | `missing_revision` | `requirement_revision` or `plan_revision` is missing or empty |
| `400` | `missing_evidence` | `run_id` or `commit` is missing or empty |
| `409` | `stale_revision` | a revision is not the current one; the body has `current: {requirement_revision, plan_revision}` |
| `409` | `action_not_available` | the requirement's next action is not an enabled `evidence.approve`; the body has `next_action` |
| `409` | `run_not_passed` / `run_has_no_commit` | the current run did not pass, or reports no commit |
| `409` | `stale_evidence` | `run_id` or `commit` is not the current run's; the body has `current: {run_id, commit}` |
| `200` | — | approved; the body is the fresh record |

Fixture facts (the oracle of stage A still holds on a reset workspace):

- `alpha:M1E7` is `review` / `in_review` with next action `evidence.approve`; its record has `run.verdict` `pass`, a `run.run_id` and a 40-character `run.commit`. After a valid approval it is `release` / `release_ready` with next action `release`.
- `alpha:M1E3` is `plan` / `awaiting_approval`; `alpha:M1E4` is `build` / `ready` (column `charged`); `alpha:M1E5` is `build` / `running`.
- Files, relative to the workspace: `alpha/openspec/changes/epic-m1e7/proposal.md`, `alpha/openspec/changes/epic-m1e7/tasks.md` (two lines `- [ ] 1.1 …`, `- [ ] 1.2 …`), `alpha/openspec/changes/epic-m1e4/tasks.md`, and the run result `.lenses-local/epic-runs/epic-m1e7/workcell-result.json` (JSON with `forge_run_id`, `ok`, `commit`).
- This loopback client without a session, on a workspace with no access policy, acts as `local-dev@lenses.loopback`.
- `helpers.ts` has what this stage needs: `apiPost` (`key`, `as`, `raw`, `headers`), `apiGet` with `{ as }`, `FIXTURE_POLICY` (`vera` is a viewer of both repositories; `mel` is a member of `alpha` and cannot read `beta`), `setAccessPolicy`, `editFixtureFile`, `ledgerFile`, `ledgerEvents`, `requirementsStateExists`, `idempotencyStoreText`, `resetRequirementsState`.

**This spec changes the fixture workspace, and every other spec reads it.** It must call `resetRequirementsState()` in `test.beforeEach` and in `test.afterAll`, change files only through `editFixtureFile`, and never leave an access policy behind. Use a new idempotency key in every test (for example `` `d-s04-${Date.now()}` ``) unless the scenario is about reusing one.

## Scenarios

`body(key)` below means the four values read from that requirement's record: its two revisions, `run.run_id` and `run.commit`. `APPROVE(key)` is `/api/requirements/<keySegment(key)>/evidence/approve`.

- **D-S01** — Approving evidence: `POST APPROVE(alpha:M1E7)` with a new key and `body(alpha:M1E7)` is `200`; the body has `ok` true, `phase` `release`, `state` `release_ready`, `next_action.id` `release`, and one approval with `kind` `evidence`, `valid` true, `invalid_reason` empty, `actor` `local-dev@lenses.loopback`, and the four values that were sent. There is no `idempotent-replay` response header.
- **D-S02** — The list and the record agree after an approval: the list item of `alpha:M1E7` has the record's `phase`, `state` and `next_action`; the other ten requirements still match the oracle table of stage A (copy it into the spec).
- **D-S03** — (negative) An old revision is refused: the same request with `plan_revision` set to sixteen zeros is `409` `stale_revision`, `current` equals the record's two revisions, no ledger file exists, and the record is still `in_review` with no approvals. The same for an old `requirement_revision`.
- **D-S04** — A repeated request is answered once: the same key and body twice give the same status and body; the second has the response header `idempotent-replay` equal to `true`; the ledger has exactly one event.
- **D-S05** — (negative) A key cannot be reused for another request: after D-S04's first request, the same key with another `commit` is `422` `idempotency_key_reused`; the same key on `APPROVE(alpha:M1E3)` is `422`; the ledger still has one event.
- **D-S06** — (negative) The key is required and checked: no header is `400` `idempotency_key_required`; `short` and `has a space` are `400` `invalid_idempotency_key`; after the three requests `requirementsStateExists()` is false.
- **D-S07** — (negative) A viewer reads and cannot approve: with `setAccessPolicy(FIXTURE_POLICY)`, the list as `vera` shows both repositories with `can_mutate` false and top-level `can_mutate` false; the record of `alpha:M1E7` as `vera` has `can_mutate` false and a disabled next action with a non-empty `blocked_reason`; the POST as `vera` with a valid body and key is `403` `read_only`; `requirementsStateExists()` is false.
- **D-S08** — (negative) A repository the caller cannot read looks like one that does not exist: with the policy, the list as `mel` has only `alpha`; `GET` of `beta:M1E1` and of `gamma:M1E1` as `mel` are both `404`, and the two bodies are equal once `beta` is replaced by `gamma`; the same holds for `POST APPROVE(beta:M1E1)` and `POST APPROVE(gamma:M1E1)` with a key; `?repo=beta` as `mel` returns no repositories.
- **D-S09** — (negative) No session on a workspace that enforces access: with the policy and no session, the list is `200` with empty `repos` and `requirements`, and the POST on `alpha:M1E7` is `404` `requirement_not_found`. With the cookie `lenses_session=not-a-session` (send it through `headers`), the same.
- **D-S10** — A member approves under their own name: with the policy, the POST as `mel` is `200`, the approval's `actor` is `mel`, and the ledger's event has `actor` `mel`.
- **D-S11** — History is kept, never rewritten: approve (key one) and read the ledger file's bytes; append a line to the proposal with `editFixtureFile`; the record is `in_review` again and its one approval has `valid` false and `invalid_reason` `The requirement changed after this approval.`; approve again with the fresh `body` (key two): `200`; the ledger file starts with exactly the earlier bytes and has two events with `seq` 1 and 2; the record's approvals are invalid then valid.
- **D-S12** — A changed plan invalidates the approval, a ticked task does not: after an approval, replacing `- [ ] 1.1` by `- [x] 1.1` in `tasks.md` leaves `release_ready` and the approval valid; then appending a line of text to `tasks.md` gives `in_review` and `invalid_reason` `The plan changed after this approval.`
- **D-S13** — A new run invalidates the approval: after an approval, rewriting the run result with another `forge_run_id` gives `in_review` and `invalid_reason` `A different run or commit is current.`; (separately, after a reset and a new approval) rewriting it with `ok` false gives `invalid_reason` `The run no longer passes.`
- **D-S14** — (negative) The action must be the requirement's next action: `POST APPROVE(alpha:M1E3)` with its own revisions and any non-empty `run_id` and `commit` is `409` `action_not_available` with `next_action.id` `plan.approve`; on `alpha:M1E5` it is `409` `action_not_available`; after an approval of `alpha:M1E7`, a second approval with a new key is `409` `action_not_available` with `next_action.id` `release`, and the ledger has one event.
- **D-S15** — (negative) Evidence is bound to the run and its commit: with another `commit` the answer is `409` `stale_evidence` and `current.commit` is the run's; with another `run_id` the same with `current.run_id`; without `run_id` it is `400` `missing_evidence`; the body `{}` is `400` `missing_revision`; a body that is not JSON (`raw: 'not json'`) is `400` `missing_revision`. No ledger file exists afterwards.
- **D-S16** — (negative) Routes and keys: `POST /api/requirements` with `{}` is `400` `missing_repository`, and `POST …/plan/approve` with `{}` is `400` `missing_revision` (both routes exist; amended at E-T, F-E-006). `POST` to `/api/requirements/alpha%3AM1E7` and `/api/requirements/alpha%3AM1E7/evidence/approve/x` is `404` `not_found` with a JSON body; `/api/requirements/M1E7/evidence/approve` is `400` `invalid_key`; `/api/requirements/..%2Falpha%3AM1E7/evidence/approve` is `400`, and no body contains `fixtureInfo().workspace` or `/home`.
- **D-S17** — The key stays between the client and the server: after an approval with key `K`, `K` is not in the POST's response text, not in the record, not in the list, and not in `idempotencyStoreText()`; the record's one `events` entry has `type` `evidence.approved` and no `idempotency_key` field.
- **D-S18** — A plan that changes after its approval goes back to approval: write one ledger line for `alpha:M1E4` with `node:fs` (this stands in for the plan approval route of the next phase): `{"seq":1,"ts":"2026-11-27T00:00:00Z","type":"plan.approved","actor":"ada","key":"alpha:M1E4","requirement_revision":<current>,"plan_revision":<current>,"run_id":"","commit":"","correlation_id":"","idempotency_key":"","payload":{}}` followed by a newline, in `ledgerFile('alpha:M1E4')` (create its directory). The item is still `build` / `ready` and the record lists one valid `plan` approval. Append a line of text to `alpha/openspec/changes/epic-m1e4/tasks.md`: the item is `plan` / `awaiting_approval` with next action `plan.approve`, and the approval has `valid` false.
- **D-S19** — Reading writes nothing: on a reset workspace, after the list and all eleven records, `requirementsStateExists()` is false and `git -C <workspace>/alpha status --porcelain` is empty.
- **D-S20** — (negative) A request another site could make cannot approve: a POST with `Content-Type: text/plain`, the valid body as text, an `Origin: http://other.invalid` header and no `Idempotency-Key` is `400`, and `requirementsStateExists()` is false.
- **D-S21** — Two requests at once with one key run once: send the same key and body twice with `Promise.all`; both are `200` with equal bodies, exactly one has `idempotent-replay`, and the ledger has one event.
- **D-S22** — Requests at once with different keys approve once: send five approvals of `alpha:M1E7` with five keys and the same body with `Promise.all`; exactly one is `200`, the other four are `409` `action_not_available`, and the ledger has one event.
- **D-S23** — The reset works: after `resetRequirementsState()`, the list equals the oracle table for all eleven requirements, `requirementsStateExists()` is false, and `git status --porcelain` in `alpha` is empty. (Run this last; it is what the other spec files depend on.)

## Allowlist

- `lenses-enterprise/e2e/clear-ui/ledger-guards.api.spec.ts` — new
- `docs/prompts/fl-clear-ui-pdca/findings/D.md` — new; the detail sections only; Fable owns the index table's status, class, fix commit and re-test columns

Not allowed: any product source file, `helpers.ts` (report a helper gap as a finding), the fixture workspace builder, the other spec files, this file, `STATUS.md`. No `git commit`.

## T1 Specs

1. Read `lenses-enterprise/e2e/clear-ui/helpers.ts`, `lenses-enterprise/e2e/clear-ui/read-model.api.spec.ts` (the style, and the oracle table to copy) and `lenses-enterprise/playwright.clear-ui.config.ts`.
2. Write `ledger-guards.api.spec.ts`. Import `test`, `expect` and the helpers from `./helpers`. Use only the `request` fixture; never `page`, so no browser starts.
3. One test per scenario, title prefixed with the scenario id (`'D-S01 approving evidence answers the fresh record'`). `test.describe.configure({ mode: 'serial' })` is not needed: the config runs one worker and every test resets the workspace first.
4. `test.beforeEach(() => resetRequirementsState())` and `test.afterAll(() => resetRequirementsState())`.
5. You may add exploratory tests titled `'D-X01 …'`. You may not drop or merge scenarios.
6. Do not run Playwright in T1.

## T2 Run

One command per turn, in this order:

1. `systemctl --user is-active fl-clear-ui-fixture.service` — if it is not `active`, stop and report; Fable starts it.
2. From `lenses-enterprise/`: `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/ledger-guards.api.spec.ts --project=api`
3. From `lenses-enterprise/`: `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/read-model.api.spec.ts --project=api` — the earlier stage's spec must still pass after this one ran (the reset, and nothing shadowed).
4. Write `docs/prompts/fl-clear-ui-pdca/findings/D.md` in the format of `_test-stage-template.md`. A passing scenario gets no finding. Record the pass and fail counts read from those runs. If everything passed, the index table has a header and no rows.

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
STEP: D-T1 | D-T2 | D-T4
SPEC FILES:
- path (N tests)
SCENARIO COVERAGE:
- D-S01 -> test title
RUN (T2/T4 only):
- command -> passed N, failed M, duration
FINDINGS FILE: path (N findings: b blocker, m major, n minor)
STOP SIGNALS: none | what happened and the exact command
OPEN QUESTIONS:
- none | question
```

## Round log

Appended by Fable: round number, findings triaged, fix commits, the spec files to re-run.

- Round 1 (2026-11-27): T2 passed 22 of 23, and the read-model spec 21 of 21 after it. F-D-001 (D-S22, five approvals at once were recorded three times): product defect, fixed in `70dac46` with a unit test. Fable added two findings of its own: F-D-002 (an answer could be sent twice when sending failed), fixed in `597ad78`; F-D-003 (a remote client without a name could approve as `anonymous`), fixed in `b4d09b1`. Neither can be reproduced from the fixture, so their evidence is unit tests. The fixture service was restarted after the fixes. Re-run for T4, in this order: `e2e/clear-ui/ledger-guards.api.spec.ts`, then `e2e/clear-ui/read-model.api.spec.ts`, both with `--project=api`. No spec change.
