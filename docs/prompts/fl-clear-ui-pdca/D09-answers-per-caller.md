# D09 — The list and the record answer per caller

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P4 — Ledger and guards (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: D08 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/access.py` — all of it (80 lines): `RepoAccess`, `AccessFor`, `resolve_access`, `open_access`. You do not edit it.
2. `lenses/requirements/read_model.py` — `build_requirements_list` (the last function).
3. `lenses/requirements/record.py` — `build_requirement_record`.
4. `lenses/requirements/http.py` — all of it (111 lines).
5. `lenses/serve.py` lines 1836 to 1851 — the GET hook. It is the only place in that file you edit. `self._session_login()` (line 906) returns the login of the session cookie or `None`; `self.registry` and `self.client_address[0]` are what `resolve_access` needs.
6. `tests/test_requirements_access.py` lines 1 to 55 — a policy file that turns enforcement on, and `_enforce(ws)`.
7. `tests/test_requirements_http.py` lines 190 to 227 — the real-server fixture `requirements_http_server` and `_get_json`. `LensesHandler.session_manager.create_session("mel")` returns a session id; a request carries it as the header `Cookie: lenses_session=<id>`.

### Contract excerpt

Until now every caller saw every repository, and one flag (`read_only`) applied to all of them. From this leaf on, the list and the record answer for one caller:

- `build_requirements_list`, `build_requirement_record` and `handle_requirements_get` take `access_for: AccessFor | None = None`. When it is `None` they use `open_access(read_only)`, so every existing caller and test behaves as before.
- **List.** For each discovered repository, `access = access_for(name)` is asked once, before anything of the repository is read. A repository the caller cannot read is left out entirely: not in `repos`, no requirements, no entry in `errors`, also when `repo=` names it. Each `repos` row gains `can_mutate`. Each requirement of a repository is built with `read_only=not access.can_mutate`. Top-level `can_mutate` is true when at least one listed repository can be mutated.
- **Record.** A repository the caller cannot read is answered exactly as a repository that does not exist: `{"ok": False, "error": "requirement_not_found", "detail": "No requirements repository is named <repo>."}`, decided before the board is built. Otherwise `can_mutate` is `access.can_mutate` and the item is built with `read_only=not access.can_mutate`.
- **Errors.** `errors[].error` is the exception's type name only (`"RuntimeError"`), never its message. A message can carry a host path.
- **Server.** The GET hook passes `access_for` built from `resolve_access` with the handler's workspace root, registry, session login (read once per request) and client address. It no longer passes `read_only`.

A caller without a session on a workspace that enforces access reads no repository: the list is `200` with empty `repos`, `requirements` and `errors`, and `can_mutate` false.

## Allowlist

- `lenses/requirements/read_model.py` — edit
- `lenses/requirements/record.py` — edit
- `lenses/requirements/http.py` — edit
- `lenses/serve.py` — edit (the GET hook for `/api/requirements` only)
- `tests/test_requirements_list.py` — edit (one assertion, see Plan)
- `tests/test_requirements_per_caller.py` — new

## Denylist

- Any file not in the allowlist, including `access.py`, `approvals.py`, `phase.py`, the other test files, `tests/clear_ui_ws.py`, the fixture builder, anything under `lenses-enterprise/`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- Any edit in `lenses/serve.py` outside the hook that starts with `if path == "/api/requirements" or path.startswith("/api/requirements/"):`.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or changing or deleting an existing test, other than the one assertion named in Plan.
- A different answer, status or detail wording for an unreadable repository than for a missing one.
- POST routes (leaf D10).
- Full test suites, builds, servers started from the shell, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- The three functions have the new keyword and the behavior above; `read_only` stays as the fallback for `access_for=None`.
- In `tests/test_requirements_list.py`, the assertion `{"repo": "beta", "error": "RuntimeError: boom"}` becomes `{"repo": "beta", "error": "RuntimeError"}`. This is the one existing assertion that changes, by contract. Nothing else in that file changes.
- `read_model.py`, `record.py` and `http.py` grow by less than 25 lines each; the `serve.py` hook grows by less than 12 lines.
- Every other existing test in the check command passes unchanged.

**Named tests** in `tests/test_requirements_per_caller.py`.

The file has its own policy: `policy_enabled` and `bootstrap_completed` true, `super_admins: ["root"]`, `alpha` members `vera` (viewer), `mel` (member), `kim` (member); `beta` members `vera` (viewer), `kim` (viewer). `_enforce(ws)` writes it. `_caller(ws, login, ip="127.0.0.1")` returns `lambda repo: resolve_access(ws, {}, repo, session_login=login, client_ip=ip)`. An autouse fixture deletes `LENSES_ALLOW_ACTIONS` from the environment. `READ_ONLY = "You have read-only access to this repository."`

Builders (fixture `ws` as in the other requirement tests):

- `test_without_access_for_every_repository_is_open` — keys equal `set(EXPECTED)`; every `repos` row has `can_mutate is True`; top-level `can_mutate is True`.
- `test_read_only_without_access_for_marks_every_repository` — `read_only=True`: every row `can_mutate is False`, top-level false.
- `test_a_member_of_one_repository_sees_only_it` — `mel`: `repos` names are `["alpha"]`, every key starts with `alpha:`, the row and the top level have `can_mutate is True`.
- `test_a_viewer_sees_both_and_can_mutate_neither` — `vera`: both repositories, both rows `can_mutate is False`, top-level false, every item `needs_you is False`, and the item `alpha:M1E3` has `next_action["enabled"] is False` with `blocked_reason == READ_ONLY`.
- `test_access_is_decided_per_repository` — `kim`: rows `alpha` true and `beta` false, top-level true; `alpha:M1E3` has its next action enabled; every `beta:` item has `needs_you is False`.
- `test_a_super_admin_sees_and_mutates_everything` — `root`.
- `test_no_session_sees_nothing_when_access_is_enforced` — login `None`: `ok is True`, `repos == []`, `requirements == []`, `errors == []`, `can_mutate is False`.
- `test_a_remote_client_reads_and_cannot_mutate` — `mel` from `10.0.0.5`: sees `alpha`, row `can_mutate is False`.
- `test_an_unreadable_repository_is_never_built` — patch `lenses.requirements.read_model.build_epic_spec_board_payload` so it raises `RuntimeError("boom")` for `repo_hint == "beta"` and calls the original otherwise; for `mel`: `errors == []` and the alpha keys are all there.
- `test_the_repo_filter_cannot_reach_an_unreadable_repository` — `mel` with `repo_filter=["beta"]`: `repos == []`, `requirements == []`, `errors == []`.
- `test_errors_carry_the_type_name_only` — the same patch raising `RuntimeError("secret /home/x")`, no `access_for`: `errors == [{"repo": "beta", "error": "RuntimeError"}]` and `"secret"` is not in `json.dumps(payload)`.
- `test_the_record_of_an_unreadable_repository_is_a_missing_one` — for `mel`: the record of `beta:M1E1` is `{"ok": False, "error": "requirement_not_found", "detail": "No requirements repository is named beta."}`, and the record of `gamma:M1E1` is the same dict with `gamma` in the detail.
- `test_an_unreadable_record_is_decided_before_the_board` — patch `lenses.requirements.record.build_epic_spec_board_payload` to raise; the record of `beta:M1E1` for `mel` is still that dict.
- `test_the_record_can_mutate_is_per_caller` — `alpha:M1E3`: for `vera` `can_mutate is False`, next action disabled with `READ_ONLY`; for `mel` `can_mutate is True`, next action enabled.
- `test_the_record_without_access_for_is_open`.

Handler function (a `send` that records `(code, body)`):

- `test_the_handler_passes_access_through` — `access_for` of `mel`: the list has only `alpha`; `/api/requirements/beta:M1E1` is `404` with `error == "requirement_not_found"`; `/api/requirements/alpha:M1E3` is `200`.

Real server (a fixture like `requirements_http_server` that also returns the workspace and the handler class; `_get(port, path, sid=None)` sends the cookie when `sid` is given):

- `test_http_an_open_workspace_is_unchanged` — no policy file: every key, top-level and every row `can_mutate is True`.
- `test_http_no_session_sees_nothing_when_enforced` — policy written: list `200` with empty `repos` and `requirements`; `/api/requirements/alpha%3AM1E3` is `404`.
- `test_http_a_member_sees_one_repository` — session for `mel`: only `alpha`; `beta%3AM1E1` is `404`, and its body equals the body of `gamma%3AM1E1` once `beta` is replaced by `gamma` in the detail.
- `test_http_a_viewer_reads_and_cannot_mutate` — session for `vera`: both repositories, top-level `can_mutate is False`, the record of `alpha%3AM1E3` has `can_mutate is False`.
- `test_http_an_unknown_session_cookie_is_no_session` — cookie `lenses_session=not-a-session`: empty `repos`.

**Expected red-first failure:** `TypeError: build_requirements_list() got an unexpected keyword argument 'access_for'` (and the same for the record and the handler); the two tests without `access_for` fail on `KeyError: 'can_mutate'` for a `repos` row.

## Do

1. Write `tests/test_requirements_per_caller.py`. Run the check command. Confirm the expected red failures and keep the output.
2. Change `build_requirements_list`, then `build_requirement_record`, then `handle_requirements_get`, then the hook in `serve.py`.
3. Change the one assertion in `tests/test_requirements_list.py`.
4. Run the check command until green, then the gate command.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_per_caller.py tests/test_requirements_list.py tests/test_requirements_record.py tests/test_requirements_http.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh D09
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: D09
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
- If an existing test other than the named assertion fails, the default (`access_for=None`) no longer behaves as before; restore it, do not edit that test.
- If the session cookie is not accepted by the real server, read `lenses/serve_rbac.py` `session_login` and `lenses/auth_session.py` `SessionManager` to see what a valid session needs, and build it in the test. If it cannot be built without editing product code, report it as an open question and leave the five real-server tests out of the green claim.
- If the gate's test-weakening check flags the changed assertion, report its output; do not work around it.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
