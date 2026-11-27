# Findings — P5 — Actions

Run: 2026-11-27, 2 commands, passed 28, failed 8.

- `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/actions.api.spec.ts --project=api` → passed 9, failed 4, 8.8s
- `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/ledger-guards.api.spec.ts --project=api` → passed 19, failed 4, 13.7s

| id | scenario | severity | status | class | fix commit | re-test |
|---|---|---|---|---|---|---|
| F-E-001 | E-S03 | major | fixed | fixture defect | 3432bd0 | passed |
| F-E-002 | E-S06 | major | fixed | fixture defect | 3432bd0 | passed |
| F-E-003 | E-S08 | major | fixed | fixture defect | 3432bd0 | passed |
| F-E-004 | E-S11 | major | fixed | fixture defect | 3432bd0 | passed |
| F-E-005 | D-S02 | major | fixed | fixture defect | 3432bd0 | passed |
| F-E-006 | D-S16 | major | fixed | spec defect | edce306 | passed |
| F-E-007 | D-S19 | major | fixed | fixture defect | 3432bd0 | passed |
| F-E-008 | D-S23 | blocker | fixed | fixture defect | 3432bd0 | passed |

## F-E-001

- Spec and test: `e2e/clear-ui/actions.api.spec.ts` › `E-S03 the same create is answered once`
- Severity: major (an acceptance criterion fails)
- Expected: both `POST /api/requirements` calls with E-S01's body and one idempotency key are `200` with `key` `alpha:M1E9`. The second response header `idempotent-replay` is `true`. The ledger has one `requirement.created` event.
- Observed: both responses were `200`. The first body's `key` was `alpha:M1E11`, not `alpha:M1E9`. The replay header and the ledger length were not asserted. E-S01, earlier in the same file, passed and created `alpha:M1E9` and `alpha:M1E10`. `test.beforeEach` calls `resetRequirementsState()`.
- Evidence: `lenses-enterprise/test-results/clear-ui/actions.api-actions-E-S03-the-same-create-is-answered-once-api/error-context.md` and `trace.zip`, printed by the actions run. Those files were not on disk when this findings file was written. The values above are what that command printed.
- Suspected area: helper gap in `resetRequirementsState` (`lenses-enterprise/e2e/clear-ui/helpers.ts`). It restores only `editFixtureFile` backups and deletes `.lenses-local/requirements` and `.lenses-local/requirements-idempotency`. A create writes the next Epic into the repository (see F-E-007: `docs/requirements/WBS.md` stayed modified), so the next id keeps climbing. The scenario is still the right contract on a reset workspace.
- Re-test: passed, 2026-11-27. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/actions.api.spec.ts --project=api` from `lenses-enterprise/`: passed 13, failed 0, 7.7s. ✓ 3 [api] › e2e/clear-ui/actions.api.spec.ts:185:3 › actions › E-S03 the same create is answered once (235ms). No failure artifact.

## F-E-002

- Spec and test: `e2e/clear-ui/actions.api.spec.ts` › `E-S06 assigning an agent`
- Severity: major (an acceptance criterion fails)
- Expected: `POST /api/requirements/alpha:M1E4/assign` with that requirement's revisions is `200`, `column` `apply`, `state` `running`, `next_action.id` `run.follow`, and `run.run_id` `run-epic-m1e4-1`.
- Observed: status `409`. The response body was not printed. The column, state, next action, run id, and ledger assertions did not run. The fixture fact for this scenario is that `alpha` is clean. E-S04, earlier in the same file, passed and writes `forge/charge.md` and `openspec/changes/epic-m1e1/` (see F-E-007). E-S07 shows a dirty repository's assign is `409`.
- Evidence: `lenses-enterprise/test-results/clear-ui/actions.api-actions-E-S06-assigning-an-agent-api/error-context.md` and `trace.zip`, printed by the actions run. Those files were not on disk when this findings file was written. The values above are what that command printed.
- Suspected area: same helper gap as F-E-001. `resetRequirementsState` does not put `alpha` back to the clean tree the scenario assigns from. The scenario is still the right contract on a reset workspace.
- Re-test: passed, 2026-11-27. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/actions.api.spec.ts --project=api` from `lenses-enterprise/`: passed 13, failed 0, 7.7s. ✓ 6 [api] › e2e/clear-ui/actions.api.spec.ts:236:3 › actions › E-S06 assigning an agent (465ms). No failure artifact.

## F-E-003

- Spec and test: `e2e/clear-ui/actions.api.spec.ts` › `E-S08 requesting a fix keeps the failed result`
- Severity: major (an acceptance criterion fails)
- Expected: `POST /api/requirements/alpha:M1E6/fix` with that requirement's revisions is `200`, `state` `running`, and `run.run_id` `run-epic-m1e6-2`, and the previous result bytes are kept.
- Observed: status `409`. The response body was not printed. The state, run id, previous-result, and ledger assertions did not run. The result file was read before the POST; that read did not fail.
- Evidence: `lenses-enterprise/test-results/clear-ui/actions.api-actions-E-S08--f5a7f-fix-keeps-the-failed-result-api/error-context.md` and `trace.zip`, printed by the actions run. Those files were not on disk when this findings file was written. The values above are what that command printed.
- Suspected area: same helper gap as F-E-001. The actions file had already mutated `alpha` (F-E-007) and `resetRequirementsState` does not restore those files, so this POST did not run against the reset `blocked` Epic the scenario names. The scenario is still the right contract on a reset workspace.
- Re-test: passed, 2026-11-27. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/actions.api.spec.ts --project=api` from `lenses-enterprise/`: passed 13, failed 0, 7.7s. ✓ 8 [api] › e2e/clear-ui/actions.api.spec.ts:269:3 › actions › E-S08 requesting a fix keeps the failed result (322ms). No failure artifact.

## F-E-004

- Spec and test: `e2e/clear-ui/actions.api.spec.ts` › `E-S11 a link is refused when the run does not belong here`
- Severity: major (an acceptance criterion fails)
- Expected: `POST …/runs/link` on `alpha:M1E1` with `{run_slug: "orphan-run-1"}` is `409` `requirement_has_no_change`. The four earlier refusals in this test (`run_repo_mismatch`, `run_not_found`, `invalid_run`, `requirement_has_run`) and the empty `run.linked` ledgers are also required.
- Observed: the failure is the `alpha:M1E1` case. Status was `409`. `error` was `run_already_linked`, not `requirement_has_no_change`. The four earlier refusals in this test had already passed. The ledger assertion did not run. E-S04, earlier in the same file, creates change `epic-m1e1` on `alpha:M1E1`. E-S10, also earlier, links `orphan-run-1` onto `alpha:M1E3` and passed.
- Evidence: `lenses-enterprise/test-results/clear-ui/actions.api-actions-E-S11--6cbc0-he-run-does-not-belong-here-api/error-context.md` and `trace.zip`, printed by the actions run. Those files were not on disk when this findings file was written. The values above are what that command printed.
- Suspected area: same helper gap as F-E-001. On a reset workspace `alpha:M1E1` has no change folder and `orphan-run-1` is unlinked. Those writes survived `resetRequirementsState`, so this case did not exercise `requirement_has_no_change`. The scenario is still the right contract on a reset workspace. A clean run would still be needed if the server checks "already linked" before "no change".
- Re-test: passed, 2026-11-27. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/actions.api.spec.ts --project=api` from `lenses-enterprise/`: passed 13, failed 0, 7.7s. ✓ 11 [api] › e2e/clear-ui/actions.api.spec.ts:328:3 › actions › E-S11 a link is refused when the run does not belong here (363ms). No failure artifact.

## F-E-005

- Spec and test: `e2e/clear-ui/ledger-guards.api.spec.ts` › `D-S02 the list and the record agree after an approval`
- Severity: major (an acceptance criterion fails)
- Expected: after approving `alpha:M1E7`, the list keys equal the oracle: `alpha:M1E1` through `alpha:M1E8`, then `beta:M1E1`, `beta:M1E2`, `beta:M1E3`.
- Observed: the approval returned `200` and the list returned `200`. The list keys were the oracle plus `alpha:M1E9`, `alpha:M1E10`, and `alpha:M1E11`. The record comparison did not run. Those three keys are the creates from E-S01 (`M1E9`, `M1E10`) and E-S03 (`M1E11`).
- Evidence: `lenses-enterprise/test-results/clear-ui/ledger-guards.api-ledger-a-943e9-ord-agree-after-an-approval-api/error-context.md` and `trace.zip`, printed by the ledger-guards run. Those files were not on disk when this findings file was written. The values above are what that command printed.
- Suspected area: same helper gap as F-E-001. The actions spec's `afterAll` calls `resetRequirementsState()`, and this spec calls it in `beforeEach`, and the created Epics were still listed. The previous stage does not still pass.
- Re-test: passed, 2026-11-27. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/ledger-guards.api.spec.ts --project=api` from `lenses-enterprise/`: passed 22, failed 1, 10.7s. ✓ 2 [api] › e2e/clear-ui/ledger-guards.api.spec.ts:294:3 › ledger and guards › D-S02 the list and the record agree after an approval (381ms). No failure artifact for this test.

## F-E-006

- Spec and test: `e2e/clear-ui/ledger-guards.api.spec.ts` › `D-S16 routes and keys are refused`
- Severity: major (an acceptance criterion fails)
- Expected: `POST /api/requirements` with JSON `{}`, `Content-Type: application/json`, and an `Idempotency-Key` is `404` `not_found`. The same is required for the three other paths in that loop. The response text must not contain the workspace path.
- Observed: the first path, `/api/requirements`, was `400`, not `404`. The `not_found` assertion, the other three paths, the invalid-key case, and the path-leak checks did not run. The error code was not printed. This does not depend on leftover Epics: P5 adds `POST /api/requirements`, and E-S02 requires a create to be checked before it is stored (`400`, including a body of `{repo: "alpha"}`). D-S16 still requires that same path to be `404` `not_found`. The two contracts disagree. The scenario was not changed.
- Evidence: `lenses-enterprise/test-results/clear-ui/ledger-guards.api-ledger-a-475b2-routes-and-keys-are-refused-api/error-context.md` and `trace.zip`, printed by the ledger-guards run. Those files were not on disk when this findings file was written. The values above are what that command printed.
- Suspected area: the new `POST /api/requirements` handler. D-S16's first path is the route P5 added. Classify as a spec conflict or as a product defect; the run only shows status `400` for `{}`.
- Re-test: failed, 2026-11-27. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/ledger-guards.api.spec.ts --project=api` from `lenses-enterprise/`: passed 22, failed 1, 10.7s. The corrected `POST /api/requirements` with `{}` assertion (`400` `missing_repository`) passed, and `POST /api/requirements/alpha%3AM1E7` with `{}` completed its `404` `not_found` checks (the failure names the next path). `POST /api/requirements/alpha%3AM1E7/plan/approve` with `{}` was `400`, expected `404`. The error code was not printed. The third loop path, the invalid-key case, the escape case, and the path-leak checks did not run. Evidence: `lenses-enterprise/test-results/clear-ui/ledger-guards.api-ledger-a-475b2-routes-and-keys-are-refused-api/error-context.md` and `lenses-enterprise/test-results/clear-ui/ledger-guards.api-ledger-a-475b2-routes-and-keys-are-refused-api/trace.zip`.
- Re-test: passed, 2026-11-27, after the assertion was corrected. `plan/approve` is a route, so `{}` is `400` `missing_revision`. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/ledger-guards.api.spec.ts --project=api -g "D-S16"` from `lenses-enterprise/`: 1 passed in 1.2s.

## F-E-007

- Spec and test: `e2e/clear-ui/ledger-guards.api.spec.ts` › `D-S19 reading writes nothing`
- Severity: major (an acceptance criterion fails)
- Expected: after `resetRequirementsState()` and a GET of the list plus each oracle record, no requirements state directory exists and `alpha` porcelain is `""`.
- Observed: `requirementsStateExists()` was false. `alpha` porcelain was:

```
M docs/requirements/WBS.md
 M forge/charge.md
?? openspec/changes/epic-m1e1/
```

  The test's own requests are GETs. Those three paths match the actions spec: creates change `docs/requirements/WBS.md` (F-E-001, F-E-005), and E-S04's plan request and approval add `openspec/changes/epic-m1e1/` and modify `forge/charge.md`.
- Evidence: `lenses-enterprise/test-results/clear-ui/ledger-guards.api-ledger-a-6770a--S19-reading-writes-nothing-api/error-context.md` and `trace.zip`, printed by the ledger-guards run. Those files were not on disk when this findings file was written. The values above are what that command printed.
- Suspected area: helper gap in `resetRequirementsState`. It does not restore workspace files the product wrote, and it does not remove an untracked change folder. The comment on that function says it puts the fixture workspace back as the service built it. The GETs are not shown to be the writer. The previous stage does not still pass.
- Re-test: passed, 2026-11-27. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/ledger-guards.api.spec.ts --project=api` from `lenses-enterprise/`: passed 22, failed 1, 10.7s. ✓ 19 [api] › e2e/clear-ui/ledger-guards.api.spec.ts:770:3 › ledger and guards › D-S19 reading writes nothing (801ms). No failure artifact for this test.

## F-E-008

- Spec and test: `e2e/clear-ui/ledger-guards.api.spec.ts` › `D-S23 the reset restores the oracle`
- Severity: blocker (an invariant is violated)
- Expected: `resetRequirementsState()` restores the oracle keys (`alpha:M1E1` through `alpha:M1E8`, then `beta:M1E1`, `beta:M1E2`, `beta:M1E3`), each oracle row, no requirements state directory, and empty `alpha` porcelain.
- Observed: the list was `200` and its keys were the oracle plus `alpha:M1E9`, `alpha:M1E10`, and `alpha:M1E11`. The per-row oracle check, the state-directory check, and the porcelain check did not run. The same three extra keys are the creates from this stage's actions run.
- Evidence: `lenses-enterprise/test-results/clear-ui/ledger-guards.api-ledger-a-fbe57-e-reset-restores-the-oracle-api/error-context.md` and `trace.zip`, printed by the ledger-guards run. Those files were not on disk when this findings file was written. The values above are what that command printed.
- Suspected area: same helper gap as F-E-001 and F-E-007. Reset is the invariant the later specs rely on, and it did not restore the built workspace after P5 writes. The previous stage does not still pass.
- Re-test: passed, 2026-11-27. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/ledger-guards.api.spec.ts --project=api` from `lenses-enterprise/`: passed 22, failed 1, 10.7s. ✓ 23 [api] › e2e/clear-ui/ledger-guards.api.spec.ts:826:3 › ledger and guards › D-S23 the reset restores the oracle (326ms). No failure artifact for this test.
