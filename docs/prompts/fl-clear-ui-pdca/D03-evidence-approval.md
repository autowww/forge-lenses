# D03 — Record an evidence approval bound to one run and one commit

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P4 — Ledger and guards (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: D02 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/approvals.py` — `ActionRefused`, `approve_plan`, `_require_revisions`, `_require_action`. You add to this file and reuse the two helpers unchanged.
2. `tests/test_requirements_approvals.py` — the tests of leaf D02. You add tests below them and change none of them.
3. `lenses/requirements/record.py` and `lenses/requirements/read_model.py` lines 97 to 128 — the record's `run` field: `null`, or `{run_id, verdict, gate, commit, request_path}`.
4. `tests/fixtures/clear_ui_workspace/build_workspace.py` lines 28 to 62 and 195 to 223 — which requirement is in which state, and the two files of a run under `<workspace>/.lenses-local/epic-runs/<change slug>/`.

### Contract excerpt

An evidence approval is one `evidence.approved` event bound to the two revisions, the run and the commit the approver saw. Checks, in this order; the first that fails refuses, and a refusal appends nothing:

1. `400 missing_revision` — as in D02 (`_require_revisions` does this and the next but one).
2. `400 missing_evidence` — `run_id` or `commit` is not a non-empty string. Detail: `This action needs the run and the commit the evidence belongs to.` This is checked before any `409`, so a request that is both incomplete and outdated is told it is incomplete.
3. `409 stale_revision` — as in D02.
4. `409 action_not_available` — the record's next action is not `evidence.approve`, or it is not enabled. Detail: the record's `blocked_reason` when it is not empty, else `This requirement is not waiting for evidence approval.`
5. `409 run_not_passed` — the record's `run` is `null`, or its `verdict` is not `pass`. Detail: `Evidence can be approved only for a run that passed.`
6. `409 run_has_no_commit` — the run's `commit` is empty. Detail: `The run did not report a commit, so its evidence cannot be bound.`
7. `409 stale_evidence` — `run_id` or `commit` differs from the run's. Detail: `A different run or commit is current for this requirement.` Extra: `current: {"run_id": …, "commit": …}` from the record's run.

`_require_revisions` raises `missing_revision` and `stale_revision` in one call. To keep the order above, check `run_id` and `commit` for presence between its two halves: split it into two private helpers (`_require_revisions_present`, `_require_revisions_current`) and keep `_require_revisions` calling both, so `approve_plan` is unchanged in behavior.

## Allowlist

- `lenses/requirements/approvals.py` — edit
- `tests/test_requirements_approvals.py` — edit (add tests; existing tests stay as they are)

## Denylist

- Any file not in the allowlist, including `lenses/requirements/ledger.py`, `record.py`, `read_model.py`, `phase.py`, `tests/clear_ui_ws.py`, the fixture builder, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or deleting, loosening or editing an existing assertion or test of leaf D02.
- Reading a run file, a WBS or a change folder in `approvals.py`. The run comes from the record.
- Changing a run's verdict, or any file outside the ledger.
- Validity of stored approvals (leaf D06), HTTP (leaf D09).
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `approvals.py` exposes `approve_evidence(workspace_root: Path, record: dict[str, Any], *, requirement_revision: Any, plan_revision: Any, run_id: Any, commit: Any, actor: str, idempotency_key: str = "", correlation_id: str = "", now: datetime | None = None) -> dict[str, Any]` — returns the appended event.
- The event has `type == "evidence.approved"`, the record's `key`, both revisions, the run's `run_id` and `commit`, the actor, the idempotency key and the correlation id.
- The ten tests of leaf D02 pass unchanged.
- `approvals.py` stays under 220 lines.

**Named tests**, added to `tests/test_requirements_approvals.py`. `alpha:M1E7` is in review with a run that passed (`run-epic-m1e7-1`) and a 40-character commit. Its run files are `ws / ".lenses-local" / "epic-runs" / "epic-m1e7" / "workcell-request.json"` and `workcell-result.json`. After changing a run file, build the record again.

- `test_evidence_approval_is_one_event_bound_to_run_and_commit` — approve `alpha:M1E7` with the record's revisions, `run["run_id"]` and `run["commit"]`, `actor="ada"`, `idempotency_key="idem-ev-1"`, `correlation_id="corr-2"`; the returned event equals the only event in the ledger and carries `type`, `key`, `seq == 1`, both revisions, `run_id`, `commit`, `actor`, the idempotency key and the correlation id.
- `test_evidence_missing_revision_is_refused` — `requirement_revision=""` is `400 missing_revision`; nothing written.
- `test_missing_run_or_commit_is_refused` — for `(None, commit)`, `("", commit)`, `(run_id, "")`, `(run_id, None)` and `(run_id, 7)`: `status == 400`, `error == "missing_evidence"`, the detail above; nothing written.
- `test_an_incomplete_request_is_told_so_before_it_is_told_it_is_stale` — `requirement_revision="0" * 16` together with `run_id=""` is `missing_evidence`.
- `test_evidence_stale_revision_is_refused` — `plan_revision="0" * 16` is `409 stale_revision` with `current`; nothing written.
- `test_evidence_in_another_state_is_refused` — `alpha:M1E3` with its own revisions and any non-empty `run_id` and `commit`: `action_not_available`, `detail == "This requirement is not waiting for evidence approval."`, `extra["next_action"]["id"] == "plan.approve"`.
- `test_stale_documentation_refuses_evidence_approval` — `beta:M1E3` with its own revisions, run id and commit: `action_not_available` with `extra["next_action"]["id"] == "docs.refresh"`; nothing written.
- `test_a_run_that_did_not_pass_is_refused` — three cases on `alpha:M1E7`, each from a fresh record: the result file deleted (verdict `pending`); the result file rewritten with `"ok": false` and `"verdict": "fail"`; the whole run directory removed (`run` is `null`). Each is `409 run_not_passed` with the detail above; nothing written. Pass the `run_id` and `commit` of the original record.
- `test_a_run_without_a_commit_is_refused` — the result file rewritten without `commit`: `409 run_has_no_commit`; nothing written.
- `test_another_run_or_commit_is_refused_with_the_current_ones` — `run_id="run-other"` and, separately, `commit="f" * 40`: `409 stale_evidence`, `extra["current"] == {"run_id": <the run's>, "commit": <the run's>}`; nothing written.
- `test_plan_and_evidence_approvals_share_one_ledger_per_requirement` — approving the plan of `alpha:M1E3` and the evidence of `alpha:M1E7` leaves one event in each requirement's ledger, each with `seq == 1`.

"Nothing written" means `(ws / ".lenses-local" / "requirements")` does not exist. The fixture already has `ws / ".lenses-local" / "epic-runs"`, so do not assert on `.lenses-local` itself.

**Expected red-first failure:** `ImportError: cannot import name 'approve_evidence' from 'lenses.requirements.approvals'`.

## Do

1. Add the named tests to `tests/test_requirements_approvals.py` (extend the import line). Run the check command. Confirm it fails with the expected error and keep the output.
2. Add `approve_evidence` and the helpers to `lenses/requirements/approvals.py`. Update the module docstring to cover both approvals.
3. Run the check command until green, then the gate command.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_approvals.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh D03
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: D03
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
- If a D02 test fails, your change to the shared helpers altered `approve_plan`; restore its behavior, do not edit the test.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
