# J03 — Process edges and node states

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P8 — Agents and Release (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: J02 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/api/processMap.ts` — `processOf` returns `{ lanes, nodes }` and ignores `edges`.
2. `lenses-enterprise/src/features/clear/agents/ProcessMap.tsx` — lanes and node labels. No svg.
3. `lenses-enterprise/src/features/clear/agents/ProcessMap.test.tsx` — the three tests. Add tests; do not weaken these.
4. `lenses/requirements/process.py` — `_EDGES`. Eight `handoff` edges along the node order, then one `retry` edge from `verify` to `assign` with label `Fix & retest`.
5. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. No new `h1`.

### Contract excerpt

The map draws the edges the body names, and a node state taken only from that node's queue. It does not read `flow-map.json`. It does not invent a `done` state: the process payload has no per-node state field. `done` waits until a later leaf has a fact to show.

`processOf` also returns `edges`. An edge is kept only when `from` and `to` are non-empty strings and `type` is `handoff` or `retry`. The copy is `{ from, to, type }` plus `label` only when `label` is a non-empty string. Do not copy `request_path` or any other field. An edge whose `from` or `to` is not a kept node id is dropped.

`ProcessMap` keeps the lanes and the node labels. After the lanes, one `svg` with `aria-label` `Process edges`. Each kept edge is a `line` with `data-from` and `data-to`. A `retry` line has `stroke-dasharray` `4 4`. Each edge's label, when present, is a `text` element. A handoff with no label has no `text`.

On each node, after the label, one word from that node's queue, in this order: any item with `failed` true → `Failed`; else any item with `retries` greater than 0 → `Retried`; else a non-empty queue → `Current`; else `Idle`.

## Allowlist

- `lenses-enterprise/src/features/clear/api/processMap.ts` — edit, copy `edges`
- `lenses-enterprise/src/features/clear/agents/ProcessMap.tsx` — edit, the svg and the state word
- `lenses-enterprise/src/features/clear/agents/ProcessMap.test.tsx` — edit, add the tests named below

## Denylist

- Any file not in the allowlist, including `App.tsx` and `AgentsPage.tsx`.
- Fetching any URL.
- Reading `flow-map.json` at runtime.
- A `done` state, a queue inspector, or a Trace control.
- Rendering `request_path`, a filesystem path, or a home directory.
- An `h1` inside `ProcessMap`.
- Weakening or deleting the three J02 tests.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** The map draws the handoff lines and the dashed fix-and-retest line, and each node shows Failed, Retried, Current, or Idle from its queue.

**Named tests** added in `ProcessMap.test.tsx`. Do not call the real `fetch`.

- `test_process_of_keeps_handoff_and_retry_edges` — edges `[{ from: 'define', to: 'plan', type: 'handoff', request_path: '/secret/edge.json' }, { from: 'verify', to: 'assign', type: 'retry', label: 'Fix & retest' }, { from: 'nope', to: 'plan', type: 'handoff' }]` with nodes `define`, `plan`, `verify`, and `assign` on lane `people` returns two edges. The first has no `request_path` and no `label`. The second is `{ from: 'verify', to: 'assign', type: 'retry', label: 'Fix & retest' }`.
- `test_the_map_draws_the_retry_edge` — render those two edges. The svg has a line `data-from` `define` `data-to` `plan` with no dash array, and a line `data-from` `verify` `data-to` `assign` whose `stroke-dasharray` is `4 4`. The svg text includes `Fix & retest`. The document does not contain `/secret`.
- `test_a_node_state_comes_from_its_queue` — four nodes on lane `people`: `execute` with queue item `failed: true`; `assign` with `retries: 1` and `failed: false`; `plan` with one item `retries: 0` and `failed: false`; `define` with an empty queue. The items show `Failed`, `Retried`, `Current`, and `Idle` in that order.

**Expected red-first failure:** `test_process_of_keeps_handoff_and_retry_edges` fails because `processOf` returns no `edges`.

## Do

1. Add the three tests. Run the check command. Confirm the expected failure and keep the output.
2. Copy edges and draw them. Show the queue-derived state word on each node.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/agents/ProcessMap.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh J03
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: J03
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
- Attempt 1. The two J02 expectations had to name `edges` and the state word, because this leaf adds both. Fable added `edges: []` on the two render fixtures that omitted it, and took `request_path` off the render edge so the model matches `ProcessEdge`. The parser test still rejects `request_path`. 6 passed in 1.8 s.
