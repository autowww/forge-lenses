# J02 — Process map lanes and nodes

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P8 — Agents and Release (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: J01 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses/requirements/process.py` — `build_process` returns `lanes`, `nodes`, `edges`, and `unlinked_runs`. A node is `id`, `label`, `lane`, and `queue`. The queue item is `key`, `title`, `repo`, `epic_id`, `retries`, and `failed`. The node has no state field.
2. `lenses-enterprise/src/features/clear/api/requirementActions.ts` — `releaseOf` is the pattern for copying a small object and dropping every other field.
3. `lenses-enterprise/src/features/clear/requirement/ReleaseSection.tsx` — a section renders facts and does not fetch.
4. `docs/prompts/fl-clear-ui-pdca/_locked-design.md` — the Process map paragraph. Lanes are People, Agents, and Workcells.
5. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. No new `h1`.

### Contract excerpt

This leaf draws the three lanes and the nine nodes. It does not draw edges, open a queue, or fetch. Edges are J03. The inspector and Trace are J04. Runs are J05. Mounting the map on `/agents` is J06.

`processOf` returns `{ lanes, nodes }`. Anything else in the body is ignored, including `edges` and `unlinked_runs`.

A lane is kept only when `id` and `label` are non-empty strings. The copy is `{ id, label }`.

A node is kept only when `id` and `lane` are non-empty strings and `lane` equals a kept lane id. `label` is the string label, or the id when the label is missing or empty. The copy is `{ id, label, lane, queue }`. A queue item is kept only when `key` is a non-empty string. Its copy is `{ key, title, repo, epic_id, retries, failed }`. `title`, `repo`, and `epic_id` are strings, empty when missing. `retries` is a number, or `0` when it is not a finite number. `failed` is true only when the value is `true`. Do not copy `request_path` or any other field.

`ProcessMap({ model })` renders one `h2` `Process`. Each lane is an `h3` with that lane's label, in body order. Under it, an ordered list of that lane's nodes, in body order. Each item shows the node label. It does not show the queue, a state word, an edge, or a run.

## Allowlist

- `lenses-enterprise/src/features/clear/api/processMap.ts` — new
- `lenses-enterprise/src/features/clear/agents/ProcessMap.tsx` — new
- `lenses-enterprise/src/features/clear/agents/ProcessMap.test.tsx` — new

## Denylist

- Any file not in the allowlist, including `App.tsx`, `AgentsPage.tsx`, and `http.ts`.
- Fetching `/api/agents/process` or any other URL.
- Rendering an edge, a queue item, `unlinked_runs`, `request_path`, a filesystem path, or a home directory.
- Reading `flow-map.json` at runtime.
- An `h1` inside `ProcessMap`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** The map shows the three lanes and their nodes from the process body, and it keeps no path.

**Named tests** in `ProcessMap.test.tsx`. Do not call the real `fetch`.

- `test_process_of_keeps_lanes_nodes_and_queue_keys` — a body with the three lanes and a `define` node whose queue is `[{ key: 'alpha:M1E1', title: 'Capture the onboarding outcome', repo: 'alpha', epic_id: 'M1E1', retries: 0, failed: false, request_path: '/secret/result.json' }]` plus `edges: []` returns lanes People, Agents, and Workcells, one node `define` with that queue item and no `request_path` property, and no `edges` property.
- `test_process_of_drops_a_node_on_an_unknown_lane` — a node with `lane: 'fleet'` is absent. A lane with an empty label is absent.
- `test_the_map_lists_each_lane_and_its_nodes` — render `ProcessMap` with lanes people/People, agents/Agents, workcells/Workcells and nodes define/Define outcome/people, plan/Draft plan/agents, execute/Implement & run/workcells, in that order. The document has one `h2` `Process`. Under People, the only node text is `Define outcome`. Under Agents, `Draft plan`. Under Workcells, `Implement & run`. The document does not contain `/secret` or `request_path`.

**Expected red-first failure:** `ProcessMap.test.tsx` fails to resolve `./ProcessMap`.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Add `processOf` and `ProcessMap`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/agents/ProcessMap.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh J02
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: J02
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
