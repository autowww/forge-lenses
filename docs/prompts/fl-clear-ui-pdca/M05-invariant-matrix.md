# M05 — Invariant matrix and fixture guard

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P11 — Hardening (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: M04 (green in `STATUS.md`, `da63e60`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. Python is `python3` on `PATH`. Run pytest from the repo root.

## Read first

1. `docs/prompts/fl-clear-ui-pdca/_locked-design.md` — the ten production invariants. Read that section only.
2. The test named in the contract for each invariant. Open the function, confirm it is the negative case the invariant describes, and do not edit it.
3. `lenses/requirements/` and `lenses-enterprise/src/features/clear/` — the product trees the guard scans.

### Contract excerpt

One new module, `tests/test_requirements_invariant_matrix.py`. It does not build the fixture workspace and it does not call the requirements API. It maps each invariant to one existing test, by reading that file and finding `def <name>` or `it('<name>'`:

| # | Existing test |
|---|---|
| 1 | `tests/test_requirements_validity.py` `test_a_plan_approval_is_listed_and_does_not_move_the_requirement` |
| 2 | `tests/test_requirements_element_event.py` `test_sent_and_acknowledged_are_refused` |
| 3 | `tests/test_requirements_validity.py` `test_a_plan_approval_for_another_plan_revision_is_invalid` |
| 4 | `tests/test_requirements_validity.py` `test_an_evidence_approval_is_invalid_without_its_run` |
| 5 | `tests/test_requirements_link_run.py` `test_linking_an_orphan_run_shows_its_verdict_and_keeps_the_column` |
| 6 | `tests/test_requirements_assign.py` `test_a_dirty_repository_is_not_assigned` |
| 7 | `tests/test_requirements_mutations.py` `test_the_same_request_is_replayed_and_runs_once` |
| 8 | `tests/test_requirements_mutations.py` `test_a_viewer_is_403_read_only` |
| 9 | `tests/test_requirements_release_state.py` `test_a_complete_status_without_an_orchestrator_event_is_not_complete` |
| 10 | `lenses-enterprise/src/features/clear/settings/SettingsLayout.test.tsx` `test_optional_modules_appear_only_when_enabled` |

The guard reads every `*.py` under `lenses/requirements/` and every `*.ts` and `*.tsx` under `lenses-enterprise/src/features/clear/`. None of them contain `clear_ui_workspace`, `LENSES_SEED`, or `example.org`.

## Allowlist

- `tests/test_requirements_invariant_matrix.py` — new

## Denylist

- Any file not in the allowlist.
- Editing an existing test to make the matrix pass.
- Building the fixture workspace, importing `tests.clear_ui_ws`, or calling `build_workspace`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- The full pytest suite, frontend builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** The ten invariants each name a test that is present, and the clear-UI product trees do not embed the fixture.

**Named tests.**

- `test_each_invariant_names_a_test_that_exists`
- `test_the_clear_ui_does_not_embed_the_fixture`

**Expected red-first failure:** pytest reports that `tests/test_requirements_invariant_matrix.py` cannot be collected, because the file does not exist yet. Write the file after that failure.

## Do

1. Run the check command before the file exists. Keep the output.
2. Write the module.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from the repo root:

```
python3 -m pytest tests/test_requirements_invariant_matrix.py -q --tb=line
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh M05
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: M05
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

If the check fails, fix the new module and re-run the same command. Do not weaken a named test. Do not edit this leaf. If a file outside the allowlist must change, stop and name it.

## Adjust log

- (none)
