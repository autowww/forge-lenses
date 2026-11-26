# A02 — Resolve exactly one next action for a requirement state

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P1 — Read model (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: A01 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/phase.py` — the module you extend (`STATE_LABELS`, `PhaseState`, `map_column`).
2. `tests/test_requirements_phase.py` — the existing test style. Do not edit it.

### Contract excerpt

`resolve_next_action` returns exactly one action per requirement state:

```json
{"id": "plan.approve", "label": "Approve plan", "enabled": true, "blocked_reason": "", "section": "plan"}
```

| State | `id` | `label` | `section` |
|---|---|---|---|
| `draft` | `plan.request` | Create a plan | `overview` |
| `planning` | `plan.wait` | Waiting for the plan | `plan` |
| `awaiting_approval` | `plan.approve` | Approve plan | `plan` |
| `ready` | `assign` | Assign agent | `agent` |
| `running` | `run.follow` | Follow the run | `agent` |
| `blocked` | `fix` | Request a fix | `agent` |
| `docs_stale` | `docs.refresh` | Refresh documentation | `evidence` |
| `in_review` | `evidence.approve` | Approve evidence | `evidence` |
| `release_ready` | `release` | Prepare release | `release` |
| `shipped` | `none` | Shipped | `release` |
| `closed` | `none` | Closed | `release` |

Rules for `enabled` and `blocked_reason`. The first matching rule wins. `blocked_reason` is a full sentence and is the empty string when the action is enabled.

1. `plan.wait`, `run.follow` and `none` are informational: `enabled` is `false` and `blocked_reason` is empty, whatever the other inputs are.
2. Read-only caller: `enabled` is `false`, reason `You have read-only access to this repository.`
3. `l4_hold` overlay: `enabled` is `false`, reason `This change is on a cross-repository hold.`
4. `assign` or `fix` with a dirty repository: `enabled` is `false`, reason `The repository has uncommitted changes.`
5. `release` when deploy orchestration is off: `enabled` is `false`, reason `Release orchestration is turned off for this workspace.`
6. Otherwise `enabled` is `true`.

An unknown state is a `ValueError`.

This implements production invariants 6 (a dirty repository blocks the affected action) and 8 (read-only users see controls disabled with a reason).

## Allowlist

- `lenses/requirements/phase.py` — edit (add only; do not change `map_column` or the A01 constants)
- `tests/test_requirements_next_action.py` — new

## Denylist

- Any file not in the allowlist, including `tests/test_requirements_phase.py`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or deleting or loosening an existing assertion.
- I/O, environment reads or imports beyond the standard library in `phase.py`. The caller passes `read_only`, `repo_dirty` and `deploy_enabled` in.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `phase.py` additionally exposes:
  - `NextAction` — a frozen dataclass with `id: str`, `label: str`, `enabled: bool`, `blocked_reason: str`, `section: str`, and `as_dict() -> dict[str, object]` returning exactly those five keys.
  - `MUTATING_ACTIONS: frozenset[str]` — `plan.request`, `plan.approve`, `assign`, `fix`, `docs.refresh`, `evidence.approve`, `release`.
  - `resolve_next_action(state: str, *, overlays: Iterable[str] = (), read_only: bool = False, repo_dirty: bool = False, deploy_enabled: bool = True) -> NextAction`.
- Every state in `STATE_LABELS` resolves, and every table row and every rule is asserted.
- `phase.py` stays under 250 lines.

**Named tests** in `tests/test_requirements_next_action.py`:

- `test_every_state_resolves` — iterates `STATE_LABELS`; each returns a `NextAction` with a non-empty `id`, `label` and `section`.
- `test_action_table` — a parametrised test over all eleven rows asserting `id`, `label` and `section` with default inputs.
- `test_enabled_by_default_for_mutating_actions` — every action whose id is in `MUTATING_ACTIONS` is enabled with an empty reason under default inputs.
- `test_informational_actions_never_enabled` — `planning`, `running`, `shipped`, `closed` are disabled with an empty reason even with `read_only=True`, `repo_dirty=True`, `overlays=["l4_hold"]`.
- `test_read_only_disables_with_reason` — every mutating action is disabled with the read-only sentence.
- `test_l4_hold_disables_with_reason` — `awaiting_approval` with `overlays=["l4_hold"]`.
- `test_dirty_repo_blocks_assign_and_fix_only` — `ready` and `blocked` are disabled with the dirty sentence; `awaiting_approval` and `in_review` stay enabled with `repo_dirty=True`.
- `test_release_needs_deploy_orchestration` — `release_ready` with `deploy_enabled=False` is disabled with its sentence; `in_review` with `deploy_enabled=False` stays enabled.
- `test_rule_precedence` — `ready` with `read_only=True`, `repo_dirty=True`, `overlays=["l4_hold"]` reports the read-only sentence; with `read_only=False` it reports the hold sentence.
- `test_as_dict_keys` — `as_dict()` has exactly the keys `id`, `label`, `enabled`, `blocked_reason`, `section`.
- `test_unknown_state_raises` — `resolve_next_action("done")` raises `ValueError`.

**Expected red-first failure:** `ImportError: cannot import name 'resolve_next_action' from 'lenses.requirements.phase'`.

## Do

1. Write `tests/test_requirements_next_action.py` with every named test. Run the check command. Confirm it fails with the expected error and keep the output.
2. Add `NextAction`, `MUTATING_ACTIONS` and `resolve_next_action` to `phase.py`. Keep the action table as data (one tuple or dict), not as a chain of `if` branches.
3. Run the check command until green, then the gate command.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_next_action.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh A02
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: A02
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
