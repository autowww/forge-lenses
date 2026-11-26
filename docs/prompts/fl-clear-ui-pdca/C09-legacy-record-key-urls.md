# C09 — The old requirement record page opens `/requirements/<key>/<section>` by asking the server for the requirement's scope, so links from the new flow work until the new record page replaces it

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P3 — Requirements flow (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: C08 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/pages/RequirementPage.tsx` — the whole file (about 135 lines). This is the old record page. You change how it works out its scope; you do not redesign it.
2. `lenses-enterprise/src/features/clear/api/requirements.ts` — `requirementPath(key, section?)`, `SECTION_IDS`, `SectionId`.
3. `lenses-enterprise/src/api/http.ts` lines 1 to 22 (`ApiError`, with a numeric `status`) and 160 to 190 (`apiGetJson<T>(path, init?)`; `init` is spread into `fetch`, so `{ signal }` works).
4. `lenses-enterprise/src/features/clear/requirements/useRequirements.ts` and `useRequirements.test.tsx` — the conventions for a hook that fetches: one request in flight, abort on unmount, a result that is no longer wanted changes nothing, no `setState` called synchronously in an effect body, and it must work under React StrictMode.
5. `lenses-enterprise/src/App.tsx` lines 181 to 185 — the routes `requirements/:id` and `requirements/:id/:section` both render this page.
6. `lenses-enterprise/eslint.config.js` — `react-hooks/set-state-in-effect` and `react-refresh/only-export-components`.

### Why this leaf exists

The new requirements flow links to a requirement by its key: `/requirements/alpha%3AM1E3/plan`. The new record page arrives in a later phase. Until then the old page answers those routes, and today it cannot: it expects the Epic id in the path and the work-breakdown file and repository in the query (`/requirements/M1E3?wbs_p=…&repo=…&panel=breakdown`), and shows "Missing WBS scope" for anything else.

This leaf teaches the old page to open a key address. It does not guess where the work-breakdown file is: it asks the server.

### Contract excerpt

`GET /api/requirements/<key, percent-encoded once>` answers, among other fields:

```json
{ "ok": true, "key": "alpha:M1E3", "epic_id": "M1E3", "repo": "alpha", "wbs_rel": "alpha/docs/requirements/WBS.md" }
```

A requirement that does not exist answers HTTP 404, which `apiGetJson` turns into an `ApiError` with `status` 404.

- A key is `<repo>:<EPIC_ID>`. An old-form id is an Epic id alone and contains no colon.
- Sections, in order: `overview`, `plan`, `agent`, `evidence`, `release`. The old page's panels, in the same order: `spec`, `breakdown`, `agent`, `evidence`, `ship`.

### Contract

`features/clear/requirement/legacyRecordScope.ts` (new; note the folder is `requirement`, singular):

```ts
export type LegacyPanel = 'spec' | 'breakdown' | 'agent' | 'evidence' | 'ship'
export type LegacyScope = { epicId: string; repo: string; wbsP: string }
export function isRequirementKey(id: string): boolean
export function legacyPanelForSection(section: string | undefined): LegacyPanel | null
export function sectionForLegacyPanel(panel: LegacyPanel): SectionId
export function legacyScopeFromRecord(body: unknown): LegacyScope
```

- `isRequirementKey`: true when the id has a colon with at least one character on each side of the last colon (`alpha:M1E3`, `my:repo:M1E3`); false for `M1E3`, `:M1E3`, `alpha:` and `''`.
- `legacyPanelForSection`: `overview`→`spec`, `plan`→`breakdown`, `agent`→`agent`, `evidence`→`evidence`, `release`→`ship`; `null` for `undefined` and for anything else.
- `sectionForLegacyPanel`: the reverse mapping.
- `legacyScopeFromRecord`: the body must be an object with `ok === true` and non-empty strings `epic_id`, `repo` and `wbs_rel`; it returns `{ epicId: epic_id, repo, wbsP: wbs_rel }`. Otherwise it throws `new Error('The server returned a requirement this version of Studio cannot read.')`.

`features/clear/requirement/useLegacyKeyScope.ts` (new):

```ts
export type LegacyKeyScope = {
  status: 'idle' | 'loading' | 'ready' | 'error'
  scope: LegacyScope | null
  error: string
}
export function useLegacyKeyScope(key: string | null): LegacyKeyScope
```

- `key` `null`: `{ status: 'idle', scope: null, error: '' }` and no request.
- Otherwise it requests `apiGetJson('/api/requirements/' + encodeURIComponent(key), { signal })` once per key and is `loading` until that settles for the current key. The status for a key whose answer has not arrived is derived during render (for example by remembering which key the stored answer belongs to); there is no synchronous `setState` in the effect.
- Success: `ready` with `legacyScopeFromRecord(body)`.
- Failure: `error`, `scope: null`, and `error` is `This requirement could not be found.` for an `ApiError` with `status` 404, the unreadable-requirement message when `legacyScopeFromRecord` threw, and `The requirement could not be loaded.` for anything else. A raw server string is never used.
- A changed key or an unmount aborts the request; an answer that is no longer wanted changes nothing. It loads under StrictMode.

`pages/RequirementPage.tsx` (edit):

- It reads `section` from the route as well as `id`.
- When `isRequirementKey(id)` (after the existing `decodeURIComponent`): the page is in **key form**. It calls `useLegacyKeyScope(id)`; the Epic id, the repository and the work-breakdown path come from the scope. Query parameters `wbs_p` and `repo`, if present, still win over the scope's values.
- Otherwise it is in **old form**: `useLegacyKeyScope(null)`, and everything works as it does today.
- The active panel is: a valid `panel` query parameter if there is one; else `legacyPanelForSection(section)`; else `spec`.
- Choosing a panel: in old form, as today (the `panel` query parameter, replace). In key form, a replace navigation to `requirementPath(id, sectionForLegacyPanel(panel))` followed by the current query string without `panel`.
- The "← Requirements" link: in old form as today; in key form it goes to `/requirements` with no query.
- In key form, while the scope is `loading`: `<StatePanel variant="loading" title="Loading requirement" />` and no "Missing WBS scope" panel. On `error`: `<StatePanel variant="error" title="Requirement could not be loaded" description={error} />`, and no request to `/api/epic-hub`.
- "Missing WBS scope" appears only in old form without `wbs_p`.
- The heading shows the Epic id (`M1E3`) once the scope is known, and "Requirement" before that.
- Everything else (the three existing requests, `EpicHubPanel`, run linking) stays as it is, fed by the Epic id, repository and work-breakdown path worked out above.

## Allowlist

- `lenses-enterprise/src/features/clear/requirement/legacyRecordScope.ts` — new
- `lenses-enterprise/src/features/clear/requirement/legacyRecordScope.test.ts` — new
- `lenses-enterprise/src/features/clear/requirement/useLegacyKeyScope.ts` — new
- `lenses-enterprise/src/features/clear/requirement/useLegacyKeyScope.test.ts` — new
- `lenses-enterprise/src/pages/RequirementPage.tsx` — edit
- `lenses-enterprise/src/pages/RequirementPage.key.test.tsx` — new

## Denylist

- Any file not in the allowlist, including `components/plan/EpicHubPanel.tsx`, `pages/RequirementsPage.tsx`, `App.tsx`, `api/http.ts`, `features/clear/api/requirements.ts`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- Working out the work-breakdown path or the repository on the client from the key (for example `repo + '/docs/requirements/WBS.md'`). The path comes from the server's answer.
- Redirecting a key address to the old query form, or rewriting the address in any way when the page opens.
- Changing what the page does in old form.
- Restyling the page, renaming its panels, or moving it into the clear tree. It is replaced in a later phase.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- `sessionStorage`, `localStorage`, timers, and any new npm dependency.
- Showing a raw server error string or an error code such as `requirement_not_found`.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** the two modules exist with exactly the exports in the Contract section; the page behaves as described in both forms; the named tests below pass.

**Named tests** in `features/clear/requirement/legacyRecordScope.test.ts`:

- `a key has a colon with text on both sides of the last one` — true for `alpha:M1E3` and `my:repo:M1E3`; false for `M1E3`, `:M1E3`, `alpha:` and `''`.
- `each section maps to its old panel and back` — the five pairs, both ways.
- `an unknown or missing section maps to no panel` — `undefined`, `''`, `spec`, `ship`, `Plan`.
- `reads the Epic id, the repository and the work-breakdown path from the record`
- `rejects a record without ok true or without one of the three fields` — `ok: false`; each field missing; each field empty; a field that is not a string; `null`; an array.

**Named tests** in `features/clear/requirement/useLegacyKeyScope.test.ts` (mock `../../../api/http` so `apiGetJson` is a `vi.fn()` and `ApiError` stays the real class; use `renderHook`):

- `with no key it is idle and asks for nothing`
- `asks for the record of the key, percent-encoded once, and passes a signal` — `/api/requirements/alpha%3AM1E3`.
- `is loading until the record arrives, then ready with the scope`
- `a 404 says the requirement could not be found` — `new ApiError('requirement_not_found', 404)`; the hook's `error` does not contain `requirement_not_found`.
- `an unreadable record says so`
- `any other failure gives the generic message` — a rejected `Error('socket hang up')` and a rejected string; neither raw text appears.
- `a new key is loading at once and shows the new scope when it arrives` — re-render with another key: the first render with the new key already reports `loading` and `scope: null`.
- `an answer for a key that is no longer current changes nothing` — resolve the first key's request after switching keys.
- `unmounting aborts the request`
- `loads under StrictMode`

**Named tests** in `pages/RequirementPage.key.test.tsx`. Mock `../api/http` partially: `apiGetJson` is a `vi.fn()` that answers by path (`/api/requirements/alpha%3AM1E3` with the record above; a path starting `/api/epic-hub` with `{ ok: true }`; anything else with `{}`), and `qs` and `ApiError` stay real. Mock `../components/plan/EpicHubPanel` with a stand-in that renders its `epicId`, `wbsP`, `repo` and `activePanel` props as `data-` attributes on one element. Render the page in a `MemoryRouter` with the two routes `requirements/:id` and `requirements/:id/:section`, beside a helper that shows `location.pathname + location.search`.

- `a key address loads the scope from the server and opens the requirement` — at `/requirements/alpha%3AM1E3`: the stand-in receives `M1E3`, `alpha/docs/requirements/WBS.md`, `alpha` and the panel `spec`; the heading reads "M1E3"; "Missing WBS scope" never appears.
- `asks the epic hub with the Epic id, the work-breakdown path and the repository from the scope` — the `/api/epic-hub` request's query has `id=M1E3`, `wbs_p=alpha/docs/requirements/WBS.md` (encoded) and `repo=alpha`.
- `the section in the address chooses the panel` — `/plan` gives `breakdown`, `/release` gives `ship`, `/overview` gives `spec`, `/agent` gives `agent`, `/evidence` gives `evidence`.
- `a panel query parameter wins over the section` — `/requirements/alpha%3AM1E3/plan?panel=evidence` gives `evidence`.
- `choosing a panel in key form moves to that section's address` — at `/requirements/alpha%3AM1E3`, a click on "Evidence": the address is `/requirements/alpha%3AM1E3/evidence` and the stand-in's panel is `evidence`; a `panel` parameter that was in the query is gone and other parameters are kept.
- `while the scope loads it shows a loading panel and no missing-scope panel` — with the record request still pending.
- `a requirement the server does not have shows that it could not be found` — the record request rejects with `new ApiError('requirement_not_found', 404)`: "Requirement could not be loaded" and "This requirement could not be found."; no `/api/epic-hub` request was made; `requirement_not_found` is nowhere in the document.
- `the back link in key form goes to the requirements list without a query`
- `an old-form address works as before and asks for no record` — at `/requirements/M1E3?wbs_p=alpha%2Fdocs%2Frequirements%2FWBS.md&repo=alpha&panel=breakdown`: the stand-in receives `M1E3`, that path, `alpha` and `breakdown`; no request path starts with `/api/requirements/`.
- `an old-form address without wbs_p still shows Missing WBS scope`
- `choosing a panel in old form still sets the panel query parameter` — the pathname is unchanged and the query has `panel=evidence`.

**Expected red-first failure:** the two new module tests fail to import (`Failed to resolve import "./legacyRecordScope"` and `"./useLegacyKeyScope"`), and in `RequirementPage.key.test.tsx` the key-form tests fail on the "Missing WBS scope" panel or the missing stand-in, while the three old-form tests pass.

## Do

1. Write the three test files. Run the check command from `lenses-enterprise/`. Confirm the failures are the expected ones and keep the output.
2. Write `legacyRecordScope.ts` and `useLegacyKeyScope.ts`, then edit `pages/RequirementPage.tsx`.
3. Run the check command until green, then the type check, then lint, then the gate.

Write readable, normally formatted code. Do not compress logic onto one line to save lines. Keep the page's existing structure; add the smallest change that makes both forms work.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/requirement src/pages/RequirementPage.key.test.tsx
```

Then the type check of the clear tree, from `lenses-enterprise/` (the orchestrator runs the whole-project type check, which covers `pages/`, after you report; write the page edit so it would pass under `strict`):

```
npx tsc -p tsconfig.clear.json
```

Then lint, from `lenses-enterprise/`:

```
npx eslint src/features/clear/requirement src/pages/RequirementPage.tsx src/pages/RequirementPage.key.test.tsx
```

Then the gate, from the repository root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh C09
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: C09
RESULT: green | red
FILES CHANGED:
- path (new|edit, +N/-M)
RED OUTPUT (before implementation):
<last 15 lines>
GREEN OUTPUT (check command):
<last 15 lines>
TYPE CHECK OUTPUT:
<last 10 lines, or "clean">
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
- If eslint reports a problem in `pages/RequirementPage.tsx` on a line you did not change, do not fix it: quote it under OPEN QUESTIONS. Lint counts as clean when your own lines are clean.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
