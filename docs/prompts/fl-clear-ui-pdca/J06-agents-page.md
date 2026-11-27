# J06 — Agents page and Focus

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P8 — Agents and Release (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: J05 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/requirements/RequirementsFlowPage.tsx` — `PageShell` keeps one `h1` and `FocusButton` above loading, error, and ready. `StatePanel` is the loading and error body.
2. `lenses-enterprise/src/features/clear/requirements/useRequirements.ts` — one in-flight request, abort on unmount, refresh, and the 60 second poll. The poll comment sits on the `setInterval` line.
3. `lenses-enterprise/src/features/clear/api/processMap.ts` — `processOf`. `unlinked_runs` is on the model.
4. `lenses-enterprise/src/features/clear/agents/ProcessMap.tsx` — `ProcessMap({ model })`.
5. `lenses-enterprise/src/features/clear/agents/RunsView.tsx` — `RunsView({ runs, requirements })`. `requirements` is `{ key, title }[]`.
6. `lenses-enterprise/src/features/clear/api/requirements.ts` — `fetchRequirements`.
7. `lenses-enterprise/src/App.tsx` — the `agents` route still renders `AgentsPage` for every visitor. The requirements route is the pattern: `lensesClearUiEnabled() ? <New /> : <Old />`.
8. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. One `h1` on the page, and it is `Agents`.

### Contract excerpt

`useAgentsProcess` loads `GET /api/agents/process` through `apiGetJson` and the requirements list through `fetchRequirements`. It returns `{ status, model, requirements, error, refresh }`. `status` is `loading`, `ready`, or `error`.

The process body must be an object with `ok: true`. Anything else, and any throw, is an error when nothing has loaded yet. A later failure keeps the last ready model and sets `error` to `The process could not be loaded.` `model` is `processOf` of that body. `requirements` is `{ key, title }[]` from the list: keep an item only when `key` is a non-empty string. `title` is the string title, or `''`. Do not copy any other list field.

Poll every 60 seconds, and again when the document becomes visible, the same way `useRequirements` does. The interval line carries `lc-timer-ok: polls the server so Trace follows a requirement that moved`.

`AgentsProcessPage` always shows `h1` `Agents`, the lead `Where the work moves, and which runs are not linked.`, and `FocusButton`. Loading: `StatePanel` title `Loading the process`. Error with no model: title `The process could not be loaded`, the error text, and `Try again`, which calls `refresh`. Ready: `ProcessMap` with the model and `RunsView` with `model.unlinked_runs ?? []` and those requirements. A ready page with a stale error still shows the map and `Try again`.

`App.tsx` renders `AgentsProcessPage` on `agents` only when `lensesClearUiEnabled()` is true, and `AgentsPage` otherwise. Add the lazy import next to the other page imports. Do not change any other route.

## Allowlist

- `lenses-enterprise/src/features/clear/agents/useAgentsProcess.ts` — new
- `lenses-enterprise/src/features/clear/agents/useAgentsProcess.test.tsx` — new
- `lenses-enterprise/src/features/clear/agents/AgentsProcessPage.tsx` — new
- `lenses-enterprise/src/features/clear/agents/AgentsProcessPage.test.tsx` — new
- `lenses-enterprise/src/App.tsx` — edit, the agents route and its lazy import

## Denylist

- Any file not in the allowlist, including `AgentsPage.tsx`, `ProcessMap.tsx`, `RunsView.tsx`, and `http.ts`.
- A second `h1`.
- Rendering `request_path`, `wbs_rel`, a filesystem path, or a home directory.
- `sessionStorage`.
- A timer with no `lc-timer-ok:` comment on the same line.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** With the clear UI on, `/agents` shows the process map, the unlinked runs, and Focus. The old agents page remains when the flag is off.

**Named tests.** Mock `apiGetJson` in the hook test. Mock `useAgentsProcess` in the page test. Do not call the real `fetch`.

- `test_the_hook_reads_the_process_and_the_requirements` — `apiGetJson` answers `/api/agents/process` with `{ ok: true, lanes: [{ id: 'people', label: 'People' }], nodes: [{ id: 'define', label: 'Define outcome', lane: 'people', queue: [{ key: 'alpha:M1E1', title: 'Capture the onboarding outcome', repo: 'alpha', epic_id: 'M1E1', retries: 0, failed: false, request_path: '/secret/queue.json' }] }], edges: [], unlinked_runs: [{ run_slug: 'orphan-run-1', run_id: 'run-orphan-run-1-1', verdict: 'pass', repo: 'alpha', commit: 'abc' }] }` and `/api/requirements` with `{ ok: true, phases: [], repos: [], requirements: [{ key: 'alpha:M1E1', title: 'Capture the onboarding outcome', wbs_rel: '/secret/wbs.md' }], can_mutate: true }`. After the load, `model.nodes[0].queue[0]` has no `request_path`, `model.unlinked_runs[0].run_slug` is `orphan-run-1`, and `requirements` equals `[{ key: 'alpha:M1E1', title: 'Capture the onboarding outcome' }]`.
- `test_a_failed_process_load_is_an_error` — `/api/agents/process` rejects. Status is `error` and `error` is `The process could not be loaded.`
- `test_the_page_names_agents_and_offers_focus` — hook status `ready` with one people lane, node `define` / `Define outcome`, and one unlinked run `orphan-run-1`. One `h1`, `Agents`. The lead is visible. A button `Focus` is visible. `Process` and `Runs` are headings. The text includes `Define outcome` and `orphan-run-1` and does not include `/secret`.
- `test_focus_toggles_from_the_agents_page` — render under `FocusModeContext` with `focused` false and a `setFocused` spy. Click `Focus`. The spy was called with `true`.
- `test_loading_and_a_failed_load` — status `loading` shows `Loading the process`. Status `error` with message `The process could not be loaded.` shows that text and `Try again`. Clicking it calls `refresh`.
- `test_the_agents_route_uses_this_page_when_the_flag_is_on` — `App.tsx` contains a route whose path is `agents` and whose element is `lensesClearUiEnabled() ? <AgentsProcessPage /> : <AgentsPage />`.

**Expected red-first failure:** `AgentsProcessPage.test.tsx` fails to resolve `./AgentsProcessPage`.

## Do

1. Write both test files. Run the check command. Confirm the expected failure and keep the output.
2. Add the hook, the page, and the route.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/agents/useAgentsProcess.test.tsx src/features/clear/agents/AgentsProcessPage.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh J06
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: J06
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
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
