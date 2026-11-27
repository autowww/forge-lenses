# D04 — Idempotency-Key check, fingerprint and answer store

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P4 — Ledger and guards (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: D03 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/approvals.py` lines 1 to 55 — `ActionRefused`: the shape a refusal has in this package. You write a sibling of it here; you do not import it and do not edit that file.
2. `lenses/requirements/ledger.py` — the style of this package for locks and file writes.
3. `tests/test_requirements_ledger.py` — the test style (plain functions, `tmp_path`).

### Contract excerpt

Every mutation carries an `Idempotency-Key` header. This module checks the key, fingerprints the request, and makes sure one key runs its action at most once.

- A key is 8 to 128 characters of `A-Z a-z 0-9 . _ : -`. A missing key (`None` or `""`) is `400 idempotency_key_required`, detail `This action needs an Idempotency-Key header.` Any other value that is not such a string is `400 invalid_idempotency_key`, detail `The Idempotency-Key header must be 8 to 128 letters, digits, dots, underscores, colons or hyphens.`
- The fingerprint is the SHA-256 hex digest of the canonical JSON of `[actor, path, body]` (`sort_keys=True`, `separators=(",", ":")`, `ensure_ascii=False`).
- The store is `<workspace>/.lenses-local/requirements-idempotency/<first two hex of h>/<h>.json`, where `h` is the SHA-256 hex digest of the key. The file holds `{"fingerprint", "status", "body", "created_at"}`. The key itself is never written to disk.
- A stored answer is replayed: same status, same body, action not run.
- The same key with another fingerprint is `422 idempotency_key_reused`, detail `This Idempotency-Key was already used for a different request.` Nothing runs.
- Answers with status 500 and above are not stored. An action that raises stores nothing.
- Two calls with the same key never run the action twice: the second waits for the first and replays it. The wait is a thread lock taken from a fixed set of 64 (chosen by the key's hash), held while the action runs, so memory does not grow with the number of keys.
- The store file is written to a temporary file in the same directory and moved into place with `os.replace`. A store file that cannot be read as that JSON object is treated as absent.

## Allowlist

- `lenses/requirements/idempotency.py` — new
- `tests/test_requirements_idempotency.py` — new

## Denylist

- Any file not in the allowlist, including every other file under `lenses/requirements/`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or deleting or loosening an existing assertion.
- An in-memory cache of answers. The disk is the only store, so a restarted server replays the same answers.
- A lock per key kept in a dict (unbounded growth). Use the fixed set.
- Importing from `approvals.py`, `ledger.py`, `record.py` or `http.py`. This module depends on nothing else in the package.
- HTTP code. Leaf D09 wires this in.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `lenses/requirements/idempotency.py` exposes:
  - `class IdempotencyRefused(Exception)` with `status: int`, `error: str`, `detail: str` and `as_body() -> dict[str, Any]` returning `{"ok": False, "error": …, "detail": …}`.
  - `check_key(value: Any) -> str` — returns the key, or raises `IdempotencyRefused` (the two `400` answers).
  - `fingerprint(actor: str, path: str, body: dict[str, Any]) -> str`.
  - `store_path(workspace_root: Path, key: str) -> Path`.
  - `run_once(workspace_root: Path, key: str, request_fingerprint: str, action: Callable[[], tuple[int, dict[str, Any]]], *, now: datetime | None = None) -> tuple[int, dict[str, Any], bool]` — `(status, body, replayed)`. Raises `IdempotencyRefused(422, …)` for a reused key. Raises `ValueError` when the action's body cannot be written as JSON; nothing is stored then.
- `created_at` is UTC, `YYYY-MM-DDTHH:MM:SSZ`.
- The file stays under 180 lines.

**Named tests** in `tests/test_requirements_idempotency.py`. The workspace root is `tmp_path`.

- `test_check_key_returns_a_good_key` — `abcd1234`, a 128-character key and `req:alpha.M1E3_plan-approve:0001` are returned unchanged.
- `test_a_missing_key_is_required` — `None` and `""`: `status == 400`, `error == "idempotency_key_required"`, the detail above.
- `test_a_malformed_key_is_invalid` — `short`, a 129-character key, `has space 1234`, `ключ-ключ-ключ`, `abcd1234\n` and the integer `12345678`: `status == 400`, `error == "invalid_idempotency_key"`, the detail above.
- `test_fingerprint_ignores_key_order_and_sees_every_part` — `{"a": 1, "b": 2}` and `{"b": 2, "a": 1}` give the same 64-character hex string; changing the actor, the path or one body value gives a different one.
- `test_first_call_runs_the_action_and_stores_the_answer` — `run_once` returns `(200, body, False)`; the action ran once; `store_path` exists, lies under `.lenses-local/requirements-idempotency/`, and holds `fingerprint`, `status == 200`, `body` and `created_at == "2026-11-27T10:00:00Z"` (pass `now`).
- `test_the_key_is_not_written_to_disk` — after a call with key `secret-key-000001`, no file name and no file content under `tmp_path` contains that string.
- `test_replay_returns_the_stored_answer_and_runs_nothing` — a second call with the same key and fingerprint and an action that raises `AssertionError` returns `(200, body, True)` with a body equal to the first.
- `test_a_refusal_below_500_is_replayed` — an action returning `(409, {"ok": False, "error": "stale_revision"})` is stored and replayed.
- `test_a_server_error_is_not_stored` — an action returning `(500, {...})` returns `(500, {...}, False)`, leaves no store file, and the next call runs its action.
- `test_an_action_that_raises_stores_nothing` — the exception propagates, no store file exists, and the next call runs its action.
- `test_a_body_that_is_not_json_is_an_error_and_is_not_stored` — an action returning `(200, {"x": object()})` raises `ValueError`; no store file.
- `test_the_same_key_for_another_request_is_refused` — after one stored answer, the same key with another fingerprint raises `IdempotencyRefused` with `status == 422`, `error == "idempotency_key_reused"`, the detail above, and its action is not called.
- `test_different_keys_keep_different_answers` — two keys, two bodies, each replayed as its own.
- `test_concurrent_calls_with_one_key_run_the_action_once` — eight threads call `run_once` with one key and one fingerprint; the action sleeps 0.05 seconds and counts its calls; the count is 1, exactly one result has `replayed is False`, seven have `True`, and all eight bodies are equal.
- `test_a_damaged_store_file_is_treated_as_absent` — write `not json` into the store file by hand; the next call runs its action, returns `replayed is False`, and the file now holds the answer. The same for a file holding `[1, 2]`.
- `test_there_is_no_memory_cache` — after a stored answer, delete the store file; the next call runs its action.

**Expected red-first failure:** `ModuleNotFoundError: No module named 'lenses.requirements.idempotency'`.

## Do

1. Write `tests/test_requirements_idempotency.py` with every named test. Run the check command. Confirm it fails with the expected error and keep the output.
2. Create `lenses/requirements/idempotency.py`. Check the key with `re.fullmatch` (a trailing newline must not pass).
3. Run the check command until green, then the gate command.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_idempotency.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh D04
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: D04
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
- If the concurrency test is flaky, the lock is wrong; fix the lock, do not lower the thread count or remove the sleep.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
