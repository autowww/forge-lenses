# H04 — Process map endpoint

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P7 — Release and process (backend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: H03 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

## Read first

1. `lenses/requirements/process.py` — `NODE_IDS` and `node_states`. Add the payload beside them.
2. `docs/design/ux-interface/clear-ui/flow-map.json` — lane ids, node labels, and edges, including the retry edge. Do not read this file at runtime.
3. `lenses/requirements/read_model.py` — `build_requirements_list` and `run_summary`. A summary's `request_path` must not be copied into this payload.
4. `lenses/requirements/ledger.py` — `read_events`, `append_event`.
5. `lenses/serve.py` — the `GET` block that calls `handle_requirements_get`. Add one block after it and change nothing else in this file.
6. `tests/test_requirements_http.py` — `_capture` and `use_file_check_validate`. Copy what you need. Do not import from this module.
7. `tests/fixtures/clear_ui_workspace/build_workspace.py` — `orphan-run-1` has repo `alpha`, no `epic_id`, and a passing result. Other runs name an Epic.
8. `generator/export_api_routes_docs.py` — regenerates `docs/generated/api-routes.json` and `api-routes.md` from `serve.py`.

### Contract excerpt

`GET /api/agents/process` returns one JSON object:

- `ok` is true.
- `lanes` is `people` / `People`, `agents` / `Agents`, `workcells` / `Workcells`, in that order. Each item is `{"id", "label"}`.
- `nodes` is one item per `NODE_IDS`, in that order. Each item is `{"id", "label", "lane", "queue"}`. Labels and lanes are: `define` Define outcome / `people`, `plan` Draft plan / `agents`, `approve` Approve plan / `people`, `assign` Prepare work / `agents`, `execute` Implement & run / `workcells`, `verify` Test & check docs / `agents`, `evidence` Accept evidence / `people`, `release` Approve release / `people`, `deploy` Deploy & verify / `workcells`.
- `edges` is the eight handoffs `define→plan`, `plan→approve`, `approve→assign`, `assign→execute`, `execute→verify`, `verify→evidence`, `evidence→release`, `release→deploy`, each `{"from", "to", "type": "handoff"}`, then one retry `{"from": "verify", "to": "assign", "type": "retry", "label": "Fix & retest"}`.
- `unlinked_runs` is sorted by `run_slug`. Each item is `{"run_slug", "run_id", "verdict", "repo", "commit"}`.

A requirement is taken from `build_requirements_list` (so a repository the caller cannot read is absent). Its events go through `node_states`. It is placed only in the queue of the node whose `state` is `current`. No current node means it is in no queue. Queue items are `{"key", "title", "repo", "epic_id", "retries", "failed"}`, sorted by `key`. `retries` is that requirement's `assign` retries. `failed` is true only when its `verify` state is `failed`. `title`, `repo`, and `epic_id` come from the list item.

A directory of `.lenses-local/epic-runs/` is an unlinked run when `run_summary` returns a summary, `launch_pack.epic_id` is missing or blank, and no readable requirement has a `run.linked` event whose payload `run_slug` is that directory name. A non-empty `launch_pack.repo` that the caller cannot read is omitted. Copy `run_id`, `verdict`, and `commit` from the summary. Do not copy `request_path`, `gate`, or any absolute path.

`handle_process_get` returns false for every other path and sends nothing. The `serve.py` hook only resolves access and calls that function.

## Allowlist

- `lenses/requirements/process.py` — edit
- `lenses/serve.py` — edit (one dispatch hook)
- `tests/test_requirements_process_get.py` — new
- `docs/generated/api-routes.json` — regenerated
- `docs/generated/api-routes.md` — regenerated
- `docs/generated/openapi.json` — regenerated

## Denylist

- Any file not in the allowlist.
- Logic in `serve.py` beyond the dispatch hook.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`, or editing an existing test.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** the fixture's queues are empty because its requirements have no ledger events. `orphan-run-1` is the only unlinked run. A `requirement.created` event places that requirement on `define`. A repository the caller cannot read contributes neither a queue item nor an unlinked run.

**Named tests** in `tests/test_requirements_process_get.py`. Each test that builds the fixture calls `use_file_check_validate`. Call `handle_process_get` directly.

- `test_the_process_lists_nodes_edges_and_the_orphan_run` — `200`. Nine node ids in `NODE_IDS` order, three lanes, nine edges, and the retry edge's label is `Fix & retest`. Every queue is empty. `unlinked_runs` is exactly one row: `run_slug` `orphan-run-1`, `run_id` `run-orphan-run-1-1`, `verdict` `pass`, `repo` `alpha`, and a non-empty `commit`. The JSON text of the body contains neither `request_path` nor `/home`. `epic-m1e7` is not an unlinked run slug.
- `test_a_created_requirement_is_queued_on_define` — append `requirement.created` for `alpha:M1E1` with actor `local-dev@lenses.loopback`. The `define` queue is one item: key `alpha:M1E1`, title `Capture the onboarding outcome`, repo `alpha`, epic id `M1E1`, retries `0`, failed false. Every other queue is empty.
- `test_an_unreadable_repository_is_omitted` — append `requirement.created` for `alpha:M1E1` and `beta:M1E3`. Pass an `access_for` that can read `alpha` and cannot read `beta`. The only queued key is `alpha:M1E1`. No unlinked run has repo `beta`.
- `test_other_paths_are_not_handled` — `/api/requirements` and `/api/agents` return false and send nothing.

**Expected red-first failure:** `ImportError: cannot import name 'handle_process_get' from 'lenses.requirements.process'`.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Add `build_process` and `handle_process_get`. Add the `serve.py` hook.
3. From the repo root, one command per turn: `python3 generator/export_api_routes_docs.py`, then `python3 generator/export_openapi.py`. If either writes a file that is not in the allowlist, stop and report it.
4. Run the check command until green, then the gate.

## Check

One command, under 30 seconds:

```
python3 -m pytest tests/test_requirements_process_get.py -q
```

Then the gate:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh H04
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: H04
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

- Attempt 1: the hook was placed after the requirements block, as the leaf said. `handle_agentic_b3_get` already answers every `/api/agents` path, including `/api/agents/process`, and returns true. The new hook never ran. The hook now stands immediately before `path.startswith("/api/agents")`. A test checks that order.
