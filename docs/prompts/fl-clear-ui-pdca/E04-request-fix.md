# E04 — Request a fix

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P5 — Actions (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: E03 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/actions.py` — `assign_agent`, `start_workcell`, `invoke_written_request`, `_require_revisions`. The fix route reuses the starter.
2. `lenses/requirements/mutations.py` — `_ROUTES`.
3. `lenses/epic_apply/runner.py` — `run_epic_apply` with `invoke_workcell=False`, and the `repair_of` argument. It writes `repair_of` into the request and does not copy an existing `forge_run_id`.
4. `tests/clear_ui_ws.py` — `build_workspace`, `use_file_check_validate`.
5. `tests/test_requirements_assign.py` — `_post` and the way `start_workcell` is patched. Copy the helper; do not import from that module.

### Contract excerpt

`POST /api/requirements/{key}/fix`. The body carries the two revisions. The same revision rules as assign apply.

The next action must be `fix` and enabled. Otherwise `409 action_not_available`, and the result file, the charge row and the starter are untouched.

The route then, for the record's change slug:

1. If `workcell-result.json` is in the run directory, move it to `workcell-result.prev.json`. The moved file's bytes are the result's bytes. Do not open it to change them.
2. Write a new request with `run_epic_apply(..., invoke_workcell=False, repair_of=<the record's current run id>)`. Then set `forge_run_id` on that request to `run-<change_slug>-2` and write the file back. Do not call `run_epic_apply` a second time.
3. Leave the charge row at `in progress`.
4. Append `fix.requested` with `correlation_id` and `run_id` set to the new run id, the record's revisions, and payload `{repair_of, change_slug}`. `repair_of` is the run id from the record before the move.
5. Call `start_workcell(workspace_root, change_slug)`.

The fresh record is state `running`, run verdict `pending`, and `run_id` `run-<change_slug>-2`.

## Allowlist

- `lenses/requirements/actions.py` — edit
- `lenses/requirements/mutations.py` — edit (one route)
- `tests/test_requirements_fix.py` — new

## Denylist

- Any file not in the allowlist, including `lenses/epic_apply/runner.py` and `tests/test_requirements_assign.py`.
- Deleting `workcell-result.json` without keeping a copy, or changing the bytes inside the copy.
- Changing the charge status.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or editing an existing test.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** `_ROUTES` contains `fix`. A blocked requirement with a failed run becomes a pending run, the previous result is preserved byte for byte, and the charge row stays `in progress`. A dirty repository is refused.

**Named tests** in `tests/test_requirements_fix.py`. Each builds the fixture with `use_file_check_validate` and patches `lenses.requirements.actions.start_workcell`.

- `test_requesting_a_fix_keeps_the_failed_result` — read the bytes of `.lenses-local/epic-runs/epic-m1e6/workcell-result.json` first. `alpha:M1E6` with its current revisions answers `200`. The record is state `running`, `run.verdict` `pending`, `run.run_id` `run-epic-m1e6-2`. `workcell-result.prev.json` exists and its bytes equal the bytes read first. `workcell-result.json` does not exist. The new request's `forge_run_id` is `run-epic-m1e6-2` and its `launch_pack.repair_of` is `run-epic-m1e6-1`. One event `fix.requested` has that new run id as `run_id` and as `correlation_id`, and payload `{repair_of: run-epic-m1e6-1, change_slug: epic-m1e6}`. The `M1E6` charge status is still `in progress`. The starter was called once with `epic-m1e6`.
- `test_a_dirty_repository_is_not_fixed` — `beta:M1E2` answers `409 action_not_available`. Its `workcell-result.json` is absent (that run is pending). The starter was not called, and no `workcell-result.prev.json` appears for `beta-m1e2`.

**Expected red-first failure:** `test_requesting_a_fix_keeps_the_failed_result` fails with `assert 404 == 200`.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Add `request_fix` to `actions.py` and register `fix` on `_ROUTES`. Reuse `start_workcell`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_fix.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh E04
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: E04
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
