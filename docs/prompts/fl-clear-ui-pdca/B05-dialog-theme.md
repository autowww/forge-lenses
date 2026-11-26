# B05 — Dialog on the native element with focus restore, and a persistent theme toggle

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P2 — Shell and tokens (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: B04 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/shell/ClearShell.tsx`, `TopBar.tsx` and `ClearShell.test.tsx` — the shell you extend.
2. `lenses-enterprise/src/features/clear/ui/Button.tsx` and `styles/clear-ui.css` — conventions.
3. `workbench/clear-ui-pack/dist/styles.css` line 3 — `dialog`, `dialog::backdrop`, `.dialog-head`, `.dialog-body`, `.dialog-footer` are the design source.

### Contract excerpt

- Dialogs use the native `dialog` element opened with `showModal()`. Escape closes. When a dialog closes, focus returns to the element that had focus when it opened, if that element is still in the document.
- A dialog is rendered where its component is rendered, inside `.lc-root`, never in a portal on `body`: the tokens are scoped to `.lc-root`.
- Theme: `data-lc-theme` on `.lc-root` is `light` or `dark`. The stored choice lives in localStorage under `lenses_clear_theme`. With no stored choice the system preference (`prefers-color-scheme: dark`) decides. Only an explicit toggle writes to storage.
- A toggle is a native `button` with `aria-pressed`.

## Allowlist

- `lenses-enterprise/src/features/clear/ui/Dialog.tsx` — new
- `lenses-enterprise/src/features/clear/ui/Dialog.test.tsx` — new
- `lenses-enterprise/src/features/clear/shell/` — `useClearTheme.ts` (new), `useClearTheme.test.tsx` (new), `ClearShell.tsx` (edit), `TopBar.tsx` (edit), `ClearShell.test.tsx` (edit: add tests and update the one assertion named below)
- `lenses-enterprise/src/features/clear/styles/clear-ui.css` — edit (append only)

## Denylist

- Any file not in the allowlist, including `PrimaryNav.tsx`, `MobileNav.tsx`, `clearNav.ts`, `Layout.tsx`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion. One exception, because the behaviour changes on purpose: the existing test `the root is scoped and themed` asserts `data-lc-theme="light"`; make it deterministic by setting localStorage `lenses_clear_theme` to `light` before rendering, and keep the assertion.
- `createPortal`, a hand-built focus trap, a `div` with `role="dialog"`, or any dialog library. No new npm dependency.
- Timers (`setTimeout`, `setInterval`, `requestAnimationFrame`) in the dialog or the theme hook.
- `sessionStorage`; prototype keys (`lenses-clear-v1`, `lenses-clear-theme` with a hyphen is the prototype's key and must not be used).
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `ui/Dialog.tsx` exports `Dialog` with props `open: boolean`, `onClose: () => void`, `title: string`, `description?: string`, `children?: ReactNode`, `footer?: ReactNode`, `size?: 'default' | 'wide'`.
  - It always renders `dialog.lc-dialog` (plus `lc-dialog--wide`), with `aria-labelledby` pointing at the title's `h2` (`useId`) and `aria-describedby` pointing at the description when there is one.
  - When `open` turns true it records `document.activeElement` and calls `showModal()`. When `open` turns false and the element is open it calls `close()`.
  - The native `close` event calls `onClose` (so Escape, which the browser turns into `cancel` then `close`, reaches the parent) and returns focus to the recorded element if `document.contains` it.
  - A header with the title and a `button` whose accessible name is `Close`; a body `div.lc-dialog__body`; a footer `div.lc-dialog__footer` only when `footer` is given.
  - A click whose target is the `dialog` element itself (the backdrop) closes it; a click inside the content does not.
  - The content is rendered only while `open` is true, so a closed dialog adds no headings or controls to the page.
- `shell/useClearTheme.ts` exports `CLEAR_THEME_STORAGE_KEY = 'lenses_clear_theme'`, `type ClearTheme = 'light' | 'dark'`, `readClearTheme(): ClearTheme` (stored value if it is `light` or `dark`; else `dark` when `window.matchMedia('(prefers-color-scheme: dark)').matches`; else `light`; a throwing storage or a missing `matchMedia` gives `light`), and `useClearTheme(): { theme: ClearTheme; toggleTheme: () => void }`. `toggleTheme` flips the theme and writes the new value to storage; a storage write that throws is ignored and the theme still flips.
- `ClearShell.tsx` uses the hook: `data-lc-theme={theme}` on the root, and passes `theme` and `onToggleTheme` to `TopBar`.
- `TopBar.tsx` takes `theme: ClearTheme` and `onToggleTheme: () => void` and renders, inside `.lc-topbar__actions` before the small-screen settings link, a `button.lc-icon-button` with the accessible name `Dark theme`, `aria-pressed={theme === 'dark'}`, an `aria-hidden` icon, and `onClick={onToggleTheme}`.
- `clear-ui.css` gains `.lc-dialog`, `.lc-dialog--wide`, `.lc-dialog::backdrop`, `.lc-dialog__head`, `.lc-dialog__title`, `.lc-dialog__body`, `.lc-dialog__footer` and `.lc-icon-button`. The dialog is at most `min(610px, 100vw - 30px)` wide (`wide`: 760 px), at most `100dvh - 50px` high, and scrolls inside itself.

**Named tests** in `ui/Dialog.test.tsx`. jsdom may not implement `showModal` and `close`; if `HTMLDialogElement.prototype.showModal` is missing, define stand-ins in `beforeAll` inside this test file only (`showModal` sets the `open` attribute; `close` removes it and dispatches a `close` event) and restore them in `afterAll`:

- `a closed dialog renders no content` — no heading and no `Close` button in the document.
- `opening calls showModal and shows title, description, body and footer`.
- `the dialog is labelled by its title and described by its description`.
- `the close button closes and calls onClose once`.
- `a native close event calls onClose` — dispatch `close` on the element (this is the Escape path).
- `focus returns to the opener` — a button opens the dialog through state; after closing, `document.activeElement` is that button.
- `focus is not forced when the opener is gone` — the opener is unmounted while the dialog is open; closing does not throw.
- `a backdrop click closes and a content click does not`.
- `turning open off closes an open dialog`.
- `the dialog stays inside its parent` — the `dialog` element is a descendant of the wrapper the test rendered it in, not a direct child of `body`.

**Named tests** in `shell/useClearTheme.test.tsx` (stub `window.matchMedia` per test; clear storage in `beforeEach`):

- `a stored light or dark value wins over the system preference`.
- `without a stored value the system preference decides`.
- `an unknown stored value is ignored`.
- `toggle flips the theme and stores it`.
- `nothing is written until the first toggle` — after render, `localStorage.getItem('lenses_clear_theme')` is `null`.
- `a throwing storage still yields a theme and still toggles`.
- `a missing matchMedia gives light`.

**Named tests** added to `shell/ClearShell.test.tsx`:

- `the theme toggle switches the root attribute and its pressed state` — the button named `Dark theme` has `aria-pressed="false"`, then after a click `aria-pressed="true"` and the root has `data-lc-theme="dark"`.
- `a stored dark theme is applied on first render`.

**Expected red-first failure:** `Dialog.test.tsx` and `useClearTheme.test.tsx` fail to import the modules under test; the new shell tests fail because there is no `Dark theme` button.

## Do

1. Write the two new test files and add the shell tests. Run the check command from `lenses-enterprise/`. Confirm the new tests fail for the expected reasons and keep the output.
2. Write `Dialog.tsx` and `useClearTheme.ts`; edit `ClearShell.tsx` and `TopBar.tsx`; append the CSS.
3. Run the check command until green, then the lint command, then the gate command.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear
```

Then, from `lenses-enterprise/`:

```
npx eslint src/features/clear
```

Then the gate, from the repository root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh B05
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: B05
RESULT: green | red
FILES CHANGED:
- path (new|edit, +N/-M)
RED OUTPUT (before implementation):
<last 15 lines>
GREEN OUTPUT (check command):
<last 15 lines>
LINT OUTPUT:
<last 10 lines, or "clean">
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
