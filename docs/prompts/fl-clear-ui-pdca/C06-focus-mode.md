# C06 — Focus mode: a page can hide the shell's navigation, Escape or the same button brings it back, and it ends when the person leaves the page

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P3 — Requirements flow (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: C05 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/shell/ClearShell.tsx` — the shell. You add focus mode to it.
2. `lenses-enterprise/src/features/clear/shell/ClearShell.test.tsx` — its tests. They must stay green and you must not edit them. Lines 1 to 65 show how a test installs the real stylesheet into jsdom and renders the shell around a routed page; do the same in your test file.
3. `lenses-enterprise/src/features/clear/shell/useClearTheme.ts` — the shape of a small shell hook.
4. `lenses-enterprise/src/features/clear/ui/Button.tsx` — `Button` (`compact`, `variant`).
5. `lenses-enterprise/src/features/clear/styles/clear-ui.css` — `.lc-sidebar` (line 298), `.lc-main-wrap`, `.lc-topbar`, `.lc-main`, `.lc-mobile-nav` and the `max-width: 700px` block. `styles/clear-ui.test.ts` and `styles/featureStyles.test.ts` hold the rules this file must keep meeting (700 lines at most; it has about 625).
6. `lenses-enterprise/eslint.config.js` — `react-refresh/only-export-components` (a `.tsx` file exports components only, so the context and the hooks live in `.ts` files) and `react-hooks/set-state-in-effect` (no `setState` called synchronously in an effect body; a `setState` inside an event listener is fine).

### What this leaf builds

The requirements flow is wide. Focus mode lets a page use the whole window: the sidebar, the top bar and the bottom navigation go away until the person asks for them back. The shell owns the mode; a page offers a button for it.

Rules from the design contract:

- There is always a visible way out: the button that turned the mode on stays on screen and reads "Exit focus".
- Escape leaves focus mode, except while a dialog is open: then Escape belongs to the dialog.
- Focus mode belongs to the page it was turned on for. Going to another page ends it.
- Nothing is stored. A reload starts with the shell visible.

### Contract

`shell/focusModeContext.ts` (new):

```ts
export type FocusMode = { focused: boolean; setFocused: (next: boolean) => void }
export const FocusModeContext: React.Context<FocusMode>   // default: { focused: false, setFocused: does nothing }
export function useFocusMode(): FocusMode                  // reads the context
```

`shell/useFocusModeState.ts` (new):

```ts
export function useFocusModeState(pathname: string): FocusMode
```

- It remembers the pathname focus mode was turned on for (`null` when off). `focused` is true exactly when that pathname equals the current `pathname`. This is derived during render; there is no effect that resets state on navigation.
- `setFocused(true)` remembers the current pathname; `setFocused(false)` forgets it.
- While `focused`, a `keydown` listener on `document` turns the mode off for the key `Escape`, unless `document.querySelector('dialog[open]')` finds an element. The listener is attached only while `focused` and removed when the mode ends or the component unmounts.

`shell/ClearShell.tsx` (edit):

- Calls `useFocusModeState(pathname)` and provides the result through `FocusModeContext` to everything it renders.
- The root element gets `data-lc-focus="true"` while focused and has no `data-lc-focus` attribute otherwise. Nothing else about the shell's markup changes.

`ui/FocusButton.tsx` (new) — `FocusButton()`, no props: a compact `Button` that reads "Focus" when the mode is off and "Exit focus" when it is on, carries `data-focused="true"` or `"false"`, and calls `setFocused(!focused)` from `useFocusMode()`.

`styles/clear-ui.css` (edit, append one block):

```css
.lc-root[data-lc-focus='true'] .lc-sidebar,
.lc-root[data-lc-focus='true'] .lc-topbar,
.lc-root[data-lc-focus='true'] .lc-mobile-nav {
  display: none;
}

.lc-root[data-lc-focus='true'] .lc-main-wrap {
  margin-left: 0;
}

.lc-root[data-lc-focus='true'] .lc-main {
  max-width: none;
  min-height: 100vh;
  padding-top: var(--lc-space-6);
  padding-bottom: var(--lc-space-7);
}
```

## Allowlist

- `lenses-enterprise/src/features/clear/shell/focusModeContext.ts` — new
- `lenses-enterprise/src/features/clear/shell/useFocusModeState.ts` — new
- `lenses-enterprise/src/features/clear/shell/ClearShell.tsx` — edit
- `lenses-enterprise/src/features/clear/ui/FocusButton.tsx` — new
- `lenses-enterprise/src/features/clear/shell/FocusMode.test.tsx` — new
- `lenses-enterprise/src/features/clear/styles/clear-ui.css` — edit (append the block above; change nothing else)

## Denylist

- Any file not in the allowlist, including `ClearShell.test.tsx`, `TopBar.tsx`, `PrimaryNav.tsx`, `MobileNav.tsx`, `ui/Button.tsx`, `App.tsx`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- Removing the sidebar, the top bar or the bottom navigation from the DOM in focus mode. They stay rendered; the stylesheet hides them.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- `sessionStorage`, `localStorage`, a URL parameter or any other persistence for focus mode.
- An effect that calls `setState` to reset the mode when the pathname changes. The mode is derived from the remembered pathname.
- The Fullscreen API, `position: fixed` overlays, timers, and any new npm dependency.
- A `keydown` listener that is attached while focus mode is off, or that calls `preventDefault` or `stopPropagation`.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** the modules exist with exactly the exports in the Contract section; the named tests below pass; `ClearShell.test.tsx`, `clear-ui.test.ts` and `featureStyles.test.ts` pass unchanged.

**Named tests** in `shell/FocusMode.test.tsx`. Install the real `clear-ui.css` into jsdom and mock `StudioRouteListener` and `SurfaceRouteGuard` the way `ClearShell.test.tsx` does. Render `ClearShell` in a `MemoryRouter` with two routes: `/requirements`, whose page holds a `FocusButton` and a link to `/agents`, and `/agents`, whose page holds a `FocusButton` and a link back.

- `outside a shell the button reads Focus and does nothing` — rendered with no provider: "Focus", `data-focused="false"`, and a click changes nothing.
- `the shell starts with focus mode off` — the root has no `data-lc-focus` attribute; the button reads "Focus".
- `the Focus button turns the mode on and becomes the way out` — after a click the root has `data-lc-focus="true"` and the same button reads "Exit focus" with `data-focused="true"`.
- `focus mode hides the sidebar, the top bar and the bottom navigation, and keeps them in the page` — each of `.lc-sidebar`, `.lc-topbar` and `.lc-mobile-nav` is still in the document and has computed `display` `none`; before the click the sidebar and the top bar do not.
- `the main landmark and the page stay` — `main` is in the document and still holds the page's content.
- `Exit focus turns the mode off` — the attribute is gone and the sidebar's computed `display` is no longer `none`.
- `Escape turns the mode off` — a `keydown` with key `Escape` on `document`.
- `another key leaves the mode on` — `Enter`.
- `Escape leaves the mode on while a dialog is open` — append a `dialog` element with the `open` attribute to `document.body`, press Escape, the mode is still on; remove the element, press Escape, the mode is off. Remove the element in a `finally`.
- `the Escape listener exists only while the mode is on` — spy on `document.addEventListener` and `document.removeEventListener`: no `keydown` registration before the mode is on, one after turning it on, and the same listener function removed after turning it off.
- `unmounting the shell removes the listener` — turn the mode on, unmount, and the `keydown` listener that was added has been removed.
- `leaving the page ends focus mode` — turn the mode on at `/requirements`, follow the link to `/agents`: no `data-lc-focus` attribute, and the button there reads "Focus".
- `coming back to the page it was turned on for restores it` — from the previous state, follow the link back to `/requirements`: the attribute is `"true"` again. (This is the documented consequence of deriving the mode from the remembered pathname.)

**Expected red-first failure:** the test file fails to import the modules under test (`Failed to resolve import "../ui/FocusButton"` or `"./focusModeContext"`).

## Do

1. Write `FocusMode.test.tsx`. Run the check command from `lenses-enterprise/`. Confirm the failure is the expected one and keep the output.
2. Write `focusModeContext.ts`, `useFocusModeState.ts` and `ui/FocusButton.tsx`, edit `ClearShell.tsx`, append the style block.
3. Run the check command until green, then the type check, then lint, then the gate.

Write readable, normally formatted code. Do not compress logic onto one line to save lines.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear
```

Then the type check (vitest does not type-check), from `lenses-enterprise/`:

```
npx tsc -p tsconfig.clear.json
```

Then lint, from `lenses-enterprise/`:

```
npx eslint src/features/clear
```

Then the gate, from the repository root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh C06
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: C06
RESULT: green | red
FILES CHANGED:
- path (new|edit, +N/-M)
RED OUTPUT (before implementation):
<last 15 lines>
GREEN OUTPUT (check command):
<last 15 lines>
TYPE CHECK OUTPUT:
<last 10 lines, or "clean">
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
- If an existing test in `ClearShell.test.tsx` goes red, your change altered the shell's markup when focus mode is off: restore it. Do not edit that file.
- If the gate fails on scope, revert the out-of-scope edit; do not ask for a wider allowlist by editing this file.
- If you cannot get green inside the allowlist, stop and report `RESULT: red` with the failing output and your diagnosis. Do not start another leaf.
- If this file has entries in the Adjust log, they are remediation notes from Fable: apply the narrowest fix they describe.

## Adjust log

Appended by Fable on each failed attempt: attempt number, what failed, the evidence, the narrowest fix.

- (none)
