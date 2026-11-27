# E07 — Link a run

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P5 — Actions (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: E05 (green in `STATUS.md`). E06 is n/a.

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `docs/prompts/fl-clear-ui-pdca/_locked-design.md` — section "Link a run (E07)" only.
2. `lenses/requirements/mutations.py` — `_ROUTES` and `_perform`. Linking is not a next action and does not check revisions.
3. `lenses/requirements/read_model.py` — `run_summary` and `requirement_item`. The list item's keys stay as they are.
4. `lenses/requirements/record.py` — it reads `run_summary` from the change slug again, after `requirement_item`. Both call sites must use the linked slug.
5. `tests/fixtures/clear_ui_workspace/build_workspace.py` — `ORPHAN_RUN` is `orphan-run-1`. Its request names repo `alpha` and has no `epic_id`. Its result is a pass. `alpha:M1E3` has a change and no run. `alpha:M1E1` has no change. `alpha:M1E5` has its own run.
6. `tests/test_requirements_fix.py` — copy `_post`. Do not import it.

### Contract excerpt

`POST /api/requirements/{key}/runs/link` with `{run_slug}`. Any state is allowed.

- `400 invalid_run`, detail `Name the run with letters, digits and hyphens.`, when `run_slug` is not a string matching `^[A-Za-z0-9][A-Za-z0-9-]*$`.
- `404 run_not_found`, detail `That run is not in this workspace.`, when the run directory has neither `workcell-request.json` nor `workcell-result.json`.
- `409 requirement_has_no_change`, detail `This requirement has no change to link a run to.`, when `change_slug` is empty. Check this before the run directory.
- `409 requirement_has_run`, detail `This requirement already has a run.`, when its change slug already has a request or a result, or its ledger already has `run.linked`.
- `409 run_repo_mismatch`, detail `That run belongs to a different repository.`, when `launch_pack.repo` is a non-empty string and it is not this requirement's repo.
- `409 run_already_linked`, detail `That run is already linked to a different requirement.`, when `launch_pack.epic_id` is a non-empty string and it is not this requirement's epic id.

Otherwise write `repo` and `epic_id` into that request's `launch_pack` only where the value is missing or `""`. Do not change any other request field. Do not open `workcell-result.json`. Append `run.linked` with `run_id` equal to the request's `forge_run_id` and payload `{run_slug}`.

`run_slug_for(workspace, key, change_slug)` returns the `run_slug` of the newest `run.linked` event, or `change_slug` when there is none. `requirement_item` and `build_requirement_record` both pass that slug to `run_summary`. The list item's keys do not change. A linked pass does not move the column, phase, state or next action.

## Allowlist

- `lenses/requirements/actions.py` — edit
- `lenses/requirements/mutations.py` — edit (one route)
- `lenses/requirements/read_model.py` — edit
- `lenses/requirements/record.py` — edit
- `tests/test_requirements_link_run.py` — new

## Denylist

- Any file not in the allowlist, including `tests/test_requirements_list.py` and `lenses/epic_apply/runner.py`.
- Adding a key to the list item.
- Reading or writing `workcell-result.json` from the link route.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or editing an existing test.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** `_ROUTES` contains `runs/link`. Linking the orphan run onto `alpha:M1E3` stamps the empty epic id, leaves the result bytes untouched, and the record shows that run while the list row stays awaiting approval.

**Named tests** in `tests/test_requirements_link_run.py`. Each builds the fixture with `use_file_check_validate`.

- `test_linking_an_orphan_run_shows_its_verdict_and_keeps_the_column` — read the bytes of `.lenses-local/epic-runs/orphan-run-1/workcell-result.json` first. `alpha:M1E3` with `{run_slug: orphan-run-1}` answers `200`. The record's `run.verdict` is `pass`, `run.run_id` is `run-orphan-run-1-1`, `column` is `ready`, `state` is `awaiting_approval`, and `next_action.id` is `plan.approve`. The same column, state and next action are on the list item. The result bytes equal the bytes read first. The request's `launch_pack.repo` is `alpha`, `launch_pack.epic_id` is `M1E3`, and `forge_run_id` is still `run-orphan-run-1-1`. One event `run.linked` has `run_id` `run-orphan-run-1-1` and payload `{run_slug: orphan-run-1}`.
- `test_a_second_link_is_refused` — after the first link, the same post answers `409 requirement_has_run`. There is still one `run.linked` event.
- `test_a_run_from_another_repository_is_refused` — `beta:M1E1` with `orphan-run-1` answers `409 run_repo_mismatch`. The request's `launch_pack` has no `epic_id`. No `run.linked` event exists for `beta:M1E1`.
- `test_a_run_already_named_for_another_epic_is_refused` — set the orphan request's `launch_pack.epic_id` to `M1E8`, then post `alpha:M1E3`. The answer is `409 run_already_linked`. `epic_id` is still `M1E8`.
- `test_a_requirement_that_already_has_a_run_is_refused` — `alpha:M1E5` answers `409 requirement_has_run`.
- `test_a_requirement_without_a_change_is_refused` — `alpha:M1E1` answers `409 requirement_has_no_change`.
- `test_a_bad_run_name_is_400` — `run_slug` `orphan/run-1` on `alpha:M1E3` answers `400 invalid_run`.
- `test_an_unknown_run_is_404` — `run_slug` `no-such-run` on `alpha:M1E3` answers `404 run_not_found`.

**Expected red-first failure:** `test_linking_an_orphan_run_shows_its_verdict_and_keeps_the_column` fails with `assert 404 == 200`.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Add `link_run` and register `runs/link`. Add `run_slug_for` and use it in both read sites.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_link_run.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh E07
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: E07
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

- Attempt 1, accepted. The second link uses a new idempotency key. Repeating the first key is a replay and answers 200 before the route runs. The refusal is the second decision, and the test asserts one `run.linked` event.
