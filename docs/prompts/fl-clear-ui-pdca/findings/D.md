# Findings — P4 — Ledger and guards

Run: 2026-11-27, 2 commands, passed 43, failed 1.

| id | scenario | severity | status | class | fix commit | re-test |
|---|---|---|---|---|---|---|
| F-D-001 | D-S22 | major | closed | product defect | `70dac46` | passed |
| F-D-002 | (Fable's read of D10) | minor | closed | product defect | `597ad78` | unit test only |
| F-D-003 | (security review, G4) | major | closed | product defect | `b4d09b1` | unit test only |

Re-test: 2026-11-27, 2 commands, passed 44, failed 0.

## F-D-001

- Spec and test: `e2e/clear-ui/ledger-guards.api.spec.ts` › `D-S22 requests at once with different keys approve once`
- Severity: major (an acceptance criterion fails)
- Expected: five concurrent `POST /api/requirements/alpha:M1E7/evidence/approve` calls, same body and five different idempotency keys, yield exactly one `200`. The other four are `409` with `error` `action_not_available`. The ledger has one event.
- Observed: `expect(received).toHaveLength(expected)` at the filter for status `200`. Expected length `1`, received length `3`. Received array: three entries, each `{"body": [Object], "headers": [Object], "status": 200}`. The response bodies and headers were not expanded in the output. The assertions for four `409` `action_not_available` responses and for one ledger event did not run.
- Evidence: `lenses-enterprise/test-results/clear-ui/ledger-guards.api-ledger-a-0f5f8-different-keys-approve-once-api/error-context.md` (and `trace.zip` in that directory), printed by the ledger-guards run. The following read-model command uses the same Playwright output directory, so those files may no longer be on disk. The values above are what that command printed.
- Suspected area: `lenses/requirements/mutations.py` (`evidence/approve`) together with the `action_not_available` check in `lenses/requirements/approvals.py`, when several different idempotency keys are in flight.
- Triage (Fable): product defect. Each request built the record, checked the next action and appended, with nothing holding the three together, so requests that arrived together were all checked against the record from before any append. Reproduced below HTTP with five threads (`[200, 200, 200, 409, 409]`). Fix: the record read, the ledger check for the key, the action and the record after it run under one lock per requirement (`_decision_lock` in `mutations.py`). Unit test `test_requests_at_once_with_different_keys_approve_once`.
- Re-test: passed, 2026-11-27, ✓  22 [api] › e2e/clear-ui/ledger-guards.api.spec.ts:808:3 › ledger and guards › D-S22 requests at once with different keys approve once (181ms)

## F-D-002

- Raised by: Fable, reading `lenses/requirements/mutations.py` after D10. No scenario fails for it.
- Severity: minor
- Expected: one request gets one answer.
- Observed: the handler sent the answer inside its `try`. When sending failed (the client closed the connection), the `except` sent a `500` as well. Reproduced with a `send` that raises: it was called with `200` and then `500`.
- Fix: the answer is worked out first and sent once, outside the `try`. Unit test `test_an_answer_is_sent_once_even_when_sending_fails`.
- Re-test: not reproducible through Playwright's request context (it does not close a connection mid-answer). The unit test is the evidence; T4 re-runs the spec file to show nothing else moved.

## F-D-003

- Raised by: Fable, security review for gate G4. No scenario fails for it: the fixture client is always the loopback client.
- Severity: major (a decision could be recorded without a name)
- Expected: every approval in the ledger names the person who made it.
- Observed: a remote client let in by `LENSES_ALLOW_ACTIONS`, on a workspace whose access policy is not enforced, with no session, had `can_mutate` true and the actor `anonymous`. The pipeline answered `200` and wrote `actor: "anonymous"`. Reproduced in a unit test.
- Fix: `resolve_access` gives `can_mutate` false and the reason `sign_in_required` to a caller without a name; the pipeline answers `403 sign_in_required`. The list and the record show such a caller the repository as read-only. One existing assertion in `tests/test_requirements_access.py` changed with the rule (it had pinned the old behavior). Unit tests `test_a_remote_client_without_a_name_cannot_mutate_even_with_the_switch`, `test_a_signed_in_remote_client_with_the_switch_can_mutate`, `test_a_caller_without_a_name_is_403_sign_in_required`.
- Re-test: not reachable from the fixture (loopback only). The unit tests are the evidence.
