# D05 — Role guard: what one caller may do in one repository

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P4 — Ledger and guards (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: D04 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/serve_rbac.py` lines 1 to 110 — `project_access_bundle` (the keys `can_read_project` and `can_write_project`) and `LOCAL_LOOPBACK_FACILITATOR_LOGIN`.
2. `lenses/access_policy.py` lines 1 to 31, 116 to 123 and 140 to 265 — where the policy file lives (`<workspace>/.lenses-local/lenses-access.json`), when it is enforced, and how a role is resolved.
3. `lenses/shell_actions.py` lines 1 to 25 — `_is_loopback_client` and `client_may_run_shell_actions`.
4. `tests/clear_ui_ws.py` — `build_workspace` (it creates the repositories `alpha` and `beta`).

You edit none of these.

### Contract excerpt

`lenses/requirements/access.py` answers one question per repository for one caller:

| Field | Meaning |
|---|---|
| `can_read` | `project_access_bundle(...)["can_read_project"]` |
| `can_mutate` | `can_read`, and the client passes `client_may_run_shell_actions`, and the bundle's `can_write_project` |
| `reason` | empty when `can_mutate`; else `allowed_from_loopback_or_lenses_allow_actions` when the client does not pass `client_may_run_shell_actions`; else `read_only` |
| `actor` | the session login, trimmed, when there is one; else `local-dev@lenses.loopback` for a loopback client of a workspace whose policy is not enforced; else `anonymous` |

- A repository name that is not a direct, non-hidden child directory of the workspace cannot be read. `project_access_bundle` already answers that way; this module adds no path handling of its own.
- The module decides nothing by itself: every answer comes from the three existing functions. It is the one place the requirements package asks them.

A policy file that enforces access, for the tests:

```json
{
  "version": 1,
  "policy_enabled": true,
  "bootstrap_completed": true,
  "super_admins": ["root"],
  "projects": {
    "alpha": {"members": {"vera": {"role": "viewer"}, "mel": {"role": "member"}}},
    "beta": {"members": {"vera": {"role": "viewer"}}}
  }
}
```

## Allowlist

- `lenses/requirements/access.py` — new
- `tests/test_requirements_access.py` — new

## Denylist

- Any file not in the allowlist, including `lenses/serve_rbac.py`, `lenses/access_policy.py`, `lenses/shell_actions.py`, `lenses/serve.py`, every other file under `lenses/requirements/`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or deleting or loosening an existing assertion.
- A second definition of "loopback", of a role, or of "writable". Import the existing ones (`_is_loopback_client` is imported from `lenses.shell_actions` although its name is private: it is the server's one definition).
- Monkeypatching `project_access_bundle`, `client_may_run_shell_actions` or the policy loader in the tests. The tests write a real policy file and set or unset the real environment variable, so they prove the wiring.
- Wiring into the list, the record or HTTP (leaves D09 and D10).
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `lenses/requirements/access.py` exposes:
  - `@dataclass(frozen=True) class RepoAccess` with `can_read: bool`, `can_mutate: bool`, `reason: str`, `actor: str`.
  - `AccessFor = Callable[[str], RepoAccess]`.
  - `resolve_access(workspace_root: Path, registry: dict[str, Any] | None, repo: str, *, session_login: str | None, client_ip: str) -> RepoAccess`.
  - `open_access(read_only: bool = False, actor: str = "local-dev@lenses.loopback") -> AccessFor` — for callers with no request (tests, scripts): every name is readable; `can_mutate` is `not read_only`; `reason` is `read_only` or empty.
- The constants `ANONYMOUS = "anonymous"`, `REASON_CLIENT = "allowed_from_loopback_or_lenses_allow_actions"` and `REASON_READ_ONLY = "read_only"` are module-level names.
- The file stays under 100 lines.

**Named tests** in `tests/test_requirements_access.py`. Use a fixture `ws` that returns `build_workspace(tmp_path / "ws")`, and a second fixture that removes `LENSES_ALLOW_ACTIONS` from the environment (`monkeypatch.delenv(..., raising=False)`) for every test. A helper `_enforce(ws)` writes the policy file above.

Without a policy file:

- `test_loopback_caller_of_an_open_workspace_can_mutate` — `alpha`, `session_login=None`, `client_ip="127.0.0.1"`: `RepoAccess(True, True, "", "local-dev@lenses.loopback")`.
- `test_other_loopback_addresses` — `::1` and `::ffff:127.0.0.1` give the same.
- `test_remote_client_cannot_mutate_without_the_switch` — `10.0.0.5`: `can_read` true, `can_mutate` false, `reason == REASON_CLIENT`, `actor == "anonymous"`.
- `test_remote_client_with_the_switch_can_mutate` — with `LENSES_ALLOW_ACTIONS=1`: `can_mutate` true, `reason == ""`, `actor == "anonymous"`.
- `test_names_that_are_not_repositories_cannot_be_read` — `nosuch`, `../alpha`, `alpha/docs`, `.lenses-local` and `""`: `can_read` false and `can_mutate` false.
- `test_a_repository_that_cannot_be_written_is_read_only` — `chmod 0o555` on `ws / "alpha"` (restore `0o755` in a `finally`): `can_read` true, `can_mutate` false, `reason == REASON_READ_ONLY`.
- `test_the_client_reason_comes_first` — the same unwritable repository from `10.0.0.5`: `reason == REASON_CLIENT`.
- `test_a_session_login_is_the_actor` — `session_login="  ada  "` on an open workspace: `actor == "ada"`.

With the policy file:

- `test_no_session_cannot_read_when_access_is_enforced` — `alpha`, no session, loopback: `can_read` false, `can_mutate` false, `actor == "anonymous"`.
- `test_a_viewer_reads_and_cannot_mutate` — `vera` on `alpha`: `can_read` true, `can_mutate` false, `reason == REASON_READ_ONLY`, `actor == "vera"`.
- `test_a_member_can_mutate` — `mel` on `alpha`: `RepoAccess(True, True, "", "mel")`.
- `test_a_member_of_one_repository_cannot_read_another` — `mel` on `beta`: `can_read` false, `can_mutate` false.
- `test_a_login_outside_the_policy_cannot_read` — `eve` on `alpha`: `can_read` false.
- `test_a_super_admin_can_mutate_everywhere` — `root` on `alpha` and on `beta`: `can_mutate` true.
- `test_a_member_from_a_remote_client_needs_the_switch` — `mel` on `alpha` from `10.0.0.5`: `can_mutate` false with `REASON_CLIENT`; with `LENSES_ALLOW_ACTIONS=1`: `can_mutate` true.

And:

- `test_open_access` — `open_access()("anything")` is `RepoAccess(True, True, "", "local-dev@lenses.loopback")`; `open_access(read_only=True)("alpha")` is `RepoAccess(True, False, "read_only", "local-dev@lenses.loopback")`; `open_access(actor="ada")("alpha").actor == "ada"`.

**Expected red-first failure:** `ModuleNotFoundError: No module named 'lenses.requirements.access'`.

## Do

1. Write `tests/test_requirements_access.py` with every named test. Run the check command. Confirm it fails with the expected error and keep the output.
2. Create `lenses/requirements/access.py`. Pass the trimmed session login (or `None` when it is empty) to `project_access_bundle`, and `registry or {}`.
3. Run the check command until green, then the gate command.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_access.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh D05
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: D05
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
- If a named test cannot pass because one of the three existing functions answers differently from what this leaf says (for example for a role or for a name), stop and report the function, the input and its answer as an open question. Do not work around it in `access.py` and do not change the expectation.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
