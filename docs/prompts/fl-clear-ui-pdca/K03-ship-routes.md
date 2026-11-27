# K03 — Ship routes and EnvironmentCard

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P9 — Repos and Ship (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: K02 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses/environments/http.py` — `GET /api/environments` returns the Fleet list when the feature is on, and `{ ok: false, feature_disabled: true }` when it is off.
2. `tests/test_deploy_environments_query.py` — a successful list is `{ ok: true, environments: [] }`.
3. `lenses-enterprise/src/App.tsx` — `ship` and `ship/:panel` both render the old `ShipPage`.
4. `lenses-enterprise/src/features/clear/api/requirements.ts` — `apiGetJson` is the GET helper. Import it from `../../../api/http`.
5. `lenses-enterprise/src/features/clear/repos/ReposPage.tsx` — loading and error use `StatePanel`. One `h1`.
6. `docs/prompts/fl-clear-ui-pdca/B03-clear-shell.md` — Ship's href is `/ship/environments`.
7. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. No second `h1`.
8. `docs/design/ux-interface/lenses-studio.to-be.json` — the ship panels are Environments, Pipeline, and Flows. This leaf does not build the pipeline table or the flows panel.

### Contract excerpt

`environmentsOf(body)`:

- `feature_disabled: true` returns `{ disabled: true, environments: [] }`.
- `ok: true` and `environments` an array returns `{ disabled: false, environments }`. Each item keeps an `id` and a `status`. `id` is the first non-empty string among `id`, `env_id`, and `name`. `status` is that string, or `''` when it is missing. Drop an item with no id. Copy no other field.
- Any other body returns `null`.

`ClearShipPage` reads `:panel`. The three panels are `environments`, `pipeline`, and `flows`. Any other panel redirects to `/ship/environments`.

The page has one `h1` `Ship` and a navigation `Ship sections` with three links: `Environments` to `/ship/environments`, `Pipeline` to `/ship/pipeline`, `Flows` to `/ship/flows`. The current link has `aria-current="page"`.

- `pipeline` shows one paragraph `The pipeline is not on this page yet.` It does not fetch.
- `flows` shows one paragraph `Flows are not on this page yet.` It does not fetch.
- `environments` fetches `GET /api/environments` once. No timer.
  - Loading: `StatePanel` title `Loading environments`. The `h1` stays.
  - `environmentsOf` returns `null`, or the fetch throws: `The environments could not be loaded.` and `Try again`.
  - `disabled`: `Environments are turned off for this workspace.`
  - No cards: `No environments.`
  - Each card is an `h2` of the id. When `status` is non-empty, the same card shows that status. Do not render a URL, a host, or a path.

`App.tsx`, only when `lensesClearUiEnabled()` is true:

- `path="ship"` renders `<Navigate to="/ship/environments" replace />`.
- `path="ship/:panel"` renders `ClearShipPage`.

When the flag is off, both routes still render the old `ShipPage`. Lazy-import `ClearShipPage`. Do not change another route.

## Allowlist

- `lenses-enterprise/src/features/clear/ship/environmentsOf.ts` — new
- `lenses-enterprise/src/features/clear/ship/environmentsOf.test.ts` — new
- `lenses-enterprise/src/features/clear/ship/ClearShipPage.tsx` — new
- `lenses-enterprise/src/features/clear/ship/ClearShipPage.test.tsx` — new
- `lenses-enterprise/src/App.tsx` — edit, the two ship routes only

## Denylist

- Any file not in the allowlist.
- A POST, a DELETE, or a fetch other than `GET /api/environments`.
- A timer.
- Inventing an environment. The strings `Production` and `REL-` do not appear in the new files.
- Rendering a URL, a host, or a filesystem path.
- An `h1` other than `Ship`.
- Building the pipeline table or a flow list. Those sentences stay until K04 and K05.
- Changing any route except `ship` and `ship/:panel`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** Ship has three routes. The environments panel shows only the id and status the API returned, and says when the feature is off.

**Named tests.** Mock `apiGetJson`. Use `MemoryRouter`.

In `environmentsOf.test.ts`:

- `test_environments_of_keeps_id_and_status` — `{ ok: true, environments: [{ id: 'dev', status: 'running', host: 'https://example.invalid' }, { env_id: 'stage' }, { name: '' }] }` equals `{ disabled: false, environments: [{ id: 'dev', status: 'running' }, { id: 'stage', status: '' }] }`. The first card has no `host`.
- `test_environments_of_reports_the_feature_off` — `{ ok: false, feature_disabled: true }` equals `{ disabled: true, environments: [] }`. `environmentsOf(null)` is `null`.

In `ClearShipPage.test.tsx`:

- `test_the_environments_panel_lists_cards` — entry `/ship/environments`. The fetch resolves `{ ok: true, environments: [{ id: 'dev', status: 'running', host: 'https://example.invalid' }] }`. The `h1` is `Ship`. The link `Environments` is current. An `h2` is `dev` and the page shows `running`. The page does not show `example.invalid`.
- `test_a_disabled_feature_is_stated` — the fetch resolves `{ ok: false, feature_disabled: true }`. The page shows `Environments are turned off for this workspace.`
- `test_pipeline_and_flows_have_their_own_routes` — entry `/ship/pipeline` shows `The pipeline is not on this page yet.` and does not call `apiGetJson`. A second render at `/ship/flows` shows `Flows are not on this page yet.`
- `test_the_ship_routes_use_this_page_when_the_flag_is_on` — `App.tsx` contains `path="ship"` with `Navigate to="/ship/environments"` inside the flag check, and `path="ship/:panel"` with `ClearShipPage` inside the flag check.

**Expected red-first failure:** `environmentsOf.test.ts` fails to resolve `./environmentsOf`.

## Do

1. Write both test files. Run the check command. Confirm the expected failure and keep the output.
2. Add `environmentsOf`, `ClearShipPage`, and the two routes.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/ship/environmentsOf.test.ts src/features/clear/ship/ClearShipPage.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh K03
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: K03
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

If the check fails, fix the implementation and re-run the same command. Do not weaken a named test. Do not edit this leaf. If a file outside the allowlist must change, stop and name it.

## Adjust log

- (none)
