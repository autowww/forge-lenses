# E02 — Request a plan and approve it

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P5 — Actions (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: E01 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/mutations.py` — `_ROUTES` and `_perform`. Add two entries. Do not change the create branch or the evidence route.
2. `lenses/requirements/approvals.py` — `approve_plan` and `ActionRefused`. Copy the revision sentences from the constants at the top; do not import a private helper.
3. `lenses/requirements/phase.py` — `resolve_next_action` and `_enablement`.
4. `lenses/requirements/read_model.py` — `requirement_item`, where `resolve_next_action` is called.
5. `lenses/requirements/revisions.py` — `wbs_epic_section` and `revisions_for`.
6. `lenses/charge_mutate.py` — `upsert_epic_on_charge`.
7. `tests/clear_ui_ws.py` — `build_workspace`, `use_file_check_validate`. A test that builds the fixture and then reads a record without this patch can spend minutes in `openspec validate`.
8. `tests/test_requirements_mutations.py` — `_post`. Copy it; do not import from that module.

### Contract excerpt

`POST /api/requirements/{key}/plan/request`. The body carries `requirement_revision` and `plan_revision`. The first failure answers.

1. The pipeline's client, repository and idempotency checks.
2. `400 missing_revision` when either revision is missing or not a non-empty string. "This action needs the requirement revision and the plan revision it was decided on."
3. `409 stale_revision` when either differs from the record. The body carries `current: {requirement_revision, plan_revision}` and the detail "The requirement or its plan changed since this page was loaded."
4. `409 action_not_available` when the next action is not `plan.request` or it is not enabled. This is checked before the folder.
5. `409 change_exists` when `openspec/changes/epic-<epic id in lower case>/` already exists. "This requirement already has a change folder." Nothing is written.

There is no planner process. The route writes the plan from the requirement. The outcome is the text after `Outcome: ` in the Epic's WBS section. The criteria are the `- ` lines under `Acceptance criteria:`. When there is no such list, the single criterion is the outcome. The folder is `openspec/changes/epic-<epic id in lower case>/` and it contains:

- `proposal.md`, with a `## WBS Epic ID` section whose next token is the Epic id, the outcome, the criteria, and this Dual wiki row exactly: `| docs/guide.md | none | no handbook side |`
- `specs/capability/spec.md`, with the word `SHALL` and each criterion
- `tasks.md`, with one unticked task per criterion in the form `- [ ] 1.1 <criterion>`

The proposal must not contain `L4.2` or `cross-repo`. After the write the file check reads the change as valid, so the requirement is `ready` / `awaiting_approval` and its next action is `plan.approve`. One event `plan.requested` with payload `{change_slug}`, bound to the revisions from after the write. `change_slug` is `epic-<epic id in lower case>`.

`POST /api/requirements/{key}/plan/approve` uses `approve_plan` for the revision check, the next-action check and the `plan.approved` event. When the record's column is `ready` and `forge/charge.md` is missing, `409 charge_missing` ("This repository has no charge file.") and nothing is written, including no event. When the column is `ready` and the file exists, `approve_plan` runs and then `upsert_epic_on_charge` places the Epic on the charge with status `planned`, the record's change slug, the caller's actor and the record's `wbs_rel`. When the column is `charged`, `approve_plan` runs and the charge file is not modified. The route never starts a run and never calls `apply_epic_spec_transition`.

`resolve_next_action` gains `run_verdict: str | None = None` and `run_commit: str = ""`. When `run_verdict` is `None`, evidence approval is decided exactly as today, so the existing next-action tests stay green without an edit. Otherwise, for `evidence.approve` only, after the current rules: a verdict other than `pass` sets "Evidence can be approved only for a run that passed."; a `pass` with an empty commit sets "The run did not report a commit, so its evidence cannot be bound." `requirement_item` always passes a string: the run's verdict, or `""` when there is no run, and the run's commit or `""`.

## Allowlist

- `lenses/requirements/actions.py` — new
- `lenses/requirements/mutations.py` — edit (two routes)
- `lenses/requirements/phase.py` — edit (two optional arguments)
- `lenses/requirements/read_model.py` — edit (pass the run into the resolver)
- `tests/test_requirements_actions.py` — new

## Denylist

- Any file not in the allowlist, including `approvals.py`, `record.py`, `serve.py`, `tests/test_requirements_next_action.py`, `STATUS.md` and this file.
- Calling `apply_epic_spec_transition`, `run_epic_apply`, or starting a thread.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or editing an existing test.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** `plan/request` and `plan/approve` are keys of `_ROUTES`. A draft becomes `awaiting_approval`. Approving a `ready` requirement charges it once. Approving a `charged` requirement again leaves the charge row as it was. Evidence approval stays enabled for `alpha:M1E7` and turns off when that run does not pass.

**Named tests** in `tests/test_requirements_actions.py`. Each builds the fixture with `use_file_check_validate` and posts through `handle_requirements_post`.

- `test_requesting_a_plan_moves_a_draft_to_approval` — `alpha:M1E1` answers `200`. The record is column `ready`, state `awaiting_approval`, `change_slug` `epic-m1e1`, next action `plan.approve` enabled. `proposal.md` contains the Epic id and the Dual wiki row above. `specs/capability/spec.md` contains `SHALL`. `tasks.md` contains `- [ ] 1.1`. One event `plan.requested` whose revisions equal the returned record's and whose payload is `{change_slug: epic-m1e1}`.
- `test_requesting_a_plan_is_refused_when_the_folder_exists` — creating `openspec/changes/epic-m1e1/` first answers `409 change_exists`, the WBS bytes are unchanged, and there is no ledger file.
- `test_the_next_action_is_checked_before_the_folder` — `alpha:M1E4` answers `409 action_not_available`.
- `test_approving_a_plan_charges_the_requirement` — `alpha:M1E3` with its current revisions answers `200`, column `charged`, state `ready`, next action `assign`. `parse_charge_epics` has one `M1E3` row and its status is `planned`. One event `plan.approved`.
- `test_approving_again_after_a_plan_change_does_not_move_the_charge` — after the previous approve, append a line to the spec, then approve with the new revisions. The `M1E3` charge status is still `planned`, the column is `charged`, the state is `ready`, and there are two `plan.approved` events.
- `test_a_stale_revision_and_a_missing_charge_write_nothing` — a wrong `plan_revision` on `alpha:M1E3` is `409 stale_revision` and adds no charge row. Deleting `forge/charge.md` and approving with the current revisions is `409 charge_missing` and adds no event.
- `test_evidence_approval_waits_for_a_passing_run` — `resolve_next_action("in_review", run_verdict="fail")` is disabled with the pass sentence; `run_verdict="pass"` and `run_commit=""` is disabled with the commit sentence; `run_verdict="pass"` and a non-empty commit is enabled. The fixture record `alpha:M1E7` has `evidence.approve` enabled. After `workcell-result.json` for `epic-m1e7` is rewritten with `"ok": false`, that record has `evidence.approve` disabled with the pass sentence.

**Expected red-first failure:** `test_requesting_a_plan_moves_a_draft_to_approval` fails with `assert 404 == 200`.

## Do

1. Write the test file with every named test. Run the check command. Confirm the expected failure and keep the output.
2. Add `actions.py` with `request_plan` and `approve_current_plan`, each `(workspace_root, record, body, *, actor, idempotency_key) -> None`, raising `ActionRefused`. Register them on `_ROUTES` under `plan/request` and `plan/approve`.
3. Add the two optional arguments to `resolve_next_action` and apply them only when `run_verdict` is not `None`. In `requirement_item`, pass the run's verdict and commit, using `""` when there is no run.
4. Run the check command until green, then the gate.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_actions.py tests/test_requirements_next_action.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh E02
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: E02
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

- Attempt 1, accepted. A draft's plan revision is the empty string, so `request_plan` treats that empty string as current. An empty `openspec/changes/epic-<id>/` makes the hub raise `FileNotFoundError` on `proposal.md`; `plan/request` answers `409 change_exists` before the record is built. A folder that already has a proposal still checks the next action first. Fable re-ran the actions, the next-action tests and the list: 46 passed in 5.8 s.
