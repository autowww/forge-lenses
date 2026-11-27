# H03 — Process node state from the ledger

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P7 — Release and process (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: H02 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `docs/design/ux-interface/clear-ui/flow-map.json` — `nodes`, the retry edge, and `production_note`. The file is a sample. Do not read it at runtime.
2. `lenses/requirements/ledger.py` — `read_events` returns oldest first. This leaf does not call it.
3. `lenses/requirements/release.py` — `release.requested` records a request. It does not complete a deploy.

### Contract excerpt

`node_states(events)` is a pure function. It reads no file and writes nothing. `events` is oldest first. A value that is not a dict, or a dict whose `type` is not one of the progress types below, changes nothing. `element.prepared`, `element.copied`, and `docs.refresh_requested` are not progress types.

`NODE_IDS` is `define`, `plan`, `approve`, `assign`, `execute`, `verify`, `evidence`, `release`, `deploy`, in that order. The result is one row per id, in that order: `{"id", "state", "retries"}`. `state` is `idle`, `current`, `done`, `failed`, or `retried`. `retries` is `0` on every node except `assign`, where it is the number of `fix.requested` events in the list.

The latest progress event decides the picture. Progress types and the node that is `current`:

| Latest type | Current node |
|---|---|
| `requirement.created` | `define` |
| `plan.requested` | `plan` |
| `plan.approved` | `assign` |
| `run.assigned` | `execute` |
| `run.linked` | `execute` |
| `fix.requested` | `execute` |
| `evidence.approved` | `release` |
| `release.requested` | `deploy` |

No progress event: every state is `idle`.

Otherwise exactly one state is `current`. Every node before it is `done`, and every node after it is `idle`, with two exceptions used only when the latest progress event is `fix.requested`:

- `assign` is `retried`, not `done`
- `verify` is `failed`, not `idle`

A later `evidence.approved` or `release.requested` clears that failure: `verify` is `done` because it is before `release` or `deploy`. `assign` is then `done` as well, and its `retries` count remains.

`deploy` is `current` after `release.requested`. There is no state named `complete`.

## Allowlist

- `lenses/requirements/process.py` — new
- `tests/test_requirements_process_nodes.py` — new

## Denylist

- Any file not in the allowlist, including `http.py`, `serve.py`, and `flow-map.json`.
- A route. `GET /api/agents/process` is H04.
- Reading `flow-map.json` from product code.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or editing an existing test.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** nine nodes come back in `NODE_IDS` order. A fix leaves `verify` failed and `assign` retried. Evidence accepted after that fix clears the failure. A release request puts `deploy` on `current` and never on a complete state.

**Named tests** in `tests/test_requirements_process_nodes.py`. Pass event dicts. Do not build the fixture.

- `test_nine_nodes_are_named_in_order` — `NODE_IDS` is the nine ids in the contract order. `node_states([])` returns those ids, every `state` `idle`, every `retries` `0`.
- `test_creating_a_requirement_is_on_define` — one `requirement.created` makes `define` `current` and the other eight `idle`.
- `test_an_approved_plan_waits_to_be_assigned` — `requirement.created`, `plan.requested`, `plan.approved`. `define`, `plan`, and `approve` are `done`. `assign` is `current`. The rest are `idle`.
- `test_an_assignment_is_on_execute` — those three plus `run.assigned`. `assign` is `done`. `execute` is `current`.
- `test_a_linked_run_is_on_execute` — the same three plus `run.linked` instead of `run.assigned`. `assign` is `done`. `execute` is `current`.
- `test_a_fix_fails_verify_and_retries_assign` — the assignment events plus one `fix.requested`. `assign` is `retried` with `retries` `1`. `execute` is `current`. `verify` is `failed`. `evidence`, `release`, and `deploy` are `idle`.
- `test_two_fixes_count_two_retries` — two `fix.requested` events after the assignment. `assign` `retries` is `2` and its state is `retried`. `verify` is `failed`.
- `test_accepted_evidence_clears_the_failure` — the one-fix sequence plus `evidence.approved`. `assign` is `done` with `retries` `1`. `verify` and `evidence` are `done`. `release` is `current`. `deploy` is `idle`.
- `test_a_release_request_is_on_deploy` — that evidence sequence plus `release.requested`. `release` is `done`. `deploy` is `current`. No row has state `complete`.
- `test_element_and_docs_events_do_not_move_the_node` — `plan.approved` as the latest progress event, then `element.prepared` and `docs.refresh_requested`. The picture is the approved-plan picture.

**Expected red-first failure:** `ModuleNotFoundError: No module named 'lenses.requirements.process'`.

## Do

1. Write the test file with every named test. Run the check command. Confirm the expected failure and keep the output.
2. Add `NODE_IDS` and `node_states` in `lenses/requirements/process.py`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_process_nodes.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh H03
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: H03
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
