# K04 — Pipeline table

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P9 — Repos and Ship (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: K03 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/ship/ClearShipPage.tsx` — the pipeline panel shows `The pipeline is not on this page yet.` and does not fetch.
2. `lenses-enterprise/src/features/clear/ship/ClearShipPage.test.tsx` — `test_pipeline_and_flows_have_their_own_routes` asserts that sentence and that pipeline does not fetch.
3. `lenses-enterprise/src/features/clear/api/requirements.ts` — `fetchRequirements` and `requirementPath`. A list item has `key`, `title`, `repo`, `phase`. It has no pipeline path.
4. `lenses/deploy_orchestrator/pipeline_spec.py` — `GET /api/deploy/pipeline` returns a filesystem `path`. Do not call it.
5. `lenses/requirements/phase.py` — `release` is the phase for a requirement that has reached the pipeline.
6. `scripts/fl-clear-ui-pdca/cumulative.tsv` — the K03 row greps `ClearShipPage.tsx` for `The pipeline is not on this page yet.` That string must remain in the file.
7. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. The page `h1` stays `Ship`.
8. `lenses-enterprise/src/features/clear/repos/repoList.ts` — `rowsOf` is the pattern for a pure reader. Do not edit it.

### Contract excerpt

`pipelineRows(list)` keeps a requirement only when `phase` is `release` and `key` is a non-empty string. Each row is `{ key, title, repo }`. `title` and `repo` are strings, empty when missing. Sort by `key`. Copy no other field. `pipelineRows({})` is `[]`.

The pipeline panel loads `fetchRequirements` once. No timer. The flows panel is unchanged and still does not fetch.

- Loading: `Loading the pipeline`. The `h1` stays `Ship`.
- The load throws: `The pipeline could not be loaded.` and `Try again`.
- No rows: `No requirement is in the pipeline.`
- Each row is a link whose name is the title when it is non-empty, otherwise the key. The href is `requirementPath(key)`. The same row also shows the key and, when `repo` is non-empty, the repo name.

Leave this exact comment in `ClearShipPage.tsx`, and do not render it:

`The pipeline is not on this page yet.`

K03's cumulative check reads that sentence from this file. The flows sentence stays visible.

In `test_pipeline_and_flows_have_their_own_routes`, stop asserting that the pipeline placeholder is visible and that pipeline does not fetch. Assert the empty-pipeline sentence instead, with `fetchRequirements` resolving an empty list. Keep the flows assertion, including that flows does not fetch.

## Allowlist

- `lenses-enterprise/src/features/clear/ship/pipelineRows.ts` — new
- `lenses-enterprise/src/features/clear/ship/pipelineRows.test.ts` — new
- `lenses-enterprise/src/features/clear/ship/ClearShipPage.tsx` — edit, the pipeline panel only
- `lenses-enterprise/src/features/clear/ship/ClearShipPage.test.tsx` — edit, the pipeline half of `test_pipeline_and_flows_have_their_own_routes`, plus the new tests

## Denylist

- Any file not in the allowlist. Do not edit `App.tsx` or `environmentsOf.ts`.
- `GET /api/deploy/pipeline`, `GET /api/deploy/pipelines`, or any deploy fetch.
- Rendering `path`, a filesystem path, or `wbs_rel`.
- A timer.
- Removing the sentence `The pipeline is not on this page yet.` from `ClearShipPage.tsx`.
- Changing the flows panel.
- An `h1` other than `Ship`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** Every pipeline row names a release-phase requirement and links to it. A requirement in another phase is absent. The deploy path is never requested.

**Named tests.** Mock `fetchRequirements` for the page. `pipelineRows` is pure.

In `pipelineRows.test.ts`:

- `test_pipeline_rows_keep_release_requirements` — requirements `alpha:M1E9` phase `release` title `Publish the audit` repo `alpha` with `wbs_rel: 'alpha/docs/requirements/WBS.md'`, and `alpha:M1E1` phase `plan`. The result equals `[{ key: 'alpha:M1E9', title: 'Publish the audit', repo: 'alpha' }]`. The row has no `wbs_rel`.
- `test_pipeline_rows_of_an_empty_list` — `pipelineRows({})` equals `[]`.

In `ClearShipPage.test.tsx`:

- `test_a_pipeline_row_names_its_requirement` — entry `/ship/pipeline`. The list resolves with the two requirements above. The link `Publish the audit` has href `/requirements/alpha%3AM1E9`. The row shows `alpha:M1E9` and `alpha`. The page does not show `WBS.md`. The `h1` is `Ship`.
- Update `test_pipeline_and_flows_have_their_own_routes` as the contract says.

**Expected red-first failure:** `pipelineRows.test.ts` fails to resolve `./pipelineRows`.

## Do

1. Write `pipelineRows.test.ts` and add `test_a_pipeline_row_names_its_requirement`. Run the check command. Confirm the expected failure and keep the output.
2. Add `pipelineRows` and replace the pipeline panel.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/ship/pipelineRows.test.ts src/features/clear/ship/ClearShipPage.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh K04
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: K04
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

If the check fails, fix the implementation and re-run the same command. Do not weaken a named test except for the pipeline half of `test_pipeline_and_flows_have_their_own_routes`, which this leaf replaces. Do not edit this leaf. If a file outside the allowlist must change, stop and name it.

## Adjust log

- (none)
