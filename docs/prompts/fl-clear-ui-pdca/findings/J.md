# Findings — P8 — Agents and release

Run: 2026-11-27, 2 commands, passed 4, failed 1.

- `systemctl --user is-active fl-clear-ui-fixture.service` → `active`
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/agents.browser.spec.ts --project=desktop-light` from `lenses-enterprise/` → passed 4, failed 1, 27.1s

| id | scenario | severity | status | class | fix commit | re-test |
|---|---|---|---|---|---|---|
| F-J-001 | J-S04 | major | fixed | product defect | 104ab24 | passed, 5 of 5, 15.3s |

## F-J-001

- Spec and test: `e2e/clear-ui/agents.browser.spec.ts` › `J-S04 linking removes the orphan from the list`
- Severity: major (an acceptance criterion fails)
- Expected: On `/agents`, click `Link orphan-run-1`. The dialog shows `Link orphan-run-1 to a requirement.` In the combobox `Requirement`, choose `Export requirement evidence`. Click `Link run`. The Runs section no longer shows `orphan-run-1`. The scenario forbids waiting out the 60 second poll and forbids a reload. The scenario is the acceptance text; this run does not treat it as wrong.
- Observed: The dialog text, the `Export requirement evidence` selection, and the `Link run` click all completed. `runsSection` then still contained `orphan-run-1` for the 10s timeout (14 resolves). Received string: `Runsorphan-run-1 run-orphan-run-1-1 pass alpha Link orphan-run-1`. The failure screenshot shows the dialog closed and the same row still listed, with the button `Link orphan-run-1`. J-S01, J-S02, J-S03, and J-S05 passed.
- Evidence: `lenses-enterprise/test-results/clear-ui/agents.browser-agents-and--cc4ab-es-the-orphan-from-the-list-desktop-light/test-failed-1.png`, `lenses-enterprise/test-results/clear-ui/agents.browser-agents-and--cc4ab-es-the-orphan-from-the-list-desktop-light/error-context.md`, and `lenses-enterprise/test-results/clear-ui/agents.browser-agents-and--cc4ab-es-the-orphan-from-the-list-desktop-light/trace.zip`
- Suspected area: `RunsView.confirmLink` in `lenses-enterprise/src/features/clear/agents/RunsView.tsx` posts `runs/link` and closes the dialog. It does not remove the run from the list. `AgentsProcessPage` renders `model.unlinked_runs`. `useAgentsProcess` refreshes that model on `AGENTS_PROCESS_POLL_MS` (60s) in `lenses-enterprise/src/features/clear/agents/useAgentsProcess.ts`.
- Re-test: passed, 2026-11-27. `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/agents.browser.spec.ts --project=desktop-light` from `lenses-enterprise/`: passed 5, failed 0, 15.3s. ✓ 4 [desktop-light] › e2e/clear-ui/agents.browser.spec.ts:146:3 › agents and release › J-S04 linking removes the orphan from the list (2.4s). No failure artifact under `lenses-enterprise/test-results/clear-ui`.
