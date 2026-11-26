# A06 — Serve the requirements list and record over GET /api/requirements

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P1 — Read model (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: A05 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/environments/http.py` — the handler pattern: keyword-only arguments, a `send_json(code, body)` callback, return `True` when the request was handled and `False` when the path is not yours.
2. `lenses/serve.py` — only these two places; do not read the rest of the file (it is about 6,700 lines):
   - search `handle_environments_get` — the GET hook you add yours next to. In `do_GET` the local names are `parsed` (the `urlparse` result of `self.path`) and `path` (`parsed.path` without a trailing slash and without the query).
   - search `def client_may_run_shell_actions` is in `lenses/shell_actions.py`; `serve.py` already imports it.
3. `lenses/requirements/read_model.py` — `build_requirements_list` signature.
4. `lenses/requirements/record.py` — `build_requirement_record` signature and its error dicts.
5. `lenses/deploy_orchestrator/feature_flag.py` — `experimental_deploy_orchestration_enabled`.
6. `tests/test_environments_api.py` — handler-level tests with a `send` capture.
7. `tests/test_bridge_api_http.py` lines 1 to 62 — the fixture that starts a real `LensesHandler` server on an ephemeral port in a thread.
8. `tests/clear_ui_ws.py` — `build_workspace`, `EXPECTED`, `use_file_check_validate`.

### Contract excerpt

Responses are JSON with `ok`. Errors use `{"ok": false, "error": "<snake_code>", "detail": "<sentence>"}`.

| Request | Response |
|---|---|
| `GET /api/requirements` | `200` and the list payload. Query `repo` is an optional, repeatable filter. |
| `GET /api/requirements/{key}` | `200` and the record; `400` when the error is `invalid_key`; `404` when it is `requirement_not_found`. |
| `GET /api/requirements/{key}/anything` | `404` `{"ok": false, "error": "not_found", "detail": …}` |
| a builder raises | `500` `{"ok": false, "error": "read_model_failed", "detail": "<ExceptionType>"}` — the exception message is not sent to the client |

- The key is one path segment, percent-decoded once: `/api/requirements/alpha%3AM1E2` and `/api/requirements/alpha:M1E2` are the same requirement.
- A path that is neither `/api/requirements` nor under `/api/requirements/` is not this handler's (`/api/requirementsx` returns `False`).
- `read_only` and `deploy_enabled` are decided by the caller in `serve.py` and passed in. In this phase `read_only` is "the client may not run actions" (not loopback and `LENSES_ALLOW_ACTIONS` unset); the per-repository role check arrives in P4.
- `serve.py` gets one hook and no logic.

## Allowlist

- `lenses/requirements/http.py` — new
- `lenses/serve.py` — edit: one hook block of at most 14 lines in `do_GET`, directly after the `/api/environments` hook
- `tests/test_requirements_http.py` — new

## Denylist

- Any file not in the allowlist, including the read-model modules, `tests/clear_ui_ws.py`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- Any other change in `lenses/serve.py`: no new top-level import, no reformatting, no edits to neighbouring hooks.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or deleting or loosening an existing assertion.
- POST handling. Mutations arrive in P4 and P5.
- Full test suites, builds, long-running servers, Playwright, and any command that locks the screen or ends the desktop session. (The in-test server thread on port 0 is allowed; it stops with the test.)
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `lenses/requirements/http.py` exposes `handle_requirements_get(*, workspace_root: Path, path: str, query: str, send_json: Callable[[int, dict[str, Any]], None], read_only: bool = False, deploy_enabled: bool = True) -> bool`.
- The `serve.py` hook is:

  ```python
          if path == "/api/requirements" or path.startswith("/api/requirements/"):
              from lenses.deploy_orchestrator.feature_flag import experimental_deploy_orchestration_enabled
              from lenses.requirements.http import handle_requirements_get

              if handle_requirements_get(
                  workspace_root=self.workspace_root,
                  path=path,
                  query=parsed.query or "",
                  send_json=self._send_json,
                  read_only=not client_may_run_shell_actions(self.client_address[0]),
                  deploy_enabled=experimental_deploy_orchestration_enabled(),
              ):
                  return
  ```

- `git diff --stat lenses/serve.py` shows insertions only, 14 lines or fewer.
- `http.py` stays under 120 lines.

**Named tests** in `tests/test_requirements_http.py`.

Handler level (a `send` capture, a workspace fixture using `use_file_check_validate(monkeypatch)` and `build_workspace(tmp_path / "ws")`):

- `test_other_paths_are_not_handled` — `/api/requirementsx`, `/api/deploy` and `/api/requirement` return `False` and send nothing.
- `test_list_returns_every_fixture_requirement` — `200`, `ok` true, keys equal `set(EXPECTED)`.
- `test_list_repo_filter_is_repeatable` — query `repo=beta` returns only beta keys; `repo=alpha&repo=beta` returns all.
- `test_record_by_encoded_and_plain_key` — `/api/requirements/alpha%3AM1E3` and `/api/requirements/alpha:M1E3` both return `200` with `key == "alpha:M1E3"`.
- `test_record_invalid_key_is_400` — `/api/requirements/M1E3` gives `400` and `error == "invalid_key"`.
- `test_record_unknown_is_404` — `/api/requirements/alpha:M9E9` gives `404` and `error == "requirement_not_found"`.
- `test_deeper_path_is_404_not_found` — `/api/requirements/alpha:M1E3/plan` gives `404` and `error == "not_found"`.
- `test_encoded_slash_cannot_escape` — `/api/requirements/..%2Falpha%3AM1E3` gives `400` `invalid_key`.
- `test_read_only_is_passed_through` — `read_only=True` gives `can_mutate is False` in both the list and a record.
- `test_builder_failure_is_500_without_the_message` — monkeypatch `lenses.requirements.http.build_requirements_list` to raise `RuntimeError("secret path /home/x")`: status `500`, `error == "read_model_failed"`, `detail == "RuntimeError"`, and `"secret"` is not in the JSON-encoded body.

Real server (the fixture pattern from `tests/test_bridge_api_http.py`, with `LensesHandler.workspace_root` set to the fixture workspace):

- `test_http_list_and_record_through_the_real_server` — `GET /api/requirements` is `200` with all fixture keys and `can_mutate` true (the client is loopback); `GET /api/requirements/beta%3AM1E1` is `200` with `phase == "build"` and a disabled next action; `GET /api/requirements/alpha%3AM9E9` is `404`.
- `test_http_existing_endpoint_still_served` — `GET /api/epic-spec-board?wbs_p=alpha/docs/requirements/WBS.md&repo=alpha` is still `200` (the hook did not shadow a neighbour).

**Expected red-first failure:** `ModuleNotFoundError: No module named 'lenses.requirements.http'`.

## Do

1. Write `tests/test_requirements_http.py` with every named test. Run the check command. Confirm it fails with the expected error and keep the output.
2. Create `lenses/requirements/http.py`. Import `build_requirements_list` and `build_requirement_record` at module level (a test patches one on this module).
3. Add the hook to `lenses/serve.py` exactly as written above, directly after the `/api/environments` GET hook block.
4. Run the check command until green, then the gate command.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_http.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh A06
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: A06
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
- If the real-server tests fail because `LensesHandler` needs another class attribute set, set it in the test fixture the way `tests/test_bridge_api_http.py` does; do not change `serve.py` beyond the hook.
- If the gate fails on scope or footprint, revert the extra edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
