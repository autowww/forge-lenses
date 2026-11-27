# H01 — Release state machine

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P7 — Release and process (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: G6 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `docs/design/ux-interface/clear-ui/interaction-contract.json` — `production_release_states` only.
2. `lenses/deploy_orchestrator/state.py` — `create_release` stores `status` `pending`. Do not import this module.
3. `lenses/deploy_orchestrator/promote.py` — a promote stores `promoting` or `promote_failed` and audits `promote`.
4. `lenses/deploy_orchestrator/rollback.py` — a rollback stores `rolled_back` and audits `rollback`.
5. `lenses/deploy_orchestrator/http.py` — a deploy stores `deploying` or `deploy_failed` and audits `deploy`.

### Contract excerpt

`derive_release_state` is a pure function. It reads no file, writes nothing, and does not import `lenses.deploy_orchestrator`. It returns one of `requested`, `awaiting_reply`, `queued`, `running`, `verifying`, `complete`, `failed`, `rolled_back`, or `None`. `RELEASE_STATES` is that sequence of eight strings.

Arguments, all keyword-only:

- `requested: bool`
- `reply_pending: bool`
- `orchestrator_status: str` — the status stored on an orchestrator release, or `""` when there is no release row
- `orchestrator_event: str` — `deploy`, `promote`, `rollback`, or `""`. Any other string, including `release.approved`, is not an orchestrator event.
- `orchestrator_ok: bool | None` — whether that event reported success. `None` when there is no event.

Strip both strings. The first matching rule wins:

1. `orchestrator_event` is `rollback`, or `orchestrator_status` is `rolled_back`: `rolled_back`.
2. `orchestrator_status` is `deploy_failed`, `promote_failed`, or `failed`, or `orchestrator_event` is `deploy` or `promote` and `orchestrator_ok` is `False`: `failed`.
3. `orchestrator_status` is `complete`, `deployed`, or `promoted`, and `orchestrator_event` is `deploy` or `promote`, and `orchestrator_ok` is `True`: `complete`.
4. `orchestrator_status` is `complete`, `deployed`, `promoted`, `verifying`, or `promoting`: `verifying`.
5. `orchestrator_status` is `deploying` or `running`: `running`.
6. `orchestrator_status` is `pending` or `queued`: `queued`.
7. `orchestrator_status` is `awaiting_reply` or `requested`: that same word.
8. `orchestrator_status` is any other non-empty string: `queued`.
9. `reply_pending` is true: `awaiting_reply`.
10. `requested` is true: `requested`.
11. Otherwise `None`.

A status word of `complete` with no successful `deploy` or `promote` event is `verifying`, never `complete`.

## Allowlist

- `lenses/requirements/release.py` — new
- `tests/test_requirements_release_state.py` — new

## Denylist

- Any file not in the allowlist, including `mutations.py`, `actions.py`, `serve.py`, and `phase.py`.
- Registering a route, writing a ledger, or calling the deploy orchestrator. The endpoint is H02.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or editing an existing test.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** `RELEASE_STATES` is the eight production states in the contract order. A `complete` status with no successful orchestrator event is `verifying`. A successful `deploy` event with status `complete` is `complete`. A `rollback` event is `rolled_back`.

**Named tests** in `tests/test_requirements_release_state.py`. Call `derive_release_state` directly. Do not build the fixture workspace.

- `test_the_eight_states_are_named_in_order` — `RELEASE_STATES` equals the eight strings in the contract, in that order.
- `test_a_request_with_no_orchestrator_row_is_requested` — `requested=True` returns `requested`.
- `test_a_pending_reply_is_awaiting_reply` — `requested=True, reply_pending=True` returns `awaiting_reply`.
- `test_an_orchestrator_pending_release_is_queued` — `orchestrator_status="pending"` returns `queued`.
- `test_deploying_is_running_and_promoting_is_verifying` — `deploying` returns `running`; `promoting` returns `verifying`.
- `test_a_successful_deploy_event_is_complete` — status `complete`, event `deploy`, `orchestrator_ok=True` returns `complete`. The same with event `promote` also returns `complete`.
- `test_a_complete_status_without_an_orchestrator_event_is_not_complete` — status `complete` and event `""` returns `verifying`. Status `complete`, event `release.approved`, `orchestrator_ok=True` returns `verifying`.
- `test_a_failed_deploy_is_failed` — status `deploy_failed` returns `failed`. Status `promoting`, event `promote`, `orchestrator_ok=False` returns `failed`.
- `test_a_rollback_event_is_rolled_back` — status `deploying`, event `rollback` returns `rolled_back`.
- `test_an_unknown_orchestrator_status_is_queued` — status `banana` returns `queued`.
- `test_nothing_requested_is_absent` — no arguments returns `None`.

**Expected red-first failure:** `ModuleNotFoundError: No module named 'lenses.requirements.release'`.

## Do

1. Write the test file with every named test. Run the check command. Confirm the expected failure and keep the output.
2. Add `derive_release_state` and `RELEASE_STATES` in `lenses/requirements/release.py`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_release_state.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh H01
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: H01
RESULT: green | red
FILES CHANGED:
- path (new|edit, +N/-M)
RED OUTPUT (before implementation):
<last 15 lines>
GREEN OUTPUT (check command):
<last 15 lines>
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
