# A04 — List every requirement in the workspace with its server-decided phase, state and next action

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P1 — Read model (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: A03 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/phase.py` — `PHASES`, `map_column`, `resolve_next_action`, `NextAction.as_dict`.
2. `lenses/requirements/revisions.py` — `revisions_for`.
3. `lenses/epic_spec_board.py` lines 300 to 400 — `build_epic_spec_board_payload` and the card fields it returns.
4. `lenses/epic_apply/runner.py` lines 15 to 55 — `epic_run_dir`, `load_workcell_result`.
5. `lenses/scan.py` lines 244 to 270 — `git_info(path).is_repo` and `.dirty`.
6. `tests/clear_ui_ws.py` — the test helper: `build_workspace`, `EXPECTED`, `DIRTY_REPOS`, `use_file_check_validate`.
7. `tests/test_clear_ui_fixture_workspace.py` — how the fixture is used with `tmp_path` and `monkeypatch`.
8. `tests/fixtures/clear_ui_workspace/build_workspace.py` lines 25 to 70 — the fixture's requirements and the `EXPECTED` table.

### Contract excerpt

- **Requirement key** = `<repo>:<EPIC_ID>`, for example `alpha:M1E2`. The Epic id alone is not unique across repositories.
- A repository is a non-hidden direct child directory of the workspace root that has `docs/requirements/WBS.md`. One WBS per repository. A WBS at the workspace root itself is not listed.
- `dirty` is `git status --porcelain` being non-empty for that directory; a directory that is not a git work tree is not dirty.
- A run summary is read from `<workspace>/.lenses-local/epic-runs/<change_slug>/`:
  - `run_id` = result `forge_run_id`, else request `forge_run_id`, else the change slug
  - `verdict` = `pending` when there is a request and no result; `pass` when result `ok` is true or its `verdict`/`status` is one of `pass`, `passed`, `ok`, `success`, `green`; `fail` when result `ok` is false or its `verdict`/`status` is one of `fail`, `failed`, `error`, `red`, `blocked`; otherwise `unknown`. An explicit boolean `ok` wins over the strings.
  - `gate` = result `failed_gate`, else `gate`, else empty
  - `commit` = result `commit`, else `head_commit`, else empty
  - `request_path` = the request file's path as a string, or empty
  - no request and no result means no run (`None`)
- "The run's gate verdict is a failure" means `verdict == "fail"`.

`GET /api/requirements` will return this payload (leaf A06 adds the HTTP layer; this leaf builds the dict):

```json
{
  "ok": true,
  "generated_at": "2026-11-26T10:00:00Z",
  "phases": [{"id": "define", "label": "Define"}],
  "repos": [{"name": "alpha", "wbs_rel": "alpha/docs/requirements/WBS.md", "profile": "epic", "dirty": false}],
  "requirements": [
    {
      "key": "alpha:M1E3",
      "epic_id": "M1E3",
      "repo": "alpha",
      "wbs_rel": "alpha/docs/requirements/WBS.md",
      "title": "Export requirement evidence",
      "column": "ready",
      "phase": "plan",
      "state": "awaiting_approval",
      "state_label": "Awaiting approval",
      "overlays": [],
      "change_slug": "epic-m1e3",
      "agent": "",
      "next_action": {"id": "plan.approve", "label": "Approve plan", "enabled": true, "blocked_reason": "", "section": "plan"},
      "needs_you": true,
      "requirement_revision": "16 hex",
      "plan_revision": "16 hex"
    }
  ],
  "errors": [],
  "can_mutate": true
}
```

- `title` is the card's title (the WBS heading, for example `Epic: M1E3 — Export requirement evidence`) with the leading `Epic: <id>` and any following dash, colon and spaces removed; when nothing is left it is the Epic id.
- `agent` is the card's `actor`. `needs_you` is `true` exactly when the next action is enabled.
- `can_mutate` is `not read_only`.
- A repository whose profile is not `epic` appears in `repos` and contributes no requirements.
- A repository that raises while loading is reported in `errors` as `{"repo": name, "error": "<ExceptionType>: <message>"}`; the other repositories still return.
- Requirements are ordered by repository name, then by their order in the WBS.
- Until P4 and P7 exist, `evidence_approved` and `rollout_complete` are always `False`.

## Allowlist

- `lenses/requirements/read_model.py` — new
- `tests/test_requirements_list.py` — new

## Denylist

- Any file not in the allowlist, including `lenses/epic_spec_board.py`, `tests/clear_ui_ws.py`, the fixture builder, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or deleting or loosening an existing assertion.
- Re-deriving a column, a phase or an action in this module. Columns come from `build_epic_spec_board_payload`; phases and actions come from `phase.py`.
- Calling `lenses.scan.scan_workspace` (it walks far more than this needs) or importing `lenses.serve`.
- The record (single requirement) payload and any HTTP code. Those are leaves A05 and A06.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `lenses/requirements/read_model.py` exposes:
  - `make_key(repo: str, epic_id: str) -> str` and `split_key(key: str) -> tuple[str, str]`. `split_key` upper-cases the Epic id and raises `ValueError` unless the key is `<repo>:<M\d+E\d+>` with a repository name that is non-empty, does not start with `.`, and contains no `/`, `\` or `:`.
  - `discover_repos(workspace_root: Path) -> list[dict[str, Any]]` — `[{"name", "wbs_rel"}]` sorted by name.
  - `run_summary(workspace_root: Path, change_slug: str) -> dict[str, Any] | None` — the five keys `run_id`, `verdict`, `gate`, `commit`, `request_path`.
  - `requirement_item(workspace_root: Path, repo: str, wbs_rel: str, card: dict[str, Any], *, repo_dirty: bool, read_only: bool, deploy_enabled: bool) -> dict[str, Any]` — one list item from one board card. Leaf A05 reuses it.
  - `build_requirements_list(workspace_root: Path, *, repo_filter: Iterable[str] | None = None, read_only: bool = False, deploy_enabled: bool = True, now: datetime | None = None) -> dict[str, Any]`.
- `generated_at` is UTC in the form `YYYY-MM-DDTHH:MM:SSZ`, taken from `now` when given.
- The file stays under 300 lines.

**Named tests** in `tests/test_requirements_list.py`. Use a fixture that calls `use_file_check_validate(monkeypatch)` and `build_workspace(tmp_path / "ws")`:

- `test_every_fixture_requirement_matches_expected` — for every key in `EXPECTED`, the item's `column`, `phase`, `state`, `next_action["id"]` and `next_action["enabled"]` equal the expected tuple, and the set of returned keys equals `set(EXPECTED)`.
- `test_shared_epic_id_resolves_per_repo` — `alpha:M1E1` is `define`/`draft` and `beta:M1E1` is `build`/`ready`.
- `test_item_shape` — `alpha:M1E3` has exactly the item keys in the contract excerpt, `state_label == "Awaiting approval"`, 16-character hex revisions, and `needs_you is True`.
- `test_draft_has_requirement_revision_but_no_plan_revision` — `alpha:M1E1`.
- `test_failed_gate_blocks` — `alpha:M1E6` is `blocked` with no `blocked` overlay (the failure comes from the run result).
- `test_dirty_repo_disables_assign_and_fix_with_reason` — `beta:M1E1` and `beta:M1E2` have the reason `The repository has uncommitted changes.`; `beta:M1E3` stays enabled; `repos` reports `dirty` true only for `DIRTY_REPOS`.
- `test_read_only_disables_everything_and_sets_can_mutate_false` — with `read_only=True` no item has `needs_you` true and `can_mutate` is `False`.
- `test_deploy_flag_does_not_disturb_other_actions` — `build_requirements_list(ws, deploy_enabled=False)` returns the same action ids and enabled flags as the default call. (`release_ready` is not reachable before P4, so the flag's own effect is already covered by the A02 tests.)
- `test_title_strips_the_epic_prefix` — `alpha:M1E3` has the title `Export requirement evidence`; calling `requirement_item` with a card whose title is `Epic: M1E9` gives the title `M1E9`.
- `test_repo_filter` — `repo_filter=["beta"]` returns only `beta:` keys and only the `beta` repository.
- `test_order_is_repo_then_wbs` — keys come back as alpha `M1E1`…`M1E8`, then beta `M1E1`…`M1E3`.
- `test_phases_and_generated_at` — `phases` equals the five id/label pairs in order; `generated_at` equals `2026-11-26T10:00:00Z` when `now` is that instant.
- `test_non_epic_repo_listed_without_requirements` — add `gamma/docs/requirements/WBS.md` containing only a plain story table (no charge, no `openspec/`): `gamma` appears in `repos` with `profile == "spark"` and no key starts with `gamma:`.
- `test_broken_repo_is_reported_not_fatal` — monkeypatch `lenses.requirements.read_model.build_epic_spec_board_payload` to raise `RuntimeError("boom")` for `repo_hint == "beta"` and delegate otherwise: alpha's eight requirements return and `errors == [{"repo": "beta", "error": "RuntimeError: boom"}]`.
- `test_hidden_and_root_wbs_are_not_repos` — a `.hidden/docs/requirements/WBS.md` and a workspace-root `docs/requirements/WBS.md` add nothing to `discover_repos`.
- `test_split_key` — `("alpha", "M1E2")` for `alpha:m1e2`; `ValueError` for `M1E2`, `alpha:`, `:M1E2`, `alpha:M1E2S1`, `../x:M1E2`, `.git:M1E2`, `a/b:M1E2`, `a:b:M1E2`.
- `test_run_summary_verdicts` — `epic-m1e5` is `pending`, `epic-m1e6` is `fail` with gate `unit-tests`, `epic-m1e7` is `pass` with a 40-character commit, an unknown slug is `None`; a result of `{"status": "passed"}` is `pass`, `{"verdict": "error"}` is `fail`, `{"ok": true, "verdict": "fail"}` is `pass`, and `{}` with a request is `unknown`.

**Expected red-first failure:** `ModuleNotFoundError: No module named 'lenses.requirements.read_model'`.

## Do

1. Write `tests/test_requirements_list.py` with every named test. Run the check command. Confirm it fails with the expected error and keep the output.
2. Create `lenses/requirements/read_model.py`. Import `build_epic_spec_board_payload` at module level (the broken-repository test patches it on this module).
3. In `requirement_item`, compute `gate_failed` from `run_summary` only when the column is `apply`, and pass the card's overlays to both `map_column` and `resolve_next_action`.
4. Run the check command until green, then the gate command.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_list.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh A04
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: A04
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
- If a fixture requirement lands in a column other than the one `EXPECTED` names, do not change the fixture or `EXPECTED`: report it as an open question with the observed column.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
