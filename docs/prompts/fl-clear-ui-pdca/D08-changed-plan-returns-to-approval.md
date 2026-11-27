# D08 — A changed plan returns a charged requirement to approval

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P4 — Ledger and guards (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: D07 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/phase.py` lines 41 to 85 — `_SIMPLE_COLUMNS` and `map_column`.
2. `lenses/requirements/approvals.py` — `approvals_from` and `evidence_is_approved` (leaf D06). You add one function next to them.
3. `lenses/requirements/read_model.py` — `requirement_item`, which already reads the ledger for the `verify` column.
4. `tests/test_requirements_validity.py` — the fixture `ws` and the helpers; copy the pattern, do not import from that file.
5. `tests/test_requirements_phase.py` — you append two tests and change none.

### Contract excerpt

A requirement in the `charged` column is `build` / `ready`: its plan was approved and an agent can be assigned. If the plan or the requirement changes after that approval, nobody approved what the agent would now build.

Rule: a requirement in the `charged` column whose **newest** plan approval is not valid is `plan` / `awaiting_approval`, with the next action `plan.approve`. Approving again (a new, valid plan approval) makes it `build` / `ready` again. The earlier approval stays in the ledger and in `approvals` with `valid: false`.

- A `charged` requirement with no plan approval in its ledger stays `build` / `ready`. Charges made before the ledger existed are not sent back.
- Only the newest plan approval counts. An older invalid one followed by a valid one is not outdated.
- Evidence approvals do not count for this rule.
- Ticking a task in `tasks.md` does not change the plan revision (leaf D07), so it does not send the requirement back.
- The rule is for the `charged` column only. A run that is under way (`apply`) is not interrupted; a changed plan is caught when its evidence is approved.

Fixture facts: `alpha:M1E4` is in the `charged` column; its change folder is `alpha/openspec/changes/epic-m1e4/` with `proposal.md`, `tasks.md` (two unticked checkboxes, first line of the list `- [ ] 1.1 Add the capability`) and `specs/capability/spec.md`. `alpha:M1E5` is in the `apply` column with change folder `epic-m1e5`. Editing a file makes the repository dirty, which disables `assign` but not `plan.approve`; assert action ids, not `enabled`.

## Allowlist

- `lenses/requirements/phase.py` — edit
- `lenses/requirements/approvals.py` — edit
- `lenses/requirements/read_model.py` — edit
- `tests/test_requirements_phase.py` — edit (append tests only)
- `tests/test_requirements_plan_outdated.py` — new

## Denylist

- Any file not in the allowlist, including `record.py`, `ledger.py`, `revisions.py`, `http.py`, the other test files, `tests/clear_ui_ws.py`, the fixture builder, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or changing or deleting an existing test.
- Moving the Epic on the charge, or writing anything while reading.
- Applying the rule to a column other than `charged`.
- HTTP (leaf D10).
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `map_column` gains the keyword `plan_approval_outdated: bool = False`. `charged` with it true is `plan` / `awaiting_approval`. No other column reads it.
- `approvals.py` exposes `plan_approval_is_outdated(approvals: list[dict[str, Any]]) -> bool`: true when the last row with `kind == "plan"` has `valid is not True`; false when there is no such row.
- `requirement_item` reads the ledger for the `charged` column as it does for `verify` (one shared read of events and approvals for the two columns, no duplicated block) and passes the flag. Other columns still read no ledger.
- `phase.py` grows by less than 15 lines, `approvals.py` by less than 15, `read_model.py` by less than 20.
- Every existing test in the check command passes unchanged.

**Named tests.**

Appended to `tests/test_requirements_phase.py`:

- `test_charged_with_an_outdated_plan_approval_awaits_approval` — `map_column("charged", plan_approval_outdated=True)` is `plan` / `awaiting_approval` with label `Awaiting approval`; with `False` it is `build` / `ready`.
- `test_plan_approval_flag_is_for_the_charged_column_only` — for `intent`, `specify`, `ready`, `apply`, `verify` and `archived`, the result with the flag true equals the result without it.

In `tests/test_requirements_plan_outdated.py`. Rows for the unit tests are plain dicts `{"kind": ..., "valid": ...}`. For the workspace tests, a helper `_charge_approved(ws, key)` builds the record and calls `append_event(ws, key, type="plan.approved", actor="ada", requirement_revision=record["requirement_revision"], plan_revision=record["plan_revision"])` (this is what the approve route will have written before it charged the Epic). `_item(ws, key)` is that key's item from `build_requirements_list(ws)`.

- `test_no_plan_approval_is_not_outdated` — `[]`, and a list with only an invalid evidence row: false.
- `test_a_valid_plan_approval_is_not_outdated`
- `test_an_invalid_plan_approval_is_outdated`
- `test_only_the_newest_plan_approval_counts` — `[invalid, valid]` false; `[valid, invalid]` true.
- `test_evidence_rows_are_ignored` — `[valid plan, invalid evidence]` false; `[invalid plan, valid evidence]` true.
- `test_a_charge_without_a_ledger_stays_ready` — `alpha:M1E4` is `build` / `ready`, next action `assign`, and `ws / ".lenses-local" / "requirements"` does not exist after the read.
- `test_a_charge_with_a_current_approval_is_ready` — after `_charge_approved`: `build` / `ready`, next action `assign`; the record has one approval, `kind == "plan"`, `valid is True`.
- `test_a_changed_plan_returns_the_requirement_to_approval` — after `_charge_approved`, append `\nOne more step.\n` to `tasks.md`: item and record are `plan` / `awaiting_approval`, next action `plan.approve`, the record's current section is `plan`, its approval has `valid is False` and `invalid_reason == "The plan changed after this approval."`, and the ledger file's bytes are unchanged by the edit.
- `test_a_changed_spec_returns_the_requirement_to_approval` — the same with a line appended to `specs/capability/spec.md`.
- `test_a_changed_requirement_returns_it_to_approval` — a line appended to `proposal.md`: `awaiting_approval`, reason `The requirement changed after this approval.`
- `test_ticking_a_task_keeps_the_requirement_ready` — replace `- [ ] 1.1` with `- [x] 1.1` in `tasks.md`: still `build` / `ready`, the approval still valid.
- `test_approving_again_makes_it_ready_and_keeps_the_history` — after the plan change, call `approve_plan(ws, record, requirement_revision=..., plan_revision=..., actor="grace")` with the fresh record: `build` / `ready`, next action `assign`; the record's approvals are `[False, True]` by `valid`, with `seq` 1 and 2 and actors `ada`, `grace`.
- `test_a_stale_page_cannot_approve_the_changed_plan` — after the plan change, `approve_plan` with the plan revision from before the change raises `ActionRefused` with `status == 409` and `error == "stale_revision"`, and the ledger still has one event.
- `test_a_run_under_way_is_not_interrupted` — `_charge_approved(ws, "alpha:M1E5")`, then a line appended to `alpha/openspec/changes/epic-m1e5/tasks.md`: still `build` / `running`.
- `test_the_record_agrees_with_the_list` — after the plan change, for every key of the item the record has an equal value.
- `test_other_requirements_are_untouched` — after the plan change on `alpha:M1E4`, every other key of the list has the phase and state of `EXPECTED` (from `clear_ui_ws`).

**Expected red-first failure:** `ImportError: cannot import name 'plan_approval_is_outdated' from 'lenses.requirements.approvals'` for the new file, and `TypeError: map_column() got an unexpected keyword argument 'plan_approval_outdated'` for the two appended phase tests.

## Do

1. Write the tests. Run the check command. Confirm the expected red failures and keep the output.
2. Add the keyword to `map_column`, then `plan_approval_is_outdated`, then the read in `requirement_item`.
3. Run the check command until green, then the gate command.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_plan_outdated.py tests/test_requirements_phase.py tests/test_requirements_validity.py tests/test_requirements_list.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh D08
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: D08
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
- If an existing list, phase or validity test fails, the rule reached a requirement without a plan approval or a column other than `charged`; narrow it, do not edit that test.
- If a fixture fact in this leaf is wrong (a path or a column), stop and report it as an open question with what you found.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
