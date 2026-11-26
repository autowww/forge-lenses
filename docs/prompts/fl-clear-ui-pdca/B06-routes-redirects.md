# B06 — Path routes for record sections, Ship panels and Settings, with redirects from the old forms

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P2 — Shell and tokens (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: B05 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/App.tsx` — lines 18 to 33 (small route components) and 171 to 251 (the route table). Note `LeaveToSetupWizards`: it calls `window.location.replace('/wizards')` while rendering.
2. `lenses-enterprise/src/nav/destUxRoutes.ts` — `essentialRedirectTarget`, the existing redirects. Do not edit it; your function calls it.
3. `lenses-enterprise/src/pages/ShipPage.tsx` — the panel comes from `?panel=` today.
4. `lenses-enterprise/src/features/clear/shell/ClearShell.tsx` and `ClearShell.test.tsx` — where the redirect is applied.
5. `lenses-enterprise/src/features/clear/ui/StatePanel.tsx` and `Button.tsx`.

### Contract excerpt

Routes under the `/studio` basename, when the clear shell is on:

- `/requirements`, `/requirements/:id`, `/requirements/:id/:section` with sections `overview`, `plan`, `agent`, `evidence`, `release`
- `/ship/:panel` with panels `environments`, `pipeline`, `flows`
- `/settings/models`, `/settings/fleet`, `/settings/features`, `/settings/setup`

Old forms redirect to the path form, with `replace`, keeping every other query parameter and the hash. Redirects apply only inside the clear shell; with the flag off nothing changes for the user.

| From | To |
|---|---|
| `/` | `/requirements` |
| `/ship` | `/ship/<panel>` where `<panel>` is `?panel=` when it is one of the three, else `environments`; `panel` is dropped from the query |
| `/ship/<anything else>` | `/ship/environments` |
| `/environments` | `/ship/environments` |
| `/deploy` | `/ship/pipeline` |
| `/flows` (exactly; `/flows/<id>` is untouched) | `/ship/flows` |
| `/settings` and `/settings/llm` | `/settings/models` |
| `/settings/agent-runtime` | `/agents` |
| `/projects` | `/repos` |
| `/projects/<name>` (exactly two segments) | `/repos/<name>` |
| `/today` | `/requirements` |
| `/plan?tab=today` | `/requirements` (the `tab` parameter is dropped) |
| `/plan` with no `tab`, or `tab=spec-board` | what `essentialRedirectTarget` returns today |
| `/requirements/<id>/<unknown section>` | `/requirements/<id>` |
| `/wizards` and `/wizards/<anything>` | `/settings/setup` |

Every other path returns no redirect. A redirect target never redirects again.

While a redirect is pending the shell must not render the routed page: `LeaveToSetupWizards` would otherwise leave the application during the same render.

## Allowlist

- `lenses-enterprise/src/features/clear/shell/` — `clearRoutes.ts` (new), `clearRoutes.test.ts` (new), `ClearShell.tsx` (edit), `ClearShell.test.tsx` (edit: add tests; change no existing assertion)
- `lenses-enterprise/src/features/clear/settings/SetupPage.tsx` — new
- `lenses-enterprise/src/features/clear/settings/SetupPage.test.tsx` — new
- `lenses-enterprise/src/pages/ShipPage.tsx` — edit
- `lenses-enterprise/src/pages/ShipPage.path.test.tsx` — new
- `lenses-enterprise/src/App.tsx` — edit (add one lazy import and four `Route` lines; change nothing else)

## Denylist

- Any file not in the allowlist, including `nav/destUxRoutes.ts` and its test, `Layout.tsx`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- Removing, reordering or changing any existing `Route` in `App.tsx`. Reformatting `App.tsx`.
- Changing what `ShipPage` does when it is reached as `/ship?panel=…` (the flag-off path).
- Timers, `sessionStorage`, prototype data or keys, new npm dependencies.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `shell/clearRoutes.ts` exports `SHIP_PANELS = ['environments', 'pipeline', 'flows'] as const`, `RECORD_SECTIONS = ['overview', 'plan', 'agent', 'evidence', 'release'] as const`, and `clearRedirectTarget(pathname: string, search: string, hash?: string): string | null`, a pure function implementing the table. Trailing slashes on the pathname are ignored. The returned string is `path` + `?query` (when any parameter remains) + `hash` (when given).
- `ClearShell.tsx` reads the location, computes `clearRedirectTarget(pathname, search, hash)` and, when it is not null, renders `<Navigate to={target} replace />` in place of `SurfaceRouteGuard` (the route listener stays mounted). Otherwise it renders as before.
- `features/clear/settings/SetupPage.tsx` exports `SetupPage`: an `h1` "Setup", one sentence saying that the setup wizards run in their own page outside Studio, and a plain anchor `a.lc-button.lc-button--primary` with `href="/wizards"`, `target="_top"` and the text `Open setup wizards` (`target="_top"` keeps the application's click interception from routing it back into Studio). No fake state, no timers.
- `ShipPage.tsx`: when the route has a `panel` path parameter (`useParams`), that parameter chooses the panel and a panel button navigates to `/ship/<panel>` (keeping the query without `panel`, with `replace`). Without the path parameter the behaviour is exactly as today.
- `App.tsx` gains, next to the routes they relate to: `requirements/:id/:section` rendering `RequirementPage`; `ship/:panel` rendering `ShipPage`; `settings/models` rendering `LlmSettingsPage`; `settings/setup` rendering the lazily imported `SetupPage`.

**Named tests** in `shell/clearRoutes.test.ts`:

- `every row of the redirect table` — a table-driven test with one case per row above, including `/ship?panel=pipeline`, `/ship?panel=nonsense`, `/ship`, `/ship/nonsense`, `/flows`, `/settings`, `/projects/my%20repo`, `/plan?tab=today&repo=alpha` (gives `/requirements?repo=alpha`), `/requirements/alpha%3AM1E3/nonsense`, `/wizards/anything`.
- `other query parameters and the hash survive` — `/ship?panel=flows&project=alpha` with hash `#x` gives `/ship/flows?project=alpha#x`.
- `paths that must not redirect` — `/requirements`, `/requirements/alpha%3AM1E3`, each `/requirements/alpha%3AM1E3/<section>` for the five sections, `/agents`, `/repos`, `/repos/alpha`, each `/ship/<panel>`, `/settings/models`, `/settings/fleet`, `/settings/features`, `/settings/setup`, `/flows/abc`, `/projects/alpha/charts`, `/plan?tab=story`, `/wiki`, `/board/1` all return null.
- `a target never redirects again` — for every case in the first test, `clearRedirectTarget` applied to the target (split into pathname, search and hash) is null.
- `trailing slashes are ignored` — `/ship/` behaves as `/ship`, `/deploy/` as `/deploy`.
- `plan with an id keeps the existing behaviour` — `/plan?id=M1E2&repo=alpha` equals `essentialRedirectTarget('/plan', '?id=M1E2&repo=alpha')`.

**Named tests** added to `shell/ClearShell.test.tsx`:

- `an old ship link lands on the path form` — start at `/ship?panel=pipeline`; the location becomes `/ship/pipeline` and the marker for that route is shown (use a small component that prints `useLocation().pathname`).
- `the routed page is not rendered while a redirect is pending` — a child route at `/wizards` whose element increments a counter when it renders; starting at `/wizards`, the counter stays at zero and the location becomes `/settings/setup`.
- `a path without a redirect renders its page` — `/wiki` renders its marker.

**Named tests** in `settings/SetupPage.test.tsx`:

- `has one h1 and a link that leaves the application` — `href="/wizards"`, `target="_top"`, the link text.

**Named tests** in `pages/ShipPage.path.test.tsx` (mock `./EnvironmentsPage`, `./DeliveryPipelinePage` and `./FlowScriptPage` to render marker text, and `../components/page` `PageHeader` only if it cannot render in isolation):

- `the path parameter chooses the panel` — routes `ship/:panel`; at `/ship/pipeline` the pipeline marker shows.
- `a panel button navigates to the path form and keeps the query` — at `/ship/environments?project=alpha`, clicking `Flows` gives `/ship/flows?project=alpha`.
- `without a path parameter the query form still works` — route `ship`; at `/ship?panel=flows` the flows marker shows and clicking `Pipeline` gives `/ship?panel=pipeline`.

**Expected red-first failure:** the new test files fail to import `./clearRoutes` and `./SetupPage`; the `ShipPage` path test fails because the path parameter is ignored.

## Do

1. Write the new test files and add the shell tests. Run the check command from `lenses-enterprise/`. Confirm the new tests fail for the expected reasons and keep the output.
2. Write `clearRoutes.ts` and `SetupPage.tsx`; edit `ClearShell.tsx`, `ShipPage.tsx` and `App.tsx`.
3. Run the check command until green, then the lint command, then the gate command.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear src/pages/ShipPage.path.test.tsx src/nav/destUxRoutes.test.ts
```

Then, from `lenses-enterprise/`:

```
npx eslint src/features/clear src/pages/ShipPage.tsx src/pages/ShipPage.path.test.tsx src/App.tsx
```

Then the gate, from the repository root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh B06
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: B06
RESULT: green | red
FILES CHANGED:
- path (new|edit, +N/-M)
RED OUTPUT (before implementation):
<last 15 lines>
GREEN OUTPUT (check command):
<last 15 lines>
LINT OUTPUT:
<last 10 lines, or "clean">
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
