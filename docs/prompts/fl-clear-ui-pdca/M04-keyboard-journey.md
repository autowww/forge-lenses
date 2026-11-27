# M04 — Keyboard-only requirements journey

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P11 — Hardening (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: M03 (green in `STATUS.md`, `39a7504`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/e2e/clear-ui/helpers.ts` — `gotoStudio`, `resetRequirementsState`, and the `test` export.
2. `lenses-enterprise/e2e/clear-ui/settings.browser.spec.ts` — the shape of a browser spec. Do not edit it.
3. `lenses-enterprise/src/features/clear/requirements/RequirementsToolbar.tsx` — the List control is a native button whose name starts with `List`.
4. `lenses-enterprise/src/features/clear/requirements/RequirementTable.tsx` — a requirement title in the list is a native button.
5. `docs/prompts/fl-clear-ui-pdca/IMPLEMENTATION-MAP.md` — Playwright uses bundled Chromium. This leaf does not run it.

### Contract excerpt

One browser test, `M-S01 a keyboard user opens the list and a requirement`, in `e2e/clear-ui/keyboard.browser.spec.ts`.

After `gotoStudio(page, '/requirements')` the test uses only `page.keyboard`. It presses `Tab` until the focused element's accessible name starts with `List` (stop after 40 tabs and fail if it never does), then presses `Enter`. The List button then has `aria-pressed="true"`. It presses `Tab` until the focused element is a button whose accessible name is `Capture the onboarding outcome` (stop after 40 tabs and fail if it never does), then presses `Enter`. A dialog is open.

No `click(`, no `page.mouse`, no `locator.press`. Reset state in `beforeEach` and `afterAll`, as the settings spec does.

This leaf does not run Playwright. The test stage runs the spec.

## Allowlist

- `lenses-enterprise/e2e/clear-ui/keyboard.browser.spec.ts` — new
- `lenses-enterprise/src/features/clear/requirements/keyboardJourney.test.ts` — new

## Denylist

- Any file not in the allowlist.
- Running Playwright, starting the fixture, or rebuilding the Studio bundle.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** The spec describes a keyboard-only path from the requirements page to the list and then to the onboarding requirement. A unit test locks that the spec stays keyboard-only.

**Named tests.**

- `test_the_keyboard_journey_uses_only_the_keyboard` in `keyboardJourney.test.ts`. Read the spec file. It contains `M-S01 a keyboard user opens the list and a requirement`, `gotoStudio(page, '/requirements')`, `keyboard.press('Tab')`, `keyboard.press('Enter')`, `List`, `Capture the onboarding outcome`, and `dialog`. It does not contain `click(` or `page.mouse`.

**Expected red-first failure:** the spec file is missing, so the read throws. Write the unit test before the spec file exists.

## Do

1. Write the unit test. Run the check command. Confirm the expected failure and keep the output.
2. Write the spec.
3. Run the check command until green, then the gate. Do not run Playwright.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/requirements/keyboardJourney.test.ts
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh M04
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: M04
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

If the check fails, fix the implementation and re-run the same command. Do not weaken a named test. Do not edit this leaf. If a file outside the allowlist must change, stop and name it.

## Adjust log

- (none)
