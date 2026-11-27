# F04 — Plan section

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P6 — Requirement record (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: F03 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.tsx` — overview renders `DefineSection`. The other sections, including `plan`, still render `This section is not built yet.` The next-step button already posts `plan.approve`. Do not add a second approve button.
2. `lenses-enterprise/src/features/clear/requirement/DefineSection.tsx` — plain text, no Markdown, headings start at `h3`.
3. `lenses-enterprise/src/features/clear/api/requirementActions.ts` — `fetchRequirement` copies `outcome`. It does not copy `spec_excerpt`, `validate_ok`, or `validate_summary`.
4. `lenses/requirements/record.py` — those three fields are on the record. `spec_excerpt` and `validate_summary` are strings. `validate_ok` is a boolean.
5. `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.test.tsx` — how a ready record is built and how the workspace is rendered. Change only the one assertion named in the Plan.
6. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. Plan text is plain text and must not become an `h1`.

### Contract excerpt

The plan section shows the plan the server already has. It does not invent stories or tasks. The workspace next step remains the only control that posts `plan/approve`.

`fetchRequirement` copies `spec_excerpt` and `validate_summary` as strings, or `''` when the body has something else, and `validate_ok` as `true` only when the body has `true`. A body that already satisfies F01 through F03 still returns.

`PlanSection({ state, spec, validateOk, validateSummary, requirementRevision, planRevision })` renders, in this order:

- When `spec` is empty and `state` is `draft`: a paragraph `No plan yet.`
- When `spec` is empty and `state` is `planning`: a paragraph `The plan is not ready to approve yet.`
- When `spec` is empty and `state` is anything else: a paragraph `This requirement has no plan text on its record.`
- When `spec` is not empty: an `h3` `What the plan covers` and the spec as one paragraph of plain text. A `#` in the spec must not create a heading. Do not parse Markdown and do not use `dangerouslySetInnerHTML`.
- An `h3` `Plan check`. When `validateOk` is true, a paragraph `The plan checks passed.` When it is false, a paragraph `The plan checks did not pass.` When `validateSummary` is not empty, a second paragraph with that text.
- An `h3` `This approval binds`. Two lines, `Requirement ` plus `requirementRevision`, and `Plan ` plus `planRevision`. An empty revision is shown as `(none)`.

No button inside `PlanSection`.

`RequirementWorkspace` renders `PlanSection` for `plan` and keeps the placeholder for `agent`, `evidence`, and `release`. Define stays as it is.

## Allowlist

- `lenses-enterprise/src/features/clear/requirement/PlanSection.tsx` — new
- `lenses-enterprise/src/features/clear/requirement/PlanSection.test.tsx` — new
- `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.tsx` — edit, the plan section only
- `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.test.tsx` — edit, one assertion, named below
- `lenses-enterprise/src/features/clear/api/requirementActions.ts` — edit, copy the three fields

## Denylist

- Any file not in the allowlist, including `DefineSection.tsx` and `http.ts`.
- Any assertion in `RequirementWorkspace.test.tsx` other than the one named in the Plan.
- Invented stories, tasks, owners, or counts that the record does not carry.
- A second approve or request button. The next step already posts.
- A Markdown renderer, `dangerouslySetInnerHTML`, or an `h1` inside `PlanSection`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** the plan section shows the server's spec as text, says whether the check passed, and names the revisions an approval binds. It does not post.

**Named tests** in `PlanSection.test.tsx`.

- `test_a_draft_with_no_spec_has_no_plan` — `state` `draft` and an empty spec shows `No plan yet.` and no `What the plan covers` heading.
- `test_a_plan_being_written_is_not_ready` — `state` `planning` and an empty spec shows `The plan is not ready to approve yet.`
- `test_the_spec_is_plain_text` — spec `# Capability\nThe ledger records the decision.` shows that text in one paragraph. The document has no `h1` and no heading whose text is `Capability`.
- `test_a_failed_check_shows_the_summary` — `validateOk` false and summary `The spec has no scenario.` shows `The plan checks did not pass.` and that summary.
- `test_the_approval_names_both_revisions` — revisions `aa` and `bb` show `Requirement aa` and `Plan bb`. An empty plan revision shows `Plan (none)`.
- `test_the_plan_section_has_no_approve_button` — the section has no `button`.
- `test_the_plan_route_replaces_the_placeholder` — render `RequirementWorkspace` at `/requirements/alpha%3AM1E3/plan` with `useRequirement` mocked to a ready record whose `spec_excerpt` is `The ledger records the decision.` The page shows that sentence and does not show `This section is not built yet.` Mock `./useRequirement` from this test file's folder.

**One existing assertion.** In `RequirementWorkspace.test.tsx`, `test_the_open_section_is_the_only_current_step` expects `This section is not built yet.` The sample record has no spec and its state is `awaiting_approval`, so that expectation becomes `This requirement has no plan text on its record.` Change nothing else in that file.

`PlanSection` treats a missing spec as empty, so a record that omits `spec_excerpt` takes the empty-spec branch.

**Expected red-first failure:** `PlanSection.test.tsx` fails to resolve `./PlanSection`. After the one assertion change, the workspace test also fails until the plan route renders `PlanSection`. That failure is expected. Do not revert the assertion.

## Do

1. Write the test file and change the one existing assertion. Run the check command. Confirm the expected failure and keep the output.
2. Copy the three fields, add `PlanSection`, and show it for the plan section. Pass `record.spec_excerpt ?? ''` and the same for the summary, and pass `validate_ok` only when it is `true`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/requirement/PlanSection.test.tsx src/features/clear/requirement/RequirementWorkspace.test.tsx src/features/clear/requirement/DefineSection.test.tsx src/features/clear/api/requirementActions.test.ts
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh F04
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: F04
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
