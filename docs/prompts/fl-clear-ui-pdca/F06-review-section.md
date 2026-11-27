# F06 — Review section

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P6 — Requirement record (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: F05 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.tsx` — `assign` opens a dialog and posts on `Start the run`. `evidence` still renders `This section is not built yet.` `submit` already sends `run_id` and `commit` for `evidence.approve`.
2. `lenses-enterprise/src/features/clear/requirement/BuildSection.tsx` — how a run is shown as plain text, and how `request_path` is left out.
3. `lenses-enterprise/src/features/clear/api/requirementActions.ts` — `runOf`. `dual_wiki` is not copied.
4. `lenses/requirements/actions.py` — `_checked_shells` reads `dual_wiki.sides[].handbook_shell` and skips `none`.
5. `lenses/dual_wiki.py` — `freshness` returns `stale` and `sides`. A side may carry `in_repo`, which is a path. Do not copy or render paths.
6. `lenses-enterprise/src/features/clear/ui/Dialog.tsx` — `Dialog({ open, onClose, title, description, footer })`.
7. `lenses-enterprise/src/features/clear/ui/testing/dialogStandIn.ts` — `installDialogStandIn()`. Call it once at the top of the test file.
8. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. No new `h1`.

### Contract excerpt

The review section says whether this run can be recorded, and whether documentation is stale. It does not invent test counts, criteria totals, or file paths.

`fetchRequirement` copies `dual_wiki` as `{ stale: boolean, sides: { handbook_shell: string, fresh: boolean }[] }`. `stale` is true only when the body says so. A side is kept only when `handbook_shell` matches `/^[a-z0-9_-]{1,32}$/` and is not `none`. Anything else, including a missing object, is `{ stale: false, sides: [] }`. Do not copy `in_repo`, `notes`, or `reasons`. A body that already satisfies F01 through F05 still returns.

`ReviewSection({ run, wiki })`:

- An `h3` `Evidence`. When `run` is null, a paragraph `Evidence arrives with the run.` When `verdict` is not `pass`, a paragraph `Evidence can be approved only for a run that passed.` When `verdict` is `pass` and `commit` is empty, a paragraph `The run did not report a commit, so its evidence cannot be bound.` When `verdict` is `pass` and `commit` is not empty, a paragraph `This run can be recorded as evidence.` In the three run cases, also show `Verdict `, `Gate `, and `Commit ` the way Build does, with `(none)` for an empty field. Do not render `request_path`.
- An `h3` `Documentation`. When `wiki.stale` is true, `Documentation is stale.` Otherwise `Documentation is current.` Each side is one paragraph, `{shell} is stale.` or `{shell} is current.` from that side's `fresh` flag.

No button inside `ReviewSection`. The workspace next step remains the only docs-refresh and evidence control.

When the next action is `evidence.approve` and that button is enabled, the click opens a dialog instead of posting. Title `Record evidence`. Description `This records evidence for {run_id} at {commit}.` Confirm is `Record evidence`. Confirm posts `evidence/approve` once, with `requirement_revision`, `plan_revision`, `run_id`, and `commit` from the record, then closes. Cancel closes and does not post. A disabled evidence button does not open the dialog. `docs.refresh` still posts on the first click, with no dialog.

`RequirementWorkspace` renders `ReviewSection` for `evidence` and keeps the placeholder for `release`.

## Allowlist

- `lenses-enterprise/src/features/clear/requirement/ReviewSection.tsx` — new
- `lenses-enterprise/src/features/clear/requirement/ReviewSection.test.tsx` — new
- `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.tsx` — edit, the evidence section and the evidence dialog
- `lenses-enterprise/src/features/clear/api/requirementActions.ts` — edit, copy `dual_wiki`
- `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.test.tsx` — edit, the one evidence assertion named in the Adjust log

## Denylist

- Any file not in the allowlist, including `BuildSection.tsx` and `http.ts`.
- Any assertion in `RequirementWorkspace.test.tsx` other than the one named in the Adjust log.
- Rendering `in_repo`, `request_path`, a filesystem path, or a home directory.
- Invented test counts, criteria totals, or handbook URLs.
- A second refresh or approve button inside the section.
- An `h1` inside `ReviewSection`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** Review says whether the run can be recorded and whether documentation is stale, and evidence posts only after confirm.

**Named tests** in `ReviewSection.test.tsx`. Call `installDialogStandIn()` once. Mock `postRequirementAction` for the workspace cases. Do not call the real `fetch`.

- `test_evidence_arrives_with_the_run` — `run` null shows `Evidence arrives with the run.`
- `test_a_passing_run_can_be_recorded` — verdict `pass`, commit `abc`, gate `verify` shows `This run can be recorded as evidence.`, `Verdict pass`, `Gate verify`, and `Commit abc`. A `request_path` of `/secret/result.json` is not in the document.
- `test_a_failed_run_cannot_be_recorded` — verdict `fail` shows `Evidence can be approved only for a run that passed.`
- `test_a_pass_without_a_commit_cannot_be_bound` — verdict `pass` and commit `''` shows `The run did not report a commit, so its evidence cannot be bound.`
- `test_stale_documentation_names_the_shell` — `wiki` `{ stale: true, sides: [{ handbook_shell: 'flsw', fresh: false, in_repo: '/secret/docs/guide.md' }] }` shows `Documentation is stale.` and `flsw is stale.` The document does not contain `/secret`.
- `test_current_documentation_says_so` — `{ stale: false, sides: [] }` shows `Documentation is current.`
- `test_evidence_posts_only_after_confirm` — render `RequirementWorkspace` at `/requirements/alpha%3AM1E3/evidence` with next action `{ id: 'evidence.approve', label: 'Approve evidence', enabled: true, blocked_reason: '', section: 'evidence' }`, `can_mutate` true, and run `{ run_id: 'run-1', verdict: 'pass', gate: 'verify', commit: 'abc', request_path: '' }`. Click `Approve evidence`. `postRequirementAction` has not been called. The dialog shows `This records evidence for run-1 at abc.` Click `Record evidence`. It was called once, route `evidence/approve`, body `{ requirement_revision, plan_revision, run_id: 'run-1', commit: 'abc' }`. Render again, open the dialog, click Cancel. It was not called.
- `test_docs_refresh_posts_on_the_first_click` — the same page with next action `{ id: 'docs.refresh', label: 'Refresh documentation', enabled: true, blocked_reason: '', section: 'evidence' }`. One click calls `postRequirementAction` once, route `docs/refresh`, and no dialog titled `Record evidence` is open.
- `test_the_review_route_replaces_the_placeholder` — the evidence route does not show `This section is not built yet.`

Give the workspace record the sections, revisions, and `can_mutate` that `BuildSection.test.tsx` uses. `dual_wiki` may be omitted; the section then treats it as current with no sides.

**Expected red-first failure:** `ReviewSection.test.tsx` fails to resolve `./ReviewSection`.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Copy `dual_wiki`, add `ReviewSection`, show it for `evidence`, and open the evidence dialog before posting `evidence.approve`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/requirement/ReviewSection.test.tsx src/features/clear/requirement/BuildSection.test.tsx src/features/clear/requirement/RequirementWorkspace.test.tsx src/features/clear/api/requirementActions.test.ts
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh F06
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: F06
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

- Attempt 1. The check failed in `RequirementWorkspace.test.tsx` `test_approving_evidence_sends_the_run_and_the_commit`: Approve evidence now opens the dialog, and that file did not install the dialog stand-in, so `showModal` threw. Fable updates only that test: call `installDialogStandIn()` once in the file, click `Approve evidence`, assert no post yet, then click `Record evidence` and keep the existing route and body assertions.
