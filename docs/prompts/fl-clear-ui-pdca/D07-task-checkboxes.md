# D07 — Task checkboxes are not part of the plan revision

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P4 — Ledger and guards (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: D06 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/revisions.py` — all of it (140 lines). `_plan_parts` is where the bytes of `tasks.md` enter the plan revision.
2. `tests/test_requirements_revisions.py` — the existing tests. You add tests at the end and change none.

### Contract excerpt

An approval is bound to the plan revision it was decided on, and a later change of the plan invalidates it. The agent ticks tasks in `tasks.md` while it builds. A tick is progress, not a change of the plan, so it must not invalidate the approval that started the build.

Rule: in the change folder's root `tasks.md`, a ticked checkbox hashes as an unticked one. Nothing else is normalised.

- A checkbox is, at the start of a line: optional spaces or tabs, a list marker (`-`, `*`, `+`, or digits followed by `.` or `)`), one or more spaces or tabs, then `[x]`, `[X]` or `[ ]`, followed by a space, a tab or the end of the line.
- `[x]` and `[X]` in that position are replaced by `[ ]` before hashing. Every other byte of the line stays.
- The rule is line-based and does not look at code fences.
- It applies to the root `tasks.md` only. A file under `specs/` named `tasks.md`, `design.md` and every other file hash as their bytes (after the existing line-ending normalisation).
- Adding, removing, reordering or rewording a task changes the revision, as before.

## Allowlist

- `lenses/requirements/revisions.py` — edit
- `tests/test_requirements_revisions.py` — edit (append tests only)

## Denylist

- Any file not in the allowlist, including every other module in `lenses/requirements/`, the other test files, `tests/clear_ui_ws.py`, the fixture builder, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or changing or deleting an existing test.
- Normalising anything in `requirement_revision`, in `design.md` or under `specs/`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `revisions.py` has a private function that takes the normalised bytes of `tasks.md` and returns them with ticked checkboxes unticked, using one compiled bytes pattern in multi-line mode. `_plan_parts` applies it to the root `tasks.md` only.
- The module docstring's first paragraph gains one sentence stating the rule.
- `revisions.py` stays under 170 lines.
- Every existing test passes unchanged.

**Named tests**, appended to `tests/test_requirements_revisions.py`. A helper `_plan(tmp_path, tasks: str, *, name="change")` writes `tasks.md` (and nothing else) into a fresh change folder and returns `plan_revision` of it:

- `test_ticking_a_task_does_not_change_the_plan_revision` — `- [ ] 1.1 Add the route\n- [ ] 1.2 Test it\n` and the same text with the first box ticked give the same revision.
- `test_an_upper_case_tick_is_the_same` — `- [X]`.
- `test_every_list_marker_is_a_checkbox` — for `-`, `*`, `+`, `1.` and `2)`: ticked equals unticked.
- `test_an_indented_checkbox_is_a_checkbox` — two spaces and a tab before the marker.
- `test_a_checkbox_at_the_end_of_a_line_is_a_checkbox` — `- [x]` with nothing after it equals `- [ ]`.
- `test_rewording_a_task_changes_the_plan_revision`
- `test_adding_a_task_changes_the_plan_revision`
- `test_reordering_tasks_changes_the_plan_revision`
- `test_text_that_looks_like_a_tick_inside_a_line_is_kept` — `- [ ] Write [x] in the cell\n` and `- [ ] Write [ ] in the cell\n` differ; `Note [x] here\n` and `Note [ ] here\n` differ (no list marker); `- [x]done\n` and `- [ ]done\n` differ (no space after the box).
- `test_the_rule_is_for_the_root_tasks_file_only` — with one file `specs/api/tasks.md` in the change folder, ticked and unticked differ; with one file `design.md`, ticked and unticked differ.
- `test_line_endings_and_ticks_together` — `- [x] One\r\n- [ ] Two\r\n` equals `- [ ] One\n- [x] Two\n`.

**Expected red-first failure:** `test_ticking_a_task_does_not_change_the_plan_revision` fails on an `assert` comparing two different 16-character revisions; the tests that only expect a difference pass already.

## Do

1. Append the named tests. Run the check command. Confirm the expected red failure and keep the output.
2. Implement the rule in `revisions.py`.
3. Run the check command until green, then the gate command.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_revisions.py tests/test_requirements_validity.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh D07
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: D07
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
- If an existing revisions test fails, the rule reached a file other than the root `tasks.md`, or changed bytes other than the tick; narrow it.
- If a validity test fails, report it as an open question with the output; do not edit that file.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
