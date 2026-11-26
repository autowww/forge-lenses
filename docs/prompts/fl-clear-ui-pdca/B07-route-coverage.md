# B07 — One declared outcome for each of the 64 legacy routes

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P2 — Shell and tokens (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: B06 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `docs/design/ux-interface/clear-ui/legacy-route-map.json` — the contract: 64 entries under `routes`, each with `legacy_id`, `legacy_route`, `source_disposition` (`replace`, `fold`, `keep`, `stay-optional`, `leave`) and `proposed_route` (null for `stay-optional` and `leave`).
2. `lenses-enterprise/src/features/clear/shell/clearRoutes.ts` — `clearRedirectTarget`, from B06.
3. `lenses-enterprise/src/App.tsx` lines 171 to 251 — the route table the last test reads as text.
4. `lenses-enterprise/src/blueprints-wizard/clarificationMerge.golden.test.ts` lines 1 to 10 — how a test in this repo reads a file from disk.

### Contract excerpt

No legacy route is deleted silently. Each has exactly one outcome:

- `redirect` — the old URL redirects now. `to` is where the sample URL lands; `target` is the contract's proposed route pattern.
- `same` — the path is unchanged and is a clear destination.
- `fold` — the screen will be folded into `target` by a later phase (`lands`). Until then the legacy page is served at the legacy path inside the clear shell. Nothing redirects yet.
- `optional` — stays at its path inside the clear shell; it gets a feature-gated entry in P10.
- `leave` — stays untouched.

The outcomes, by `legacy_id`:

| Outcome | Ids |
|---|---|
| `redirect` to `/requirements` | `home`, `spec-board`, `plan`, `plan-today`, `today` |
| `redirect` to `/repos` | `projects` |
| `redirect` to `/repos/alpha` (sample) | `project-detail` |
| `redirect` to `/ship/environments` | `environments` |
| `redirect` to `/ship/pipeline` | `deploy` |
| `redirect` to `/ship/flows` | `flows` |
| `redirect` to `/agents` | `agent-runtime` |
| `redirect` to `/settings/models` | `settings-llm` |
| `redirect` to `/settings/setup` | `wizards` |
| `same` | `settings-fleet`, `settings-features` |
| `fold`, lands `P6` | `plan-story`, `plan-source`, `wbs`, `wbs-view`, `docs-health`, `workspace-md`, `methodology-evidence`, `rollout`, `foundry-run` |
| `fold`, lands `P8` | `project-forge-run`, `docs-health-session`, `agentic-bridge`, `foundry` |
| `fold`, lands `P9` | `project-branching` |
| `optional` | every entry whose disposition is `stay-optional` (30) |
| `leave` | every entry whose disposition is `leave` (5) |

`target` is the contract's `proposed_route` for that id, with three exceptions, because the contract gives every settings screen the Settings slot's default route while the screen map gives each its own path: `settings-fleet` targets `/settings/fleet`, `settings-features` targets `/settings/features`, `wizards` targets `/settings/setup`.

Sample URLs replace parameters with fixed values: `:name` `alpha`, `:id` `1`, `:jobId` `job-1`, `:runId` `run-1`, `:sessionId` `s1`, `:entityId` `e1`, `:slug` `hello`, `:site` `site`, `:flowId` `flow-1`, and a trailing `*` with `index.html`. A route with a query (`/plan?tab=story`) keeps it.

## Allowlist

- `lenses-enterprise/src/features/clear/shell/legacyRouteOutcomes.ts` — new
- `lenses-enterprise/src/features/clear/shell/legacyRouteOutcomes.test.ts` — new

## Denylist

- Any file not in the allowlist, including `clearRoutes.ts`, `App.tsx`, the JSON contract, `STATUS.md`, `ORDER.txt`, other leaf files and this file. If a test shows that `clearRedirectTarget` or `App.tsx` disagrees with the table above, stop and report it under OPEN QUESTIONS; do not bend the table or the test to fit.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- Importing the JSON contract into product code (`legacyRouteOutcomes.ts` is a hand-written table; only the test reads the JSON).
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `legacyRouteOutcomes.ts` exports:
  - `type LegacyOutcome = { kind: 'redirect'; to: string; target: string } | { kind: 'same'; target: string } | { kind: 'fold'; target: string; lands: 'P6' | 'P8' | 'P9' } | { kind: 'optional' } | { kind: 'leave' }`
  - `type LegacyRoute = { id: string; route: string; sample: string; outcome: LegacyOutcome }`
  - `LEGACY_ROUTES: readonly LegacyRoute[]` — 64 entries in the contract's order.
  - `TARGET_EXCEPTIONS: Readonly<Record<string, string>>` — the three ids above, each with a one-sentence reason.
- The file imports nothing except types. It is under 200 lines.

**Named tests** in `legacyRouteOutcomes.test.ts` (read the JSON with `node:fs`, resolving `../../../../../docs/design/ux-interface/clear-ui/legacy-route-map.json` from the test file):

- `covers exactly the 64 routes of the contract` — the id lists are equal, in order, and the length is 64.
- `route strings equal the contract`.
- `dispositions agree` — `stay-optional` is `optional`; `leave` is `leave`; `replace`, `keep` and `fold` are one of `redirect`, `same`, `fold`.
- `targets equal the proposed routes except the documented exceptions` — and `TARGET_EXCEPTIONS` has exactly the three ids.
- `the outcome table matches the leaf` — a literal map in the test from id to kind for the 29 non-optional, non-leave ids, with `to` for the redirects and `lands` for the folds, exactly as in the table above.
- `every sample matches its route pattern` — turn the route into a pattern (`:param` matches one segment, `*` matches the rest) and match the sample's path; a query in the route must be in the sample.
- `redirect samples land where the table says` — `clearRedirectTarget(path, search)` equals `to`.
- `same, fold, optional and leave samples do not redirect` — `clearRedirectTarget` returns null for each.
- `every landing path is routable` — read `src/App.tsx` as text, collect every `path="…"` value, and require that each landing path (the `to` of a redirect, otherwise the sample's path) matches at least one of them. Leave the catch-all `*` and the layout route `/` out of the collected patterns, or the test proves nothing. The Blueprints wizard routes are nested: add the two joined patterns `blueprints/wizard` and `blueprints/wizard/session/:sessionId` explicitly, with a comment saying why.
- `folds name the phase that completes them` — every fold's `lands` is `P6`, `P8` or `P9`.

**Expected red-first failure:** the test file fails to import `./legacyRouteOutcomes`.

## Do

1. Write the test file with every named test. Run the check command from `lenses-enterprise/`. Confirm it fails for the expected reason and keep the output.
2. Write `legacyRouteOutcomes.ts`.
3. Run the check command until green, then the lint command, then the gate command.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/shell/legacyRouteOutcomes.test.ts
```

Then, from `lenses-enterprise/`:

```
npx eslint src/features/clear/shell
```

Then the gate, from the repository root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh B07
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: B07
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
