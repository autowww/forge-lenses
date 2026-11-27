# J04 — Queue inspector and Trace

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P8 — Agents and Release (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: J03 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/agents/ProcessMap.tsx` — lanes, node labels, a state word, and an svg. One `h2`, `Process`.
2. `lenses-enterprise/src/features/clear/agents/ProcessMap.test.tsx` — six tests. Add tests. Do not weaken these. The lane heading list is exactly People, Agents, Workcells.
3. `lenses-enterprise/src/features/clear/api/processMap.ts` — a node queue item is `key`, `title`, `repo`, `epic_id`, `retries`, `failed`. An edge is `from`, `to`, `type`, and an optional `label`.
4. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. No new `h1`. The inspector adds no `h2` and no `h3`.

### Contract excerpt

Selecting a step opens its queue. Tracing a requirement follows the one node whose queue holds that key. The map does not fetch, and it does not invent a handoff sentence from anywhere but `model.edges`.

Each node label is a `button` whose accessible name is the label alone. The state word stays outside the button. `aria-pressed` is true only for the step the inspector is showing.

The inspector is a `section` with `aria-label` `Queue`.

- Nothing selected and Trace is all: `Select a step to see its queue.`
- A selected step with an empty queue: the node label, then `No requirements are at this step.`
- A selected step with items: the node label, then one line per item, `{title} {key}`. When `title` is empty, the line is the key once. Append ` Failed` when `failed` is true. Append ` Retries {n}` when `retries` is greater than 0. Both can appear, Failed first.
- Outgoing edges of the shown step, in model order. `handoff` → `Hands off to {target label}.` `retry` → its `label` when present, then `Returns to {target label}.` The target label is the node's label, or the edge's `to` id when that node is absent. No outgoing edge → `This step has no handoff.`

`Trace` is a `combobox` with that accessible name. The first option is `All requirements` with value `""`. Then one option per distinct queue key, sorted by key. The option label is the title, or the key when the title is empty.

Choosing a key ignores node clicks. The inspector shows the first node in model order whose queue contains that key, and only that item. That node's button is pressed. When a later render moves the key to another queue, the inspector shows the new node. A key in no queue shows `This requirement is not on the map.` and no button is pressed.

Do not render `request_path`, `repo`, or `epic_id`.

## Allowlist

- `lenses-enterprise/src/features/clear/agents/ProcessMap.tsx` — edit, the node button, the inspector, and Trace
- `lenses-enterprise/src/features/clear/agents/ProcessMap.test.tsx` — edit, add the tests named below

## Denylist

- Any file not in the allowlist, including `processMap.ts`, `App.tsx`, and `AgentsPage.tsx`.
- Fetching any URL.
- A heading inside the inspector.
- Rendering `request_path`, `repo`, `epic_id`, a filesystem path, or a home directory.
- An invented handoff description that is not one of the sentences above.
- Weakening or deleting the six existing tests.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** A step click lists that step's queue and its handoff, and Trace follows one requirement onto the node that currently holds it.

**Named tests** added in `ProcessMap.test.tsx`. Use `render` and `rerender`. Do not call the real `fetch`.

Build this model in the tests. Lanes: one, people/People. Nodes: `define` / `Define outcome` with queue item `{ key: 'alpha:M1E1', title: 'Capture the onboarding outcome', repo: 'alpha', epic_id: 'M1E1', retries: 0, failed: false, request_path: '/secret/queue.json' }`, and `execute` / `Implement & run` with an empty queue. Edges: one handoff `define` → `execute`. Give every model `edges`, including `[]` where there are none, so the prop matches `ProcessModel`.

- `test_selecting_a_node_opens_its_queue` — before a click, the queue region says `Select a step to see its queue.` Click `Define outcome`. The region contains `Define outcome`, `Capture the onboarding outcome alpha:M1E1`, and `Hands off to Implement & run.` It does not contain `No requirements are at this step.` The `Define outcome` button is pressed. The document contains neither `/secret` nor `request_path`. Click `Implement & run`. The region contains `No requirements are at this step.` and `This step has no handoff.` It does not contain `Capture the onboarding outcome`.
- `test_trace_follows_the_requirement` — choose `Capture the onboarding outcome` in Trace. The region contains `Define outcome` and the queue line, and the Define button is pressed. Click `Implement & run`. The region still contains `Define outcome` and the queue line. Rerender with the same key only on `execute` (define's queue empty, the handoff still define → execute). The region contains `Implement & run`, the queue line, and `This step has no handoff.` The Implement button is pressed. The Define button is not pressed.
- `test_a_missing_trace_is_not_on_the_map` — render a model whose only queue item is `alpha:M1E1` on `define`. Choose that option. Rerender with both queues empty, leaving the Trace selection in place. The region says `This requirement is not on the map.` No node button is pressed.

**Expected red-first failure:** `test_selecting_a_node_opens_its_queue` throws because there is no button named `Define outcome`.

## Do

1. Add the three tests. Run the check command. Confirm the expected failure and keep the output.
2. Add the node button, the queue inspector, and Trace inside `ProcessMap`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/agents/ProcessMap.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh J04
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: J04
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
