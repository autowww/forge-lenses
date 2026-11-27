# J01 — Release section

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P8 — Agents and Release (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: G7 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.tsx` — `release` is not in `ACTION_ROUTES`. `submit` returns before posting it. `NextStep` always disables that button. The release route renders `This section is not built yet.`
2. `lenses-enterprise/src/features/clear/requirement/ReviewSection.tsx` — a section states facts and has no button. Evidence posts only from the workspace dialog.
3. `lenses-enterprise/src/features/clear/api/requirementActions.ts` — `fetchRequirement` does not copy `release`. `runOf` is the pattern for a small object.
4. `lenses/requirements/release.py` — `RELEASE_STATES` is the eight words. `release_snapshot` is `null` or `{state, run_id, commit}`. Today a recorded request has state `requested`. The other seven words are still valid and must be shown when the body carries them.
5. `lenses-enterprise/src/features/clear/ui/Dialog.tsx` — `Dialog({ open, onClose, title, description, footer })`.
6. `lenses-enterprise/src/features/clear/ui/testing/dialogStandIn.ts` — `installDialogStandIn()` is already called in the workspace test.
7. `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.test.tsx` — `test_release_is_not_posted` is the one test this leaf replaces.
8. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. No new `h1`.

### Contract excerpt

The release section says whether a release was requested and which of the eight states it is in. It does not invent an environment, a flow name, a rollout id, or a clock time. The API does not send those.

`fetchRequirement` copies `release` through `releaseOf`. `release` on `RequirementRecord` is optional (`release?: RequirementRelease | null`) so existing fixtures keep compiling. `fetchRequirement` always sets it. `releaseOf` returns `null` unless the value is an object whose `state` is one of `requested`, `awaiting_reply`, `queued`, `running`, `verifying`, `complete`, `failed`, `rolled_back`. The copy is exactly `{ state, run_id, commit }`, each string, empty when missing. Do not copy `request_path` or any other field. A body that already satisfies F01 through F06 still returns.

`ReleaseSection({ release })`:

- An `h3` `Release`.
- When `release` is null or omitted, one paragraph `A release has not been requested.` No run line and no commit line.
- Otherwise one paragraph for the state, then `Run ` and `Commit ` the way Review shows a field, with `(none)` for an empty string:
  - `requested` — `A release has been requested.`
  - `awaiting_reply` — `The release is waiting for a reply.`
  - `queued` — `The release is queued.`
  - `running` — `The release is running.`
  - `verifying` — `The release is being verified.`
  - `complete` — `The release is complete.`
  - `failed` — `The release failed.`
  - `rolled_back` — `The release was rolled back.`

No button inside `ReleaseSection`. The workspace next step remains the only release control.

Add `release: 'release'` to `ACTION_ROUTES`. Remove the early return that skips `release`, and remove the `NextStep` branch that always disables it. Delete `RELEASE_UNAVAILABLE`. When the action is `release`, `submit` adds `commit` from `record.run?.commit ?? ''` beside the two revisions.

When the next action is `release` and that button is enabled, the click opens a dialog instead of posting. Title `Request release`. Description `This requests a release of {commit}.` Use `(none)` when the commit is empty. Confirm is `Request release`. Confirm posts `release` once, with `requirement_revision`, `plan_revision`, and `commit`, then closes. Cancel closes and does not post. A disabled release button does not open the dialog.

`RequirementWorkspace` renders `ReleaseSection` for `release` and passes `record.release ?? null`.

## Allowlist

- `lenses-enterprise/src/features/clear/requirement/ReleaseSection.tsx` — new
- `lenses-enterprise/src/features/clear/requirement/ReleaseSection.test.tsx` — new
- `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.tsx` — edit, the release section and the release dialog
- `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.test.tsx` — edit, replace only `test_release_is_not_posted`
- `lenses-enterprise/src/features/clear/api/requirementActions.ts` — edit, copy `release`

## Denylist

- Any file not in the allowlist, including the other section tests and `http.ts`.
- Any assertion in `RequirementWorkspace.test.tsx` other than replacing `test_release_is_not_posted`.
- An environment picker, a flow name, a rollout id, `Production`, `REL-`, or a sample clock time.
- Rendering `request_path`, a filesystem path, or a home directory.
- A second release button inside the section.
- An `h1` inside `ReleaseSection`.
- Making `release` a required field on `RequirementRecord`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** The release section names the eight states from the record, and a release posts only after confirm.

**Named tests** in `ReleaseSection.test.tsx`, plus the one replacement in `RequirementWorkspace.test.tsx`. Call `installDialogStandIn()` once in the new file. Mock `postRequirementAction` for the workspace case. Do not call the real `fetch`.

- `test_a_release_has_not_been_requested` — `release` null shows `A release has not been requested.` and does not show `Run `.
- `test_a_requested_release_names_the_run` — `{ state: 'requested', run_id: 'run-1', commit: 'abc' }` shows `A release has been requested.`, `Run run-1`, and `Commit abc`.
- `test_each_release_state_has_a_sentence` — the other seven states show the seven sentences in the contract.
- `test_release_of_drops_anything_except_state_run_and_commit` — `releaseOf({ state: 'requested', run_id: 'run-1', commit: 'abc', request_path: '/secret/result.json' })` equals `{ state: 'requested', run_id: 'run-1', commit: 'abc' }`. `releaseOf({ state: 'Production', run_id: 'run-1', commit: 'abc' })` is `null`. `releaseOf(null)` is `null`.
- `test_release_posts_only_after_confirm` — render `RequirementWorkspace` at `/requirements/alpha%3AM1E3/release` with next action `{ id: 'release', label: 'Prepare release', enabled: true, blocked_reason: '', section: 'release' }`, `can_mutate` true, and run `{ run_id: 'run-1', verdict: 'pass', gate: 'verify', commit: 'abc', request_path: '/secret/result.json' }`. The page does not show `This section is not built yet.` or `/secret`. Click `Prepare release`. `postRequirementAction` has not been called. The dialog shows `This requests a release of abc.` Click `Request release`. It was called once, route `release`, body `{ requirement_revision: 'aa', plan_revision: 'bb', commit: 'abc' }`. Render again, open the dialog, click Cancel. It was not called.
- `test_a_disabled_release_does_not_open` — the same page with `enabled: false` and `blocked_reason` `Release needs evidence that is still valid for this run.` The button is disabled. A click does not open `Request release` and does not post.

**Expected red-first failure:** `ReleaseSection.test.tsx` fails to resolve `./ReleaseSection`.

## Do

1. Write the test file and replace `test_release_is_not_posted` with `test_release_posts_only_after_confirm` and `test_a_disabled_release_does_not_open` in the workspace test. Run the check command. Confirm the expected failure and keep the output.
2. Copy `release`, add `ReleaseSection`, show it for `release`, and open the release dialog before posting `release`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/requirement/ReleaseSection.test.tsx src/features/clear/requirement/RequirementWorkspace.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh J01
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: J01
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
