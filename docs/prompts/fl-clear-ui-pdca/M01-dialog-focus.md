# M01 — Focus the control that opens a dialog

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P11 — Hardening (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: G10 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/ui/Button.tsx` — the clear-UI button. A disabled button, including one with `disabledReason`, does not receive `onClick`.
2. `lenses-enterprise/src/features/clear/ui/Dialog.tsx` — on open it remembers `document.activeElement`. On close it focuses that element when it is still in the document.
3. `lenses-enterprise/src/features/clear/ui/Dialog.test.tsx` — `focus returns to the opener` focuses the opener before the click. Do not change that test.
4. `docs/prompts/fl-clear-ui-pdca/IMPLEMENTATION-MAP.md` — the P11 focus gap: a click does not focus a button in Safari or Firefox on macOS, so closing a dialog can leave focus on the page.

### Contract excerpt

`Button` focuses itself on `pointerdown` when it is enabled, before the click handler runs. A disabled button does not take focus. Existing `onPointerDown` still runs.

`Dialog` is unchanged. Once the button is focused, the dialog's existing close path returns focus to it.

## Allowlist

- `lenses-enterprise/src/features/clear/ui/Button.tsx` — edit
- `lenses-enterprise/src/features/clear/ui/Button.test.tsx` — new

## Denylist

- Any file not in the allowlist.
- A change to `Dialog.tsx`.
- A fetch or a timer.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** A pointer press focuses an enabled button before click. A disabled button stays unfocused.

**Named tests.** Render `Button` from `./Button`.

- `test_a_pointer_press_focuses_the_button` — focus `document.body`. `pointerdown` on the button `Open`. `document.activeElement` is that button.
- `test_a_disabled_button_does_not_take_focus` — render `Button` with `disabledReason="Sign in to continue."` and the label `Open`. Focus `document.body`. `pointerdown` on `Open`. `document.activeElement` is not that button.

**Expected red-first failure:** `test_a_pointer_press_focuses_the_button` leaves focus on `document.body`. Write the test before the pointer handler exists.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Focus the enabled button from `pointerdown`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/ui/Button.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh M01
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: M01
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
