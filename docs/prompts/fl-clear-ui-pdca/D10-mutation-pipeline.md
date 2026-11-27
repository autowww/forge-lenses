# D10 — Mutation pipeline and the evidence approval route

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P4 — Ledger and guards (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: D09 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/http.py` — the GET handler (119 lines). The POST handler mirrors its shape.
2. `lenses/requirements/idempotency.py` — `check_key`, `fingerprint`, `run_once`, `IdempotencyRefused` (`status`, `as_body()`), `store_path`.
3. `lenses/requirements/approvals.py` — `approve_evidence`, `ActionRefused` (`status`, `as_body()`).
4. `lenses/requirements/ledger.py` — `find_by_idempotency_key`, `read_events`, `ledger_path`.
5. `lenses/requirements/access.py` — `RepoAccess`, `AccessFor`, `open_access`, `resolve_access`.
6. `lenses/requirements/record.py` — `build_requirement_record(..., access_for=)`; `lenses/requirements/read_model.py` — `discover_repos`; `lenses/requirements/keys.py` — `split_key`, `make_key`.
7. `lenses/serve.py`: `_send_json` (line 1076), the GET hook for `/api/requirements` (line 1838, the model for building `access_for`), and in `do_POST` the block `if post_path.startswith("/api/environments"):` (about line 4094). Your hook goes directly before that block. `self._read_json_body(max_len=512_000)` returns `{}` for a body that is missing, too large or not a JSON object.
8. `tests/test_requirements_per_caller.py` — the policy, `_enforce`, `_caller`, and the real-server fixture with sessions. Copy the pattern; do not import from that file.

### Contract excerpt

`lenses/requirements/mutations.py` runs every `POST /api/requirements/...` through these steps. The first that fails answers; every answer is JSON `{"ok": false, "error": <code>, "detail": <sentence>, ...}` except the last.

| Step | Check | Answer |
|---|---|---|
| 0 | The path is not `/api/requirements` and does not start with `/api/requirements/` | return `False`, send nothing |
| 1 | The path is not `/api/requirements/<key>/<route>` for a known route | `404 not_found` — `No requirements resource exists at this path.` |
| 1 | `<key>` (URL-decoded) is not a requirement key | `400 invalid_key` — `Invalid requirement key '<key>'.` (the sentence the record uses) |
| 2 | `client_allowed` is false | `403 allowed_from_loopback_or_lenses_allow_actions` — `Actions are accepted from the computer that runs Lenses, or from anywhere when LENSES_ALLOW_ACTIONS is set.` |
| 3 | The repository is not discovered, or `access_for(repo).can_read` is false | `404 requirement_not_found` — `No requirements repository is named <repo>.` (identical for both cases) |
| 3 | `can_mutate` is false | `403 read_only` — `You have read-only access to this repository.` |
| 4 | Header value missing or empty | `400 idempotency_key_required` (from `check_key`) |
| 4 | Header value malformed | `400 invalid_idempotency_key` (from `check_key`) |
| 5 | The key is stored with another fingerprint | `422 idempotency_key_reused` (from `run_once`) |
| 5 | The key is stored with this fingerprint | the stored status and body, with the header `Idempotent-Replay: true` |
| 6 | The fresh record is an error | its status (`404 requirement_not_found`) and body |
| 6 | The ledger already has an event with this key | `200` with the fresh record, with the header `Idempotent-Replay: true`; the action is not run |
| 7 | The action refuses (`ActionRefused`) | its status and `as_body()` |
| 8 | — | `200` with the record built after the action |

- Steps 0 to 4 write nothing: no ledger, no idempotency store.
- Answers of steps 6 to 8 are stored under the key by `run_once` (they are its `action`).
- The fingerprint is `fingerprint(access.actor, canonical_path, body)`, where `canonical_path` is `/api/requirements/<repo>:<EPIC>/<route>` built from the split key, so `alpha%3AM1E7` and `alpha:m1e7` are one request.
- The actor of the event is `access.actor`.
- An unexpected exception anywhere after step 0 is `500 {"ok": false, "error": "mutation_failed", "detail": <exception type name>}`. The message stays on the server, and nothing is stored.
- One route in this leaf: `evidence/approve`. Its body is `{requirement_revision, plan_revision, run_id, commit}`; the route passes the four values as they are to `approve_evidence` (which answers `400 missing_revision` / `missing_evidence` for missing or non-string values) with `actor` and `idempotency_key`.
- Routes are a table `{route: function}`; P5 adds entries without touching the pipeline.

## Allowlist

- `lenses/requirements/mutations.py` — new
- `lenses/serve.py` — edit (`_send_json` gains one keyword; one new hook in `do_POST`)
- `tests/test_requirements_mutations.py` — new

## Denylist

- Any file not in the allowlist, including every other module in `lenses/requirements/`, the other test files, `tests/clear_ui_ws.py`, the fixture builder, anything under `lenses-enterprise/`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- Any edit in `lenses/serve.py` other than: the keyword `extra_headers: dict[str, str] | None = None` on `_send_json` (each pair sent with `send_header` before `end_headers`), and the new hook in `do_POST`.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or changing an existing test.
- A second route (`plan/approve` and the others are P5), or moving an Epic on the charge.
- Checking the idempotency key before the client and the repository (the order is the contract).
- Putting an exception's message in an answer.
- Full test suites, builds, servers started from the shell, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `mutations.py` exposes

  ```python
  def handle_requirements_post(
      *,
      workspace_root: Path,
      post_path: str,
      body: dict[str, Any],
      idempotency_key: str | None,
      access_for: AccessFor,
      client_allowed: bool,
      send_json: Callable[..., None],
      deploy_enabled: bool = True,
  ) -> bool:
  ```

  It calls `send_json(status, body)` and, for a replay, `send_json(status, body, extra_headers={"Idempotent-Replay": "true"})`. The file is under 220 lines.
- The hook in `do_POST` handles `post_path == "/api/requirements"` or `post_path.startswith("/api/requirements/")`: it builds `access_for` like the GET hook, reads the body with `self._read_json_body(max_len=512_000)`, and passes `idempotency_key=self.headers.get("Idempotency-Key")`, `client_allowed=client_may_run_shell_actions(self.client_address[0])` and `send_json=self._send_json`. It grows `serve.py` by less than 30 lines in total.
- Every existing test in the check command passes unchanged.

**Named tests** in `tests/test_requirements_mutations.py`.

Helpers: the fixture `ws` and the policy of `tests/test_requirements_per_caller.py` (`vera` viewer on both, `mel` and `kim` members of `alpha`, `kim` viewer of `beta`, `root` super admin), `_enforce`, `_caller`. `_post(ws, path, body, *, key="idem-key-0001", access_for=None, client_allowed=True)` calls the handler with `open_access()` when `access_for` is `None` and returns `(handled, status, body, headers)` from a `send` that records `(status, body, extra_headers or {})`; when nothing was sent, status and body are `None`. `_evidence(ws, key="alpha:M1E7")` returns the four body values from the record. `APPROVE = "/api/requirements/alpha:M1E7/evidence/approve"`. `_nothing_written(ws)` asserts that neither `ws/.lenses-local/requirements` nor `ws/.lenses-local/requirements-idempotency` exists.

Route and key:

- `test_other_paths_are_not_handled` — `/api/requirementsx/a/evidence/approve` and `/api/environments`: `handled is False`, nothing sent.
- `test_an_unknown_route_is_404` — `/api/requirements`, `/api/requirements/alpha:M1E7`, `.../alpha:M1E7/evidence`, `.../alpha:M1E7/evidence/approve/more`, `.../alpha:M1E7/plan/approve`: `404 not_found`; `_nothing_written`.
- `test_an_invalid_key_is_400` — `/api/requirements/M1E7/evidence/approve`: `400 invalid_key`.
- `test_the_key_may_be_percent_encoded_and_lower_case` — `/api/requirements/alpha%3Am1e7/evidence/approve`: `200`.

Client and repository:

- `test_a_client_that_may_not_act_is_refused_first` — `client_allowed=False`, key `gamma:M1E1`, `key=None`: `403 allowed_from_loopback_or_lenses_allow_actions`.
- `test_an_unknown_repository_is_404_before_the_key_is_checked` — `gamma:M1E1` with `key=None`: `404 requirement_not_found`.
- `test_an_unreadable_repository_is_answered_like_a_missing_one` — `mel` on `beta:M1E1`: the body equals the body for `gamma:M1E1` once `beta` is replaced by `gamma` in the detail; `_nothing_written`.
- `test_a_viewer_is_403_read_only` — `vera` on `APPROVE` with a valid body: `403`, `error == "read_only"`; `_nothing_written`.
- `test_no_session_is_404_when_access_is_enforced` — `_caller(ws, None)`: `404 requirement_not_found`.

Idempotency key:

- `test_a_missing_key_is_400` — `None` and `""`: `400 idempotency_key_required`; `_nothing_written`.
- `test_a_malformed_key_is_400` — `"short"` and `"has a space in it"`: `400 invalid_idempotency_key`; `_nothing_written`.

The action:

- `test_approving_evidence_answers_the_fresh_record` — `200`; `ok is True`; `phase == "release"`, `state == "release_ready"`; one approval, `kind == "evidence"`, `valid is True`, `actor == "local-dev@lenses.loopback"`; `headers == {}`; the ledger has one event of type `evidence.approved` whose `idempotency_key` is `idem-key-0001`; that key appears nowhere in `json.dumps(body)`.
- `test_the_actor_is_the_session_login` — as `mel`: the approval's actor is `mel`.
- `test_a_stale_revision_is_409_and_writes_no_event` — `plan_revision` of sixteen zeros: `409 stale_revision`, the body has `current`; the ledger file does not exist.
- `test_a_missing_field_is_400` — body `{}`: `400 missing_revision`; the body without `run_id`: `400 missing_evidence` (each with its own key).
- `test_an_action_that_is_not_available_is_409` — on `alpha:M1E3` with its own revisions and any non-empty `run_id` and `commit`: `409 action_not_available`, `next_action["id"] == "plan.approve"`.
- `test_an_unknown_requirement_of_a_known_repository_is_404` — `alpha:M9E9`: `404 requirement_not_found`.

Replay:

- `test_the_same_request_is_replayed_and_runs_once` — the second call has the status and body of the first and `headers == {"Idempotent-Replay": "true"}`; the ledger has one event.
- `test_a_replay_is_the_stored_answer_even_after_a_change` — after the first call, append a line to `alpha/openspec/changes/epic-m1e7/proposal.md`; the replay still says `release_ready`, while `build_requirement_record(ws, "alpha:M1E7")` says `in_review`.
- `test_the_same_key_with_another_body_is_422` — `422 idempotency_key_reused`; the ledger has one event.
- `test_the_same_key_from_another_actor_is_422` — first as `mel`, then as `root` with the same key and body.
- `test_the_same_key_for_another_requirement_is_422` — the same key and body on `alpha:M1E3`.
- `test_a_refusal_is_replayed_too` — `409 stale_revision` twice with one key: the second has the replay header and the same body.
- `test_a_new_key_after_the_approval_is_refused` — a second key with the same body: `409 action_not_available` with `next_action["id"] == "release"`; the ledger has one event.
- `test_the_ledger_is_the_last_word` — approve, delete the directory `ws/.lenses-local/requirements-idempotency`, post again with the same key: `200`, the replay header, `state == "release_ready"`, and the ledger still has one event.
- `test_a_second_approval_keeps_the_first_in_the_ledger` — approve (key one), append a line to the proposal, approve with fresh values (key two): `200`; the ledger file starts with the bytes it had after the first approval; the record's approvals are `[False, True]` by `valid`.

Failure:

- `test_an_unexpected_error_is_500_without_the_message_and_is_not_stored` — patch `lenses.requirements.mutations.build_requirement_record` to raise `RuntimeError("secret /home/x")`: `500`, `error == "mutation_failed"`, `detail == "RuntimeError"`, `"secret"` not in `json.dumps(body)`, and `store_path(ws, "idem-key-0001")` does not exist; after the patch is undone, the same key and body answer `200` with `headers == {}`.

Real server (a fixture like the one in `tests/test_requirements_per_caller.py`; `_http_post(port, path, body, *, key=None, sid=None, raw=None)` returns `(status, body, headers)` and sends `Content-Type: application/json`):

- `test_http_approve_then_replay` — `200`; the same request again is `200` with the response header `Idempotent-Replay` equal to `true`; `GET /api/requirements/alpha%3AM1E7` says `release_ready`.
- `test_http_without_the_header_is_400_and_writes_nothing` — `400 idempotency_key_required`; `_nothing_written`.
- `test_http_a_viewer_is_403` — policy enforced, session of `vera`: `403`, `read_only`.
- `test_http_no_session_is_404_when_enforced` — `404 requirement_not_found`.
- `test_http_a_member_approves_as_themselves` — session of `mel`: `200`, the approval's actor is `mel`.
- `test_http_an_unknown_route_is_404_json` — `POST /api/requirements/alpha%3AM1E7/nope` with a key: `404`, `error == "not_found"`.
- `test_http_a_body_that_is_not_json_is_400` — `raw=b"not json"` with a key: `400 missing_revision`.
- `test_http_the_list_is_still_served` — `GET /api/requirements` is `200`.

**Expected red-first failure:** `ModuleNotFoundError: No module named 'lenses.requirements.mutations'`.

## Do

1. Write `tests/test_requirements_mutations.py`. Run the check command. Confirm the expected red failure and keep the output.
2. Write `lenses/requirements/mutations.py`.
3. Add the keyword to `_send_json` and the hook to `do_POST` in `lenses/serve.py`.
4. Run the check command until green, then the gate command.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_mutations.py tests/test_requirements_http.py tests/test_requirements_per_caller.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh D10
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: D10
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
- If a named test cannot pass because a module outside the allowlist behaves differently from this leaf's description (for example `run_once` or `approve_evidence`), stop and report it as an open question with the output; do not edit that module and do not bend the test.
- If the real server answers a POST before your hook is reached (another block in `do_POST` takes the path, or an earlier check refuses it), report which block as an open question.
- If the check takes longer than 30 seconds, report the time; do not remove tests.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
