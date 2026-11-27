# F05 — Build section

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P6 — Requirement record (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: F04 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.tsx` — `submit` posts the next action. `plan` renders `PlanSection`. `agent` still renders `This section is not built yet.`
2. `lenses-enterprise/src/features/clear/api/requirementActions.ts` — `RequirementRun` and `postRequirementAction`. `run` is cast as a whole object. `element_url` is not copied.
3. `lenses/requirements/actions.py` — `record_element_event`. `kind` is `prepared` or `copied`. The body also needs `correlation_id`, one line of 1 to 128 characters. A requirement with no run is refused. Sending is not a kind Lenses records.
4. `lenses-enterprise/src/features/clear/ui/Dialog.tsx` — `Dialog({ open, onClose, title, description, children, footer })`.
5. `lenses-enterprise/src/features/clear/ui/testing/dialogStandIn.ts` — `installDialogStandIn()`. Call it once at the top of the test file.
6. `lenses-enterprise/src/features/clear/ui/Button.tsx` — a disabled button does not call `onClick`.
7. `lenses-enterprise/src/features/clear/requirement/PlanSection.tsx` — plain text, headings start at `h3`, no button inside the section.
8. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. Do not add an `h1`.

### Contract excerpt

The build section shows the run the server already has, records an Element prepare or copy, and asks before assigning. It does not invent a timeline, an agent name, or a start time.

`fetchRequirement` copies `element_url` with the same string rule as `title`. `run` is `null` unless the body value is an object; then `run_id`, `verdict`, `gate`, `commit`, and `request_path` are strings, or `''` when the field is not a string. A body that already satisfies F01 through F04 still returns.

`BuildSection({ run, elementUrl, canMutate, posting, onHandoff })` :

- When `run` is `null`: one paragraph, `The work has not started yet.` No handoff buttons and no link.
- When `run` is set: an `h3` `Run`, then four paragraphs, `Run `, `Verdict `, `Gate `, and `Commit `, each followed by the field or `(none)` when that field is empty. Do not render `request_path`.
- An `h3` `Element` only when a run is set. A link `Open in Element` only when `elementUrl` starts with `https://` or `http://` and contains no whitespace. The link opens a new tab (`target="_blank"`, `rel="noopener noreferrer"`). Any other value, including `javascript:`, is not a link.
- Two buttons, `Prepare reply` and `Copy reply`, only when a run is set. They call `onHandoff('prepared')` and `onHandoff('copied')`. While `posting` is true, or when `canMutate` is false, they are disabled. A read-only pair shows `You have read-only access to this repository.`

`RequirementWorkspace` renders `BuildSection` for `agent` and keeps the placeholder for `evidence` and `release`. Define and Plan stay as they are.

A handoff posts `element/event` with `{ kind, correlation_id }`. `correlation_id` is `crypto.randomUUID()`. A status `200` whose body has `ok: true` shows `Lenses recorded that the reply was prepared.` or `Lenses recorded that the reply was copied.` and calls `refresh`. Any other status shows `body.detail` when that is a string, otherwise `The action was not recorded.` A second click before the post settles does not post again.

When the next action is `assign` and the button is enabled, that click opens a dialog instead of posting. The dialog is titled `Assign an agent`, describes `This starts a run for the current plan.`, and its confirm button is `Start the run`. Confirm posts `assign` once, with `{ requirement_revision, plan_revision }` from the record, then closes. Cancel closes and does not post. A disabled Assign button does not open the dialog.

## Allowlist

- `lenses-enterprise/src/features/clear/requirement/BuildSection.tsx` — new
- `lenses-enterprise/src/features/clear/requirement/BuildSection.test.tsx` — new
- `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.tsx` — edit, the agent section and the assign dialog
- `lenses-enterprise/src/features/clear/api/requirementActions.ts` — edit, `element_url` and the run fields

## Denylist

- Any file not in the allowlist, including `RequirementWorkspace.test.tsx`, `PlanSection.tsx`, and `http.ts`.
- Rendering `request_path`, a filesystem path, or a home directory.
- A kind other than `prepared` or `copied`. Do not record `sent` or `acknowledged`.
- Invented timeline rows, agent names, or clock times.
- An `h1` inside `BuildSection`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** Build shows the run's verdict, gate, and commit, records one prepare or copy, and assign posts only after confirm.

**Named tests** in `BuildSection.test.tsx`. Call `installDialogStandIn()` once. Mock `postRequirementAction` on the workspace tests. Do not call the real `fetch`.

- `test_a_requirement_without_a_run_has_not_started` — `run` null shows `The work has not started yet.` and no button.
- `test_the_run_shows_verdict_gate_and_commit` — run `{ run_id: 'run-1', verdict: 'pass', gate: 'verify', commit: 'abc', request_path: '/secret/workcell-request.json' }` shows `Run run-1`, `Verdict pass`, `Gate verify`, and `Commit abc`. The document does not contain `request_path` or `/secret`.
- `test_prepare_and_copy_call_the_handoff` — the two buttons call `onHandoff` with `prepared` and `copied`.
- `test_element_opens_only_for_an_http_link` — `https://element.example/room` is a link named `Open in Element` with `target="_blank"`. `javascript:alert(1)` is not a link.
- `test_a_read_only_handoff_does_not_call` — `canMutate` false: both buttons are disabled, a click calls `onHandoff` zero times, and the read-only sentence is shown.
- `test_assign_posts_only_after_confirm` — render `RequirementWorkspace` at `/requirements/alpha%3AM1E3/agent` with a ready record whose next action is `{ id: 'assign', label: 'Assign agent', enabled: true, blocked_reason: '', section: 'agent' }`, `can_mutate` true, and `run` null. Click `Assign agent`. `postRequirementAction` has not been called, and the dialog shows `This starts a run for the current plan.` Click `Start the run`. It was called once, with route `assign` and body `{ requirement_revision, plan_revision }` from the record. Render again, click `Assign agent`, then Cancel. It was not called.
- `test_a_handoff_posts_one_element_event` — the same workspace with a run `{ run_id: 'run-1', verdict: 'pass', gate: 'verify', commit: 'abc', request_path: '' }`. Two clicks on `Prepare reply` before the post resolves call `postRequirementAction` once, route `element/event`, body `kind` `prepared` and `correlation_id` matching `/^[0-9a-f-]{36}$/`. A resolved `{ status: 200, body: { ok: true } }` shows `Lenses recorded that the reply was prepared.` and calls `refresh`.
- `test_the_build_route_replaces_the_placeholder` — the agent route with `run` null does not show `This section is not built yet.`

Mock `./useRequirement` the way `PlanSection.test.tsx` does for the workspace cases. Give the record the fields that record already has (`sections` with `agent` current, revisions, `can_mutate`).

**Expected red-first failure:** `BuildSection.test.tsx` fails to resolve `./BuildSection`.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Copy `element_url`, normalize `run`, add `BuildSection`, show it for `agent`, and open the assign dialog before posting `assign`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/requirement/BuildSection.test.tsx src/features/clear/requirement/RequirementWorkspace.test.tsx src/features/clear/requirement/PlanSection.test.tsx src/features/clear/api/requirementActions.test.ts
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh F05
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: F05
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
