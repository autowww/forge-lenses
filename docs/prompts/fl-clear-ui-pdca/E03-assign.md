# E03 — Assign an agent

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P5 — Actions (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: E02 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/actions.py` — `request_plan`, `_require_revisions`. Assign lives here.
2. `lenses/requirements/mutations.py` — `_ROUTES`. Add `assign`.
3. `lenses/epic_apply/runner.py` — `run_epic_apply` (with `invoke_workcell=False` it only writes the request), `epic_run_dir`, `_find_workcells_cmd`. The request it writes has no `forge_run_id`. Calling it again would rewrite that file, so the starter must not call it.
4. `lenses/charge_mutate.py` — `set_epic_charge_status`.
5. `tests/fixtures/clear_ui_workspace/bin/fake_workcell.py` — the CLI the fixture workspace already contains. It writes `workcell-result.json` under `--out-dir`.
6. `tests/clear_ui_ws.py` — `build_workspace`, `use_file_check_validate`.
7. `tests/test_requirements_actions.py` — `_post`. Add the new tests in the new file; copy the helper, do not import from that module.

### Contract excerpt

`POST /api/requirements/{key}/assign`. The body carries the two revisions. A draft's empty plan revision is current, the same rule as `plan/request`.

The next action must be `assign` and enabled. Otherwise `409 action_not_available`, and the charge file, the run directory and the starter are untouched.

The route then:

1. Writes the workcell request with `run_epic_apply(..., invoke_workcell=False)` for the record's change slug. The change directory is `<repo>/openspec/changes/<change_slug>`.
2. Sets `forge_run_id` on that request to `run-<change_slug>-1` and writes the file back. This id is not left to a second call of `run_epic_apply`.
3. Sets the charge row to `in progress` with `set_epic_charge_status`.
4. Appends `run.assigned` with that run id, the record's revisions, and payload `{change_slug}`.
5. Calls `start_workcell(workspace_root, change_slug)`.

`start_workcell` starts a daemon thread whose target invokes the existing request. The default target reads `workcell-request.json`, runs the workcell CLI the way `run_epic_apply` does, and copies `workcell-out/workcell-result.json` to `workcell-result.json` in the run directory. It does not rewrite the request. A missing CLI leaves the request in place and raises nothing. The decision lock is not held while the CLI runs: the thread is started and the route returns.

The fresh record is column `apply`, state `running`, run verdict `pending`, and `run_id` `run-<change_slug>-1`.

## Allowlist

- `lenses/requirements/actions.py` — edit
- `lenses/requirements/mutations.py` — edit (one route)
- `tests/test_requirements_assign.py` — new

## Denylist

- Any file not in the allowlist, including `lenses/epic_apply/runner.py`, `charge_mutate.py`, and `tests/test_requirements_actions.py`.
- Rewriting `workcell-request.json` from the starter.
- Sleeping, or joining the thread inside the route.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or editing an existing test.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** `_ROUTES` contains `assign`. Assigning `alpha:M1E4` records one pending run and asks the starter once. A second assign does not ask again. A dirty repository is refused. Invoking the written request, by a direct call in the test, produces the fake workcell's result.

**Named tests** in `tests/test_requirements_assign.py`. Each builds the fixture with `use_file_check_validate`. Patch `lenses.requirements.actions.start_workcell` so the thread does not run, except in the last test, which calls the invoker itself.

- `test_assigning_starts_a_pending_run` — `alpha:M1E4` with its current revisions answers `200`. The record is column `apply`, state `running`, `run.verdict` `pending`, `run.run_id` `run-epic-m1e4-1`. The charge row for `M1E4` has status `in progress`. One event `run.assigned` carries that run id and payload `{change_slug: epic-m1e4}`. The request file's `forge_run_id` is `run-epic-m1e4-1`. The starter was called once with `epic-m1e4`.
- `test_a_dirty_repository_is_not_assigned` — `beta:M1E1` answers `409 action_not_available`. Its charge status stays `planned`. The starter was not called. `.lenses-local/epic-runs/beta-m1e1/workcell-request.json` does not exist.
- `test_assigning_again_does_not_start_another_run` — a second post with a new idempotency key answers `409`. The starter was called once in total.
- `test_the_written_request_can_be_invoked` — after an assign, call the invoker directly. `workcell-result.json` exists in the run directory, and a fresh record has `run.verdict` `pass`.

**Expected red-first failure:** `test_assigning_starts_a_pending_run` fails with `assert 404 == 200`.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Add `assign_agent` and `start_workcell` to `actions.py`. Register `assign` on `_ROUTES`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_assign.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh E03
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: E03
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
