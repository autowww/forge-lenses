# F03 — Define section

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P6 — Requirement record (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: F02 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.tsx` — the open section renders `This section is not built yet.` Keep that sentence for every section except `overview`.
2. `lenses-enterprise/src/features/clear/api/requirementActions.ts` — `fetchRequirement` already copies `title` and `sections`. `outcome` is on the server record and is not copied yet.
3. `lenses/requirements/record.py` — `outcome` is the proposal excerpt, a string. It is not a list of criteria.
4. `lenses/requirements/actions.py` — a written proposal puts criteria under a line `## Acceptance criteria`, one `- ` item per line. A draft with no proposal has an empty outcome.
5. `lenses-enterprise/src/features/clear/ui/Dialog.tsx` — `Dialog({ open, onClose, title, children, footer })`. It renders content only while `open`.
6. `lenses-enterprise/src/features/clear/ui/testing/dialogStandIn.ts` — `installDialogStandIn()`. Call it once at the top of the test file. jsdom has no `showModal`.
7. `lenses-enterprise/src/features/clear/ui/Button.tsx` — use it for Ask and for the dialog's submit.
8. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. Author text on this page is plain text. It must not become an `h1`.

### Contract excerpt

The overview section is Define. It shows the outcome and the acceptance criteria that are already in the record, and Ask as an error. There is no Ask endpoint. Do not call a model, do not POST, and do not store the question.

`fetchRequirement` copies `outcome` as a string, or `''` when the body has something else. A body that already satisfies F01 and F02 still returns.

`DefineSection({ outcome })` renders, in this order:

- An `h3` `Outcome`. The paragraph is the excerpt with the criteria block removed: from the line whose trimmed text is `## Acceptance criteria` or `Acceptance criteria:` through the following `- ` lines, stopping at a blank line or a line that starts with `#`. When nothing remains, the paragraph is `This requirement has no outcome yet.`
- An `h3` `Done when`. Each remaining `- ` item is one list item, as text. When there are none, a paragraph `This requirement has no acceptance criteria on its record.`
- A button `Ask about this requirement`.

The excerpt is text. Do not parse it as Markdown and do not use `dangerouslySetInnerHTML`. A `#` in the excerpt must not create a heading.

Ask opens a `Dialog` titled `Ask about this requirement`. The dialog has a required textarea labeled `Question` and a submit button `Ask`. Submitting a question does not send it. The form is replaced by an alert `Ask is not available for this requirement yet.` Closing the dialog discards the question. There is no pending state and no answered state: nothing was sent, and a pending state that never settles would stand in for a server.

`RequirementWorkspace` renders `DefineSection` for `overview` and keeps the placeholder sentence for the other four sections. The section `h2` stays the server's label.

## Allowlist

- `lenses-enterprise/src/features/clear/requirement/DefineSection.tsx` — new
- `lenses-enterprise/src/features/clear/requirement/DefineSection.test.tsx` — new
- `lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.tsx` — edit, overview only
- `lenses-enterprise/src/features/clear/api/requirementActions.ts` — edit, copy `outcome`
- `lenses-enterprise/src/features/clear/styles/clear-record.css` — edit, the criteria list

## Denylist

- Any file not in the allowlist, including `RequirementWorkspace.test.tsx`, `useRequirement.ts`, and `http.ts`.
- A Markdown renderer, `dangerouslySetInnerHTML`, or an `h1` inside `DefineSection`.
- Saving the question, `sessionStorage`, `localStorage`, or a request of any kind from Ask.
- A timer, a pending spinner, or a fabricated answer.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** Define shows the outcome and the criteria as text, and Ask reports that it is not available without sending the question.

**Named tests** in `DefineSection.test.tsx`. Call `installDialogStandIn()` once. Stub `globalThis.fetch` and assert it is not called.

- `test_the_outcome_and_criteria_are_text` — outcome text is `Ship the ledger.\n\n## Acceptance criteria\n- The ledger records the decision.\n- A replay returns the same answer.\n`. The Outcome paragraph is `Ship the ledger.` The list has those two items and no heading element was created from `## Acceptance criteria`. The document has no `h1`.
- `test_a_record_without_an_outcome_says_so` — `outcome` `''` shows both empty sentences and no list.
- `test_ask_is_an_error_and_is_not_sent` — open Ask, fill `What changed?`, submit. The alert reads `Ask is not available for this requirement yet.` `fetch` was not called. Closing the dialog and opening Ask again shows an empty question, not the previous text.
- `test_overview_replaces_the_placeholder` — render `RequirementWorkspace` at `/requirements/alpha%3AM1E3/overview` with `useRequirement` mocked to a ready record whose outcome is `Ship the ledger.` The page shows `Ship the ledger.` and does not show `This section is not built yet.` Mock `./useRequirement` and `../api/requirementActions` the way `RequirementWorkspace.test.tsx` does, from the workspace's own paths (`./useRequirement` when the test imports the workspace).

**Styles.** `.lc-criteria` is a list with no markers and no extra padding. `.lc-criteria li` uses `var(--lc-space-2)` between items. No color literals and no new custom properties.

**Expected red-first failure:** `DefineSection.test.tsx` fails to resolve `./DefineSection`.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Copy `outcome`, add `DefineSection`, show it for overview, and add the list styles.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/requirement/DefineSection.test.tsx src/features/clear/requirement/RequirementWorkspace.test.tsx src/features/clear/api/requirementActions.test.ts src/features/clear/styles/featureStyles.test.ts
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh F03
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: F03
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
