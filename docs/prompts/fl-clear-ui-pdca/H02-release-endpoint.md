# H02 — Release endpoint

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P7 — Release and process (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: H01 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/release.py` — `derive_release_state`. Add the request function beside it.
2. `lenses/requirements/mutations.py` — `_ROUTES` and `_perform`. Register one route. Do not take the decision lock anywhere else.
3. `lenses/requirements/record.py` — the record already has `"release": None`. Replace that value only.
4. `lenses/requirements/approvals.py` — `_require_revisions`, `_require_action`, and `ActionRefused`.
5. `lenses/requirements/ledger.py` — `append_event`. The type `release.requested` matches the event-type pattern.
6. `tests/test_requirements_element_event.py` — copy `_post`. Do not import it. Pass `deploy_enabled` through to `handle_requirements_post`.
7. `tests/fixtures/clear_ui_workspace/build_workspace.py` — `alpha:M1E7` is in review with a passing run. `beta:M1E3` is stale and its next action is `docs.refresh`.
8. `tests/clear_ui_ws.py` — `build_workspace`, `use_file_check_validate`. Every test that builds the fixture uses the file-check patch.

### Contract excerpt

`POST /api/requirements/{key}/release` with `{requirement_revision, plan_revision, commit}`.

`request_release` checks, in this order, and writes nothing until the last step:

1. Revisions, through `_require_revisions`. A missing revision is `400 missing_revision`. A revision that is not current is `409 stale_revision`.
2. The next action, through `_require_action` for `release`. When it is not that action, or it is disabled, the answer is `409 action_not_available`. When deploy orchestration is off, the next action is disabled and the detail is `Release orchestration is turned off for this workspace.`
3. When `record["dual_wiki"]` is a dict and `stale` is true: `409 docs_stale` with detail `Documentation is stale, so this requirement cannot be released.`
4. The newest `approvals` row with `kind` `evidence` and `valid` true. When there is none: `409 evidence_required` with detail `Release needs evidence that is still valid for this run.` When `commit` is not that row's `commit`: `409 evidence_commit_mismatch` with detail `Evidence for another commit cannot authorize this release.`

Then append `release.requested`. Set `run_id` and `commit` from that evidence row, both revisions from the record, and payload `{}`. Change no other file. Do not call the deploy orchestrator, do not start a thread, and do not create `.lenses-local/deploy-orchestration.json`. The decision lock stays the one `_perform` already holds, and this function returns before that lock is released.

`release_snapshot(events)` returns `None` when no event has type `release.requested`. Otherwise it returns `{"state", "run_id", "commit"}` from the newest such event. `state` is `derive_release_state(requested=True)`. With no orchestrator status and no orchestrator event, that state is `requested`, never `complete`. The record's `release` field is that snapshot. A requirement with no such event still has `release` null.

The route name in `_ROUTES` is `release`.

## Allowlist

- `lenses/requirements/release.py` — edit
- `lenses/requirements/mutations.py` — edit (one route)
- `lenses/requirements/record.py` — edit (the release field only)
- `tests/test_requirements_release.py` — new

## Denylist

- Any file not in the allowlist, including `actions.py`, `serve.py`, `phase.py`, and `tests/test_requirements_record.py`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or editing an existing test.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** `_ROUTES` contains `release`. After evidence is approved on `alpha:M1E7`, a release post records one `release.requested` and the record's `release.state` is `requested`. A different commit is refused and writes nothing. No deploy-orchestration file is created.

**Named tests** in `tests/test_requirements_release.py`. Each test that builds the fixture calls `use_file_check_validate`.

- `test_a_release_request_is_recorded_and_not_complete` — approve evidence on `alpha:M1E7` with its current revisions, run id, and commit. Then `POST` `release` with those revisions and that commit. The answer is `200`. The record's `release` is `{"state": "requested", "run_id": <that run id>, "commit": <that commit>}`. One ledger event has type `release.requested`, that run id, that commit, and payload `{}`. `.lenses-local/deploy-orchestration.json` does not exist.
- `test_evidence_for_another_commit_is_refused` — after the same approval, `POST` `release` with commit `ffffffffffffffff`. The answer is `409 evidence_commit_mismatch`. No `release.requested` event exists.
- `test_release_is_refused_when_orchestration_is_off` — after the same approval, `POST` `release` with `deploy_enabled=False`. The answer is `409 action_not_available` and the detail is `Release orchestration is turned off for this workspace.` No `release.requested` event exists.
- `test_a_repeated_key_records_one_release` — the same approval, then two `POST`s of `release` with one idempotency key. Both answers are `200`. The ledger has one `release.requested`.
- `test_stale_documentation_blocks_release` — call `request_release` with a record whose next action is `release` and enabled, whose revisions match the body, whose newest valid evidence commit is `abc`, and whose `dual_wiki` is `{"stale": true}`. The body commit is `abc`. `ActionRefused` has status `409` and error `docs_stale`. Do not build the fixture for this test.

**Expected red-first failure:** `test_a_release_request_is_recorded_and_not_complete` fails with `assert 404 == 200`.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Add `request_release` and `release_snapshot`, register `release`, and set the record field.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_release.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh H02
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: H02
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
