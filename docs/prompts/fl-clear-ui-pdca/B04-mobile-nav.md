# B04 — Bottom navigation on small screens, breakpoints and a skip link

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P2 — Shell and tokens (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: B03 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/shell/ClearShell.tsx`, `PrimaryNav.tsx`, `TopBar.tsx`, `clearNav.ts` and `ClearShell.test.tsx` — the shell from B03.
2. `lenses-enterprise/src/features/clear/styles/clear-ui.css` and `clear-ui.test.ts` — the scoping rules every new rule must keep.
3. `workbench/clear-ui-pack/dist/styles.css` — `.skip-link` and `.mobile-nav` on line 3, and the `@media(max-width:1200px)`, `900px` and `700px` blocks on lines 5 to 7, are the design source. Rename to `lc-` classes.

### Contract excerpt

- Breakpoints 1200, 900 and 700 px. At 700 px and below the sidebar is hidden and a bottom navigation with the four primary destinations is fixed to the bottom edge; Settings is reached from an icon link in the top bar that is shown only at that width.
- Both navigations are always in the DOM; CSS shows exactly one. A navigation hidden with `display: none` is not exposed to assistive technology, so both may carry `aria-label="Primary"`.
- The first focusable element of the shell is a skip link, "Skip to content", that moves focus to `main#lc-main`. It is off-screen until focused.
- The page never scrolls sideways at 390, 768 or 1440 px. The main column leaves room for the bottom navigation, including the device safe area (`env(safe-area-inset-bottom)`).
- Touch targets in the bottom navigation are at least 44 px high.

## Allowlist

- `lenses-enterprise/src/features/clear/shell/MobileNav.tsx` — new
- `lenses-enterprise/src/features/clear/shell/MobileNav.test.tsx` — new
- `lenses-enterprise/src/features/clear/shell/ClearShell.tsx` — edit
- `lenses-enterprise/src/features/clear/shell/TopBar.tsx` — edit
- `lenses-enterprise/src/features/clear/shell/ClearShell.test.tsx` — edit (add tests; change no existing assertion)
- `lenses-enterprise/src/features/clear/styles/clear-ui.css` — edit (append; change nothing that is there except to move a rule into a media query when the contract requires it)

## Denylist

- Any file not in the allowlist, including `PrimaryNav.tsx`, `clearNav.ts`, `Layout.tsx`, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion.
- Choosing a navigation with JavaScript (`matchMedia`, resize listeners, window width). The switch is CSS only.
- Any `le-` class, any new npm dependency, prototype data or keys, timers, `sessionStorage`.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `shell/MobileNav.tsx` exports `MobileNav`: `nav.lc-mobile-nav` with `aria-label="Primary"` and `data-testid="clear-mobile-nav"`, holding the four `PRIMARY_DESTINATIONS` as router `Link`s (`a.lc-mobile-nav__link`, plus `lc-mobile-nav__link--current` and `aria-current="page"` when current), each with an `aria-hidden` icon and its label as text. It uses `currentDestination` from `clearNav.ts`; it does not redefine the destinations.
- `ClearShell.tsx` renders, as the first child of `.lc-root`, `a.lc-skip-link` with `href="#lc-main"` and the text `Skip to content`. Its click handler prevents the default and focuses `#lc-main`. `MobileNav` is rendered after `div.lc-main-wrap`. `PrimaryNav` is not changed; tests find the sidebar by its class.
- `TopBar.tsx` renders, inside `.lc-topbar__actions`, a router `Link` to `/settings/models` with class `lc-topbar__mobile-settings`, the accessible name `Settings` (`aria-label`), an `aria-hidden` icon, and `aria-current="page"` when Settings is the current destination.
- `clear-ui.css` gains:
  - `.lc-skip-link` (fixed, off-screen; on `:focus` it is on-screen at the top left, above everything);
  - `.lc-mobile-nav` hidden by default, and `.lc-topbar__mobile-settings` hidden by default;
  - `@media (max-width: 1200px)` and `@media (max-width: 900px)` blocks that tighten the paddings of `.lc-main` and `.lc-topbar`;
  - `@media (max-width: 700px)`: `.lc-sidebar { display: none }`, the main column no longer offset, `.lc-mobile-nav` shown as a four-column grid fixed to the bottom with `padding-bottom` that includes `env(safe-area-inset-bottom)`, links at least 44 px high, `.lc-topbar__mobile-settings` shown, and `.lc-main` with bottom padding that clears the navigation.

**Named tests** in `shell/MobileNav.test.tsx`:

- `renders the four destinations in order with their hrefs`.
- `marks the current destination and only that one` — at `/agents` and at `/ship/flows`.
- `has no settings link` — Settings is in the top bar on small screens, not in the bottom navigation.
- `uses the shared destination list` — the rendered labels equal `PRIMARY_DESTINATIONS.map((d) => d.label)`.

**Named tests** added to `shell/ClearShell.test.tsx`:

- `the skip link is the first focusable element` — the first `a, button, input, select, textarea, [tabindex]` element in document order inside `.lc-root` is the skip link, with the text `Skip to content` and `href` ending in `#lc-main`.
- `activating the skip link focuses main` — after a click, `document.activeElement` is `main#lc-main`.
- `both navigations are present and only CSS chooses` — one `.lc-sidebar` and one `.lc-mobile-nav` are in the document.
- `the top bar offers settings for small screens` — a link named `Settings` inside `header` with `href` `/settings/models`.

**Named tests** added to `styles/clear-ui.test.ts` are not allowed (the file is not in the allowlist). Instead, in `MobileNav.test.tsx`, read `clear-ui.css` from disk and assert:

- `the 700 px block hides the sidebar and shows the bottom navigation` — inside the `@media (max-width: 700px)` block, `.lc-sidebar` has `display: none`, `.lc-mobile-nav` has a `display` other than `none`, and `env(safe-area-inset-bottom)` appears.
- `the bottom navigation and the small-screen settings link are hidden by default` — outside any media query, `.lc-mobile-nav` and `.lc-topbar__mobile-settings` have `display: none`.
- `breakpoints are 1200, 900 and 700` — the three `max-width` values present in the file are exactly these.

**Expected red-first failure:** `MobileNav.test.tsx` fails to import `./MobileNav`; the new `ClearShell.test.tsx` tests fail because there is no skip link.

## Do

1. Write `MobileNav.test.tsx` and add the new tests to `ClearShell.test.tsx`. Run the check command from `lenses-enterprise/`. Confirm the new tests fail for the expected reasons and keep the output.
2. Write `MobileNav.tsx`; edit `ClearShell.tsx` and `TopBar.tsx`; append the CSS.
3. Run the check command until green (it includes `clear-ui.test.ts`, which must still pass), then the lint command, then the gate command.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/shell src/features/clear/styles
```

Then, from `lenses-enterprise/`:

```
npx eslint src/features/clear
```

Then the gate, from the repository root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh B04
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: B04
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
