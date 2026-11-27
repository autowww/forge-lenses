# K05 — Flows

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P9 — Repos and Ship (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: K04 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/ship/ClearShipPage.tsx` — the flows panel shows `Flows are not on this page yet.` and does not fetch. The pipeline comment must stay.
2. `lenses-enterprise/src/features/clear/ship/ClearShipPage.test.tsx` — `test_pipeline_and_flows_have_their_own_routes` asserts that flows sentence and that flows does not fetch.
3. `lenses-enterprise/src/features/clear/ship/environmentsOf.ts` — the pattern for a pure reader that drops extra fields.
4. `lenses/deploy_orchestrator/http.py` — `GET /api/deploy/flows` is the list. When orchestration is off the body is `{ ok: false, feature_disabled: true }`. Do not call `flow_script`.
5. `lenses/deploy_orchestrator/fleet_deploy_client.py` — with no Fleet node the body is `{ ok: false, error: "fleet_not_configured" }`.
6. `lenses-enterprise/src/api/http.ts` — `apiGetJson` is the GET helper.
7. `scripts/fl-clear-ui-pdca/cumulative.tsv` — the K03 row does not grep the flows sentence. Keep `The pipeline is not on this page yet.` in the file anyway.
8. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. The `h1` stays `Ship`.

### Contract excerpt

`flowsOf(body)`:

- `feature_disabled: true` returns `{ kind: 'disabled' }`.
- `error: 'fleet_not_configured'` returns `{ kind: 'unconfigured' }`.
- `ok: true` and `flows` an array returns `{ kind: 'ready', flows }`. Each item keeps `id` and `name`. `id` is the first non-empty string among `id` and `name`. `name` is that string when it is non-empty, otherwise `''`. Drop an item with no id. Copy no other field, including a script or a path.
- Any other body returns `null`.

The flows panel loads `GET /api/deploy/flows` once. No timer. The pipeline panel is unchanged.

- Loading: `Loading flows`. The `h1` stays `Ship`.
- `flowsOf` returns `null`, or the fetch throws: `The flows could not be loaded.` and `Try again`.
- `disabled`: `Flows are turned off for this workspace.`
- `unconfigured`: `Flows are not configured for this workspace.`
- No flows: `No flows.`
- Each flow is an `h2` of the id. When `name` is non-empty and different from the id, the same item also shows the name.

Leave this exact comment in `ClearShipPage.tsx`, and do not render it:

`Flows are not on this page yet.`

In `test_pipeline_and_flows_have_their_own_routes`, stop asserting that the flows placeholder is visible and that flows does not fetch. Assert `No flows.` when the fetch resolves `{ ok: true, flows: [] }`. Keep the pipeline assertion as K04 left it.

## Allowlist

- `lenses-enterprise/src/features/clear/ship/flowsOf.ts` — new
- `lenses-enterprise/src/features/clear/ship/flowsOf.test.ts` — new
- `lenses-enterprise/src/features/clear/ship/ClearShipPage.tsx` — edit, the flows panel only
- `lenses-enterprise/src/features/clear/ship/ClearShipPage.test.tsx` — edit, the flows half of `test_pipeline_and_flows_have_their_own_routes`, plus the new tests

## Denylist

- Any file not in the allowlist.
- `GET /api/deploy/flow_script` or any other deploy path.
- Rendering a script, a URL, or a filesystem path.
- A timer.
- Removing `The pipeline is not on this page yet.` or `Flows are not on this page yet.` from `ClearShipPage.tsx`.
- Changing the pipeline panel or the environments panel.
- An `h1` other than `Ship`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** The flows panel lists ids from `GET /api/deploy/flows` and says when the feature is off or Fleet is not configured. It does not load a script.

**Named tests.** Mock `apiGetJson`.

In `flowsOf.test.ts`:

- `test_flows_of_keeps_id_and_name` — `{ ok: true, flows: [{ id: 'roll', name: 'Roll out', script: 'echo hi', path: '/secret/flow.json' }, { name: '' }] }` equals `{ kind: 'ready', flows: [{ id: 'roll', name: 'Roll out' }] }`. The flow has no `script` and no `path`.
- `test_flows_of_reports_disabled_and_unconfigured` — `{ ok: false, feature_disabled: true }` equals `{ kind: 'disabled' }`. `{ ok: false, error: 'fleet_not_configured' }` equals `{ kind: 'unconfigured' }`. `flowsOf(null)` is `null`.

In `ClearShipPage.test.tsx`:

- `test_the_flows_panel_lists_a_flow` — entry `/ship/flows`. The fetch resolves `{ ok: true, flows: [{ id: 'roll', name: 'Roll out', path: '/secret/flow.json' }] }`. An `h2` is `roll`. The page shows `Roll out` and does not show `/secret`. The `h1` is `Ship`.
- `test_unconfigured_flows_are_stated` — the fetch resolves `{ ok: false, error: 'fleet_not_configured' }`. The page shows `Flows are not configured for this workspace.`
- Update `test_pipeline_and_flows_have_their_own_routes` as the contract says.

**Expected red-first failure:** `flowsOf.test.ts` fails to resolve `./flowsOf`.

## Do

1. Write `flowsOf.test.ts` and add the two page tests. Run the check command. Confirm the expected failure and keep the output.
2. Add `flowsOf` and replace the flows panel.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/ship/flowsOf.test.ts src/features/clear/ship/ClearShipPage.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh K05
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: K05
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

If the check fails, fix the implementation and re-run the same command. Do not weaken a named test except the flows half of `test_pipeline_and_flows_have_their_own_routes`, which this leaf replaces. Do not edit this leaf. If a file outside the allowlist must change, stop and name it.

## Adjust log

- (none)
