# C01 — Typed requirements API adapter and a `useRequirements` hook that keeps last-known data and marks it stale when a refresh fails

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P3 — Requirements flow (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: G2 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/api/http.ts` lines 1 to 22 and 160 to 190 — `ApiError` and `apiGetJson<T>(path, init?)`. `init` is spread into `fetch`, so `{ signal }` works.
2. `lenses-enterprise/src/features/clear/shell/useClearTheme.ts` and `useClearTheme.test.tsx` — the hook and test conventions of this tree.
3. `lenses-enterprise/eslint.config.js` — the rules in force. `react-hooks/set-state-in-effect` rejects a `setState` call made synchronously in an effect body; a `setState` after an `await`, or inside an event callback, is fine.

### Contract excerpt

`GET /api/requirements` answers:

```json
{
  "ok": true,
  "generated_at": "2026-11-26T10:00:00Z",
  "phases": [{"id": "define", "label": "Define"}],
  "repos": [{"name": "alpha", "wbs_rel": "alpha/docs/requirements/WBS.md", "profile": "epic", "dirty": false}],
  "requirements": [
    {
      "key": "alpha:M1E3",
      "epic_id": "M1E3",
      "repo": "alpha",
      "wbs_rel": "alpha/docs/requirements/WBS.md",
      "title": "Export requirement evidence",
      "column": "ready",
      "phase": "plan",
      "state": "awaiting_approval",
      "state_label": "Awaiting approval",
      "overlays": [],
      "change_slug": "epic-m1e3",
      "agent": "",
      "next_action": {"id": "plan.approve", "label": "Approve plan", "enabled": true, "blocked_reason": "", "section": "plan"},
      "needs_you": true,
      "requirement_revision": "01033fe4d2ed970f",
      "plan_revision": "b1e95fcad5a3bda8"
    }
  ],
  "can_mutate": true,
  "errors": [{"repo": "gamma", "error": "…"}]
}
```

- Phases, in order: `define`, `plan`, `build`, `review`, `release`. Record sections, in the same order: `overview`, `plan`, `agent`, `evidence`, `release`.
- The frontend never derives a phase, a state or an action from a label. It shows what the server reports.
- The requirement key is `<repo>:<EPIC_ID>`. In a URL path it is percent-encoded once (`alpha%3AM1E3`).
- Stale Studio data blocks the affected actions: when a refresh fails, the last-known list stays on screen and is marked stale until a refresh succeeds.
- A timer may not stand in for a server transition. A timer with a real purpose carries a `lc-timer-ok: <reason>` comment on the same line.

The sample list used by this and later leaves mirrors the browser-test workspace. Eleven requirements, two repositories (`alpha` clean, `beta` dirty), `can_mutate` true, no errors:

| key | title | column | phase | state | state_label | agent | next_action id / label / section | enabled | blocked_reason | needs_you | overlays |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `alpha:M1E1` | Capture the onboarding outcome | intent | define | draft | Draft | | `plan.request` / Create a plan / overview | true | | true | |
| `alpha:M1E2` | Search across repositories | specify | plan | planning | Planning | | `plan.wait` / Waiting for the plan / plan | false | | false | |
| `alpha:M1E3` | Export requirement evidence | ready | plan | awaiting_approval | Awaiting approval | | `plan.approve` / Approve plan / plan | true | | true | |
| `alpha:M1E4` | Notify owners on approval | charged | build | ready | Ready to build | builder | `assign` / Assign agent / agent | true | | true | |
| `alpha:M1E5` | Rate-limit the public API | apply | build | running | Running | builder | `run.follow` / Follow the run / agent | false | | false | |
| `alpha:M1E6` | Migrate settings storage | apply | build | blocked | Blocked | builder | `fix` / Request a fix / agent | true | | true | |
| `alpha:M1E7` | Audit trail for approvals | verify | review | in_review | In review | builder | `evidence.approve` / Approve evidence / evidence | true | | true | |
| `alpha:M1E8` | Retire the old importer | archived | release | closed | Closed | | `none` / Closed / release | false | | false | |
| `beta:M1E1` | Sync labels from the tracker | charged | build | ready | Ready to build | builder | `assign` / Assign agent / agent | false | The repository has uncommitted changes. | false | |
| `beta:M1E2` | Cache build artifacts | apply | build | blocked | Blocked | builder | `fix` / Request a fix / agent | false | The repository has uncommitted changes. | false | `blocked` |
| `beta:M1E3` | Publish the operator guide | verify | review | docs_stale | Documentation is stale | builder | `docs.refresh` / Refresh documentation / evidence | true | | true | `wiki_stale` |

## Allowlist

- `lenses-enterprise/src/features/clear/api/requirements.ts` — new
- `lenses-enterprise/src/features/clear/api/requirements.test.ts` — new
- `lenses-enterprise/src/features/clear/requirements/useRequirements.ts` — new
- `lenses-enterprise/src/features/clear/requirements/useRequirements.test.tsx` — new
- `lenses-enterprise/src/features/clear/requirements/testing/sampleList.ts` — new

## Denylist

- Any file not in the allowlist, including `src/api/http.ts`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- Prototype data or keys (`LENSES_SEED`, `lenses-clear-v1`, `example.org`), `sessionStorage`, `localStorage`.
- Deriving `phase`, `state`, `needs_you` or the next action on the client. The adapter passes the server's values through.
- Any timer other than the one polling interval described below. No `setTimeout`.
- A new npm dependency. No data-fetching library.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `api/requirements.ts` exports:
  - `PHASE_IDS` (`['define', 'plan', 'build', 'review', 'release'] as const`) and `type PhaseId`
  - `SECTION_IDS` (`['overview', 'plan', 'agent', 'evidence', 'release'] as const`) and `type SectionId`
  - `type NextAction = { id: string; label: string; enabled: boolean; blocked_reason: string; section: SectionId }`
  - `type RequirementItem` with every field of the contract excerpt (`phase: PhaseId`, `state: string`, `overlays: string[]`, `next_action: NextAction`, `needs_you: boolean`)
  - `type PhaseSummary = { id: PhaseId; label: string }`, `type RepoSummary = { name: string; wbs_rel: string; profile: string; dirty: boolean }`
  - `type RequirementsList = { generated_at: string; phases: PhaseSummary[]; repos: RepoSummary[]; requirements: RequirementItem[]; can_mutate: boolean; errors: { repo: string; error: string }[] }`
  - `fetchRequirements(signal?: AbortSignal): Promise<RequirementsList>` — calls `apiGetJson('/api/requirements', { signal })`. The body must be an object with `ok === true` and arrays `phases`, `repos` and `requirements`; otherwise it throws `new Error('The server returned a requirements list this version of Studio cannot read.')`. A missing `errors` becomes `[]`; `can_mutate` is `true` only when the body says exactly `true`. Nothing else is transformed.
  - `requirementPath(key: string, section?: SectionId): string` — `'/requirements/' + encodeURIComponent(key)`, plus `'/' + section` when given. `requirementPath('alpha:M1E3', 'plan')` is `/requirements/alpha%3AM1E3/plan`.
- `requirements/testing/sampleList.ts` exports `sampleList(): RequirementsList`, returning a fresh object each call, built from the table above (`generated_at` `'2026-11-26T10:00:00Z'`; phases with labels Define, Plan, Build, Review, Release; `wbs_rel` `<repo>/docs/requirements/WBS.md`; `change_slug`, `requirement_revision` and `plan_revision` any stable strings). Its first line is the comment `// Test data only. Never import this module from product code.`
- `requirements/useRequirements.ts` exports `REQUIREMENTS_POLL_MS = 60_000`, `type RequirementsState` and `useRequirements(): RequirementsState`:

  ```ts
  export type RequirementsState = {
    status: 'loading' | 'ready' | 'error'
    data: RequirementsList | null
    error: string
    stale: boolean
    refreshing: boolean
    refresh: () => void
  }
  ```

  - On mount it fetches once. `status` is `loading` until that first request settles.
  - A success gives `status: 'ready'`, the data, `stale: false`, `error: ''`.
  - A failure with no data yet gives `status: 'error'`, `data: null`, and `error` set to the `Error` message, or `The requirements could not be loaded.` for anything that is not an `Error`.
  - A failure while data is already held keeps `status: 'ready'` and the data, and sets `stale: true` and `error` to the message. The next success clears both.
  - `refresh()` starts a request unless one is already in flight. `refreshing` is `true` while a request started after the first one settled is in flight.
  - Every `REQUIREMENTS_POLL_MS`, while `document.visibilityState === 'visible'`, it starts a request unless one is in flight. The `setInterval` line carries `// lc-timer-ok: polls the server for the current list`.
  - When the document becomes visible again (`visibilitychange`), it starts a request unless one is in flight.
  - On unmount it aborts the in-flight request, clears the interval and removes the listener. A request that settles after unmount, or that was aborted, changes no state and is not reported as a failure.

**Named tests** in `api/requirements.test.ts` (mock `../../../api/http` so `apiGetJson` is a `vi.fn()`):

- `asks for /api/requirements and passes the signal`
- `returns the server's phases, repos and requirements unchanged` — feed the body of `sampleList()` plus `ok: true`; the result deep-equals `sampleList()`.
- `a missing errors list becomes empty`
- `can_mutate is true only for a literal true` — `'yes'`, `1` and a missing value give `false`.
- `a body without ok true is rejected with the unreadable-list message`
- `a body whose requirements is not an array is rejected`
- `an ApiError from the transport is passed through unchanged`
- `requirementPath encodes the key once and appends the section`
- `the sample list has eleven requirements, each in one of its five phases, with unique keys`

**Named tests** in `requirements/useRequirements.test.tsx` (mock `../api/requirements` partially so only `fetchRequirements` is a `vi.fn()`; drive `document.visibilityState` with `Object.defineProperty`; use `vi.useFakeTimers()` only in the polling tests and restore real timers after each):

- `starts loading, then is ready with the data`
- `a first failure gives the error status and the message`
- `a failure that is not an Error gives the generic message`
- `refresh after a first failure loads the data`
- `a failed refresh keeps the data and marks it stale`
- `the next successful refresh clears stale and the error`
- `refreshing is true only while a later request is in flight`
- `refresh does nothing while a request is in flight` — `fetchRequirements` is called once.
- `polls on the interval while the document is visible`
- `does not poll while the document is hidden`
- `fetches again when the document becomes visible`
- `unmount aborts the request and a late result changes nothing` — the signal passed to `fetchRequirements` is aborted, and resolving the promise afterwards produces no React warning (spy on `console.error`).
- `an aborted request is not reported as a failure`

**Expected red-first failure:** both test files fail to import the modules under test (`Failed to resolve import "./requirements"` and `"./useRequirements"`).

## Do

1. Write `testing/sampleList.ts` and the two test files. Run the check command from `lenses-enterprise/`. Confirm the failure is the expected one and keep the output.
2. Write `api/requirements.ts` and `requirements/useRequirements.ts`.
3. Run the check command until green, then the type check, then lint, then the gate.

Write readable, normally formatted code. Do not compress logic onto one line to save lines.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear
```

Then the type check (vitest does not type-check), from `lenses-enterprise/`:

```
npx tsc -p tsconfig.clear.json
```

Then lint, from `lenses-enterprise/`:

```
npx eslint src/features/clear
```

Then the gate, from the repository root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh C01
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: C01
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
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
