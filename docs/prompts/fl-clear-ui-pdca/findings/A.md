# Findings — P1 — Read model

Run: 2026-11-26, 1 command, passed 20, failed 0, duration 8.2s. Round 2: 2026-11-26, 1 command, passed 21, failed 0, duration 8.3s.

Command: `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/read-model.api.spec.ts --project=api` (from `lenses-enterprise/`).

| id | scenario | severity | status | class | fix commit | re-test |
|---|---|---|---|---|---|---|
| F-A-001 | A-X01 | minor | closed | product | 3ed9903 | round 2: 21 passed |

## F-A-001

- Raised by: Fable, reading a live record after the T2 run (no scenario covered it; A-S14 checks error bodies only).
- Spec and test: none in round 1. Round 2 adds `e2e/clear-ui/read-model.api.spec.ts` › `A-X01 no response body contains a host path`.
- Severity: minor (no task fails; a host path reaches a client that may be a read-only LAN client)
- Expected: a requirements response names files relative to the workspace. No absolute host path appears in the list or in a record.
- Observed: `GET /api/requirements/alpha%3AM1E6` returned `run.request_path` as `/tmp/fl-clear-ui-1KvUFL/ws/.lenses-local/epic-runs/epic-m1e6/workcell-request.json`.
- Evidence: response body of `curl -sS http://127.0.0.1:17561/api/requirements/alpha%3AM1E6`, 2026-11-26.
- Suspected area: `lenses/requirements/read_model.py` `run_summary`.
- Fix: `request_path` is now workspace-relative (`.lenses-local/epic-runs/<slug>/workcell-request.json`). Unit tests: `tests/test_requirements_list.py` `test_no_host_path_in_the_list_or_a_record` and one assertion in `test_run_summary_verdicts`.
- Re-test: 2026-11-26, `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/read-model.api.spec.ts --project=api` (from `lenses-enterprise/`), passed 21, failed 0, duration 8.3s. A-X01 passed.
