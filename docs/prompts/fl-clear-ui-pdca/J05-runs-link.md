# J05 — Runs view and link dialog

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P8 — Agents and Release (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: J04 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/api/processMap.ts` — `processOf` returns `lanes`, `nodes`, and `edges`. It ignores `unlinked_runs`.
2. `lenses-enterprise/src/features/clear/agents/ProcessMap.test.tsx` — `test_process_of_keeps_lanes_nodes_and_queue_keys` expects the model to equal an object that ends with `edges: []`.
3. `lenses/requirements/process.py` — an unlinked run is `run_slug`, `run_id`, `verdict`, `repo`, and `commit`. It has no `request_path`.
4. `lenses-enterprise/src/features/clear/api/requirementActions.ts` — `postRequirementAction(key, route, body)`.
5. `lenses-enterprise/src/features/clear/ui/Dialog.tsx` — `Dialog({ open, onClose, title, description, children, footer })`.
6. `lenses-enterprise/src/features/clear/ui/testing/dialogStandIn.ts` — `installDialogStandIn()`. Call it once at the top of the new test file.
7. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. No new `h1`.

### Contract excerpt

`processOf` also returns `unlinked_runs`. A run is kept only when `run_slug` is a non-empty string. The copy is `{ run_slug, run_id, verdict, repo, commit }`. Each of the other four is a string, empty when missing. Do not copy `request_path` or any other field. A body with no `unlinked_runs` returns `[]`.

`RunsView({ runs, requirements })` lists those runs. It does not fetch. Mounting it on `/agents` is J06.

- An `h2` `Runs`. No `h1`.
- No runs: `No unlinked runs.`
- Each run is one item: `run_slug`, `run_id`, `verdict`, and `repo`, each only when that string is non-empty. Do not render `commit`.
- Each run has a button `Link {run_slug}`.

The button opens a dialog. Title `Link this run`. Description `Link {run_slug} to a requirement.` Children: a `combobox` named `Requirement`. Options are the `requirements` prop, sorted by `key`. The option label is `title` when that is non-empty, otherwise `key`. The option value is `key`.

Footer: `Cancel` and `Link run`. Confirm posts once through `postRequirementAction` with the selected key, route `runs/link`, and body `{ run_slug }`, then closes. Cancel closes and does not post. With no requirements, `Link run` is disabled, and the dialog shows `No requirement is available to link.`

## Allowlist

- `lenses-enterprise/src/features/clear/api/processMap.ts` — edit, copy `unlinked_runs`
- `lenses-enterprise/src/features/clear/agents/RunsView.tsx` — new
- `lenses-enterprise/src/features/clear/agents/RunsView.test.tsx` — new
- `lenses-enterprise/src/features/clear/agents/ProcessMap.test.tsx` — edit, add `unlinked_runs: []` to the one expected object in `test_process_of_keeps_lanes_nodes_and_queue_keys`

## Denylist

- Any file not in the allowlist, including `ProcessMap.tsx`, `App.tsx`, and `AgentsPage.tsx`.
- Any assertion in `ProcessMap.test.tsx` other than the `unlinked_runs` lines named in the Adjust log.
- Fetching any URL other than the one call inside `postRequirementAction`.
- Rendering `commit`, `request_path`, a filesystem path, or a home directory.
- `sessionStorage`, or a requirement key read from browser storage.
- An `h1` inside `RunsView`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** Unlinked runs are listed from the process body, and linking one posts `runs/link` only after confirm.

**Named tests** in `RunsView.test.tsx`. Call `installDialogStandIn()` once. Mock `postRequirementAction`. Do not call the real `fetch`.

- `test_process_of_keeps_an_unlinked_run` — `processOf` of a body whose `unlinked_runs` is `[{ run_slug: 'orphan-run-1', run_id: 'run-orphan-run-1-1', verdict: 'pass', repo: 'alpha', commit: 'abc', request_path: '/secret/run.json' }]` returns that run without `request_path`. A run with an empty `run_slug` is absent. A missing list is `[]`.
- `test_the_runs_view_lists_the_orphan` — render `RunsView` with that kept run and requirements `[{ key: 'alpha:M1E1', title: 'Capture the onboarding outcome' }]`. The document shows `orphan-run-1`, `run-orphan-run-1-1`, `pass`, and `alpha`. It shows neither `abc` nor `/secret`.
- `test_link_posts_only_after_confirm` — click `Link orphan-run-1`. `postRequirementAction` has not been called. The dialog shows `Link orphan-run-1 to a requirement.` Choose `Capture the onboarding outcome`. Click `Link run`. It was called once with `alpha:M1E1`, `runs/link`, and `{ run_slug: 'orphan-run-1' }`. Render again, open the dialog, click Cancel. It was not called.
- `test_link_is_disabled_without_a_requirement` — the same run and `requirements` `[]`. Open the dialog. `Link run` is disabled. The dialog shows `No requirement is available to link.` A click does not post.

**Expected red-first failure:** `RunsView.test.tsx` fails to resolve `./RunsView`.

## Do

1. Write the test file and add `unlinked_runs: []` to that one expected object. Run the check command. Confirm the expected failure and keep the output.
2. Copy `unlinked_runs` and add `RunsView` with the link dialog.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/agents/RunsView.test.tsx src/features/clear/agents/ProcessMap.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh J05
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: J05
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

- Attempt 1. The check stayed red at `expect(model).not.toHaveProperty('unlinked_runs')`. That line was written when the field was ignored. `processOf` now returns the field, and the expected object already has `unlinked_runs: []`. Delete only that `not.toHaveProperty('unlinked_runs')` line. Keep `expect(model.nodes[0]?.queue[0]).not.toHaveProperty('request_path')`. Do not change the implementation. Run the check, then the gate.
