# A01 — Map a Spec Flow column and its conditions to one phase and one state

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P1 — Read model (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: S05 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/epic_spec_board.py` lines 1 to 40 — `SPEC_FLOW_COLUMNS`, the seven column names you map from.
2. `lenses/deploy_orchestrator/feature_flag.py` — the house style for a small pure module (docstring, `from __future__ import annotations`).

### Contract excerpt

A requirement is one WBS Epic. Its Spec Flow column plus a few conditions decide one of five phases and one state inside it. This mapping is encoded once, here; no other module and no frontend code derives a phase from a label.

| Column | Condition | Phase | State |
|---|---|---|---|
| `intent` | | `define` | `draft` |
| `specify` | | `plan` | `planning` |
| `ready` | | `plan` | `awaiting_approval` |
| `charged` | | `build` | `ready` |
| `apply` | `blocked` overlay, or the run's gate verdict is a failure | `build` | `blocked` |
| `apply` | otherwise | `build` | `running` |
| `verify` | evidence approval is valid | `release` | `release_ready` |
| `verify` | `wiki_stale` overlay | `review` | `docs_stale` |
| `verify` | otherwise | `review` | `in_review` |
| `archived` | a rollout for this requirement completed | `release` | `shipped` |
| `archived` | no completed rollout | `release` | `closed` |

Rows are checked top to bottom, so for `verify` a valid evidence approval wins over `wiki_stale`. An unknown column is a `ValueError`, never a silent default.

State labels: `draft` Draft, `planning` Planning, `awaiting_approval` Awaiting approval, `ready` Ready to build, `running` Running, `blocked` Blocked, `in_review` In review, `docs_stale` Documentation is stale, `release_ready` Ready to release, `shipped` Shipped, `closed` Closed.

Phase labels: `define` Define, `plan` Plan, `build` Build, `review` Review, `release` Release. Record sections, in the same order as the phases: `overview`, `plan`, `agent`, `evidence`, `release`.

## Allowlist

- `lenses/requirements/__init__.py` — new (module docstring only)
- `lenses/requirements/phase.py` — new
- `tests/test_requirements_phase.py` — new

## Denylist

- Any file not in the allowlist, including `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or deleting or loosening an existing assertion.
- Importing anything from `lenses.serve`, doing I/O, or reading the environment in `phase.py`. It is a pure module.
- A next-action resolver. That is leaf A02.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `lenses/requirements/phase.py` exposes exactly this public surface:
  - `PHASES: tuple[tuple[str, str], ...]` — the five `(id, label)` pairs in order.
  - `SECTIONS: tuple[tuple[str, str, str], ...]` — `(section_id, phase_id, label)` in order: `("overview", "define", "Define")`, `("plan", "plan", "Plan")`, `("agent", "build", "Build")`, `("evidence", "review", "Review")`, `("release", "release", "Release")`.
  - `STATE_LABELS: dict[str, str]` — the eleven states and their labels.
  - `PhaseState` — a frozen dataclass with `phase: str`, `state: str`, `label: str`.
  - `map_column(column: str, *, overlays: Iterable[str] = (), gate_failed: bool = False, evidence_approved: bool = False, rollout_complete: bool = False) -> PhaseState`.
  - `section_for_phase(phase: str) -> str` — `ValueError` for an unknown phase.
- Every row of the table above is asserted by a test.
- `map_column` accepts the column in any letter case and with surrounding whitespace.
- The file is under 150 lines and imports only the standard library.

**Named tests** in `tests/test_requirements_phase.py`:

- `test_every_spec_flow_column_maps` — iterates `lenses.epic_spec_board.SPEC_FLOW_COLUMNS` and asserts each returns a `PhaseState` whose phase is in `PHASES` and whose state is in `STATE_LABELS` (proves no column is unmapped).
- `test_simple_columns` — `intent`, `specify`, `ready`, `charged` give the phase and state in the table.
- `test_apply_running_and_blocked` — `apply` is `running`; with `overlays=["blocked"]` it is `blocked`; with `gate_failed=True` it is `blocked`.
- `test_verify_states` — `in_review` by default; `docs_stale` with `overlays=["wiki_stale"]`; `release_ready` with `evidence_approved=True`, including when `wiki_stale` is also present.
- `test_archived_shipped_only_with_completed_rollout` — `closed` by default, `shipped` with `rollout_complete=True`.
- `test_flags_do_not_leak_across_columns` — `map_column("intent", overlays=["blocked", "wiki_stale"], gate_failed=True, evidence_approved=True, rollout_complete=True)` is still `define` / `draft`.
- `test_unknown_column_raises` — `map_column("done")` and `map_column("")` raise `ValueError`.
- `test_labels_and_case` — `map_column(" Ready ").label == "Awaiting approval"`.
- `test_section_for_phase` — each phase gives its section; `section_for_phase("ship")` raises `ValueError`.

**Expected red-first failure:** `ModuleNotFoundError: No module named 'lenses.requirements'`.

## Do

1. Write `tests/test_requirements_phase.py` with every named test (plain pytest functions). Run the check command. Confirm it fails with the expected error and keep the output.
2. Create `lenses/requirements/__init__.py` containing only a one-line module docstring.
3. Create `lenses/requirements/phase.py` with the surface above.
4. Run the check command until green, then the gate command.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_phase.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh A01
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: A01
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
