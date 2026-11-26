# A03 — Compute stable requirement and plan revision hashes from the files on disk

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P1 — Read model (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: A02 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/wbs_model.py` lines 1 to 20 and 255 to 300 — `HEADING_RE` and how `parse_wbs_markdown` recognises an Epic heading (`"epic:"` in the lower-cased title, level 4 or shallower, id matched by `\b(M\d+E\d+)\b`).
2. `tests/test_epic_hub_payload.py` — the shape of a minimal WBS and an OpenSpec change folder (`openspec/changes/<slug>/proposal.md`, `specs/<cap>/spec.md`).

### Contract excerpt

Approvals in later phases bind to revisions, so a revision must change when, and only when, the content it covers changes.

- `requirement_revision` = `sha256` over the Epic's WBS section text and, when the change folder has one, the `proposal.md` bytes. It is always present for a known Epic.
- `plan_revision` = `sha256` over the sorted relative paths and bytes of every file under the change's `specs/` plus `tasks.md` and `design.md` when present. It is the empty string when there is no change folder or the folder has none of those files.
- Both are lowercase hex truncated to 16 characters.
- Line endings are normalised to `\n` before hashing so a checkout on another platform keeps the same revision.
- The Epic's WBS section runs from its `Epic:` heading to the next heading of the same or a higher level.

Hash framing, so two different inputs cannot collide by concatenation: feed the hasher a sequence of parts, each as `<label>\0<byte length as decimal>\0<bytes>`. For `requirement_revision` the parts are `("wbs", section)` then, when present, `("proposal", proposal)`. For `plan_revision` the parts are one `(<posix relative path>, bytes)` per file, in sorted path order, where the path is relative to the change folder (for example `specs/cap/spec.md`, `tasks.md`).

## Allowlist

- `lenses/requirements/revisions.py` — new
- `tests/test_requirements_revisions.py` — new

## Denylist

- Any file not in the allowlist, including `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or deleting or loosening an existing assertion.
- Using file modification times, git state, or anything other than file content and relative paths as hash input.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `lenses/requirements/revisions.py` exposes:
  - `REVISION_LENGTH = 16`
  - `wbs_epic_section(wbs_text: str, epic_id: str) -> str` — the section text including its heading line, with `\n` line endings and trailing whitespace stripped; the empty string when the Epic is not in the text. The Epic id match is case-insensitive and must be a whole id (`M1E1` does not match the heading for `M1E10`).
  - `requirement_revision(wbs_text: str, epic_id: str, proposal: bytes | None = None) -> str` — the empty string when the Epic is not in the WBS.
  - `plan_revision(change_dir: Path | None) -> str`.
  - `revisions_for(wbs_path: Path, epic_id: str, change_dir: Path | None) -> dict[str, str]` — reads the files and returns `{"requirement_revision": …, "plan_revision": …}`; a missing WBS file gives two empty strings.
- The module imports only the standard library and `lenses.wbs_model.HEADING_RE`, and stays under 160 lines.

**Named tests** in `tests/test_requirements_revisions.py` (build files under `tmp_path`):

- `test_section_is_bounded_by_next_heading_of_same_or_higher_level` — a WBS with `#### Epic: M1E1 — First`, a story table, a `##### Notes` sub-heading, then `#### Epic: M1E2 — Second`: the `M1E1` section contains the table and the notes and does not contain `M1E2`.
- `test_section_whole_id_match` — with Epics `M1E1` and `M1E10`, `wbs_epic_section(text, "M1E1")` returns the first section and `wbs_epic_section(text, "m1e10")` returns the second.
- `test_unknown_epic_gives_empty_section_and_revision`.
- `test_requirement_revision_format` — 16 lowercase hex characters.
- `test_requirement_revision_changes_with_section_text` — editing a line inside the Epic's section changes it.
- `test_requirement_revision_ignores_other_epics` — editing another Epic's section leaves it unchanged.
- `test_requirement_revision_changes_with_proposal` — `None`, `b"a"` and `b"b"` give three different values.
- `test_line_endings_do_not_change_revisions` — the same WBS and proposal with `\r\n` endings give the same `requirement_revision`, and a spec file written with `\r\n` gives the same `plan_revision`.
- `test_plan_revision_empty_without_plan_files` — `None`, a missing directory, and a change folder holding only `proposal.md` all give `""`.
- `test_plan_revision_covers_specs_tasks_and_design` — changing a spec file, adding `tasks.md`, and adding `design.md` each change it; changing `proposal.md` does not.
- `test_plan_revision_depends_on_paths` — the same bytes under `specs/a/spec.md` and under `specs/b/spec.md` give different values.
- `test_plan_revision_is_order_independent` — creating two spec files in either order gives the same value.
- `test_framing_prevents_concatenation_collisions` — a WBS section `X` with proposal `b"YZ"` and a WBS section whose text differs by moving those bytes across the boundary do not collide (construct two inputs whose plain concatenation would be equal).
- `test_revisions_for_reads_files` — matches calling the two functions by hand; a missing WBS path gives two empty strings.

**Expected red-first failure:** `ModuleNotFoundError: No module named 'lenses.requirements.revisions'`.

## Do

1. Write `tests/test_requirements_revisions.py` with every named test. Run the check command. Confirm it fails with the expected error and keep the output.
2. Create `lenses/requirements/revisions.py`.
3. Run the check command until green, then the gate command.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_revisions.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh A03
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: A03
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
