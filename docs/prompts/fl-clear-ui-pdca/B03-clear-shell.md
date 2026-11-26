# B03 — ClearShell with primary navigation and top bar, chosen first by Layout

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P2 — Shell and tokens (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: B02 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/components/Layout.tsx` — lines 198 to 305. The shell is chosen at lines 223 to 229: ribbon flag and not minimal studio, then the square flag picks `StudioShellV3` over `StudioShellV2`, else the legacy header. You add the clear shell in front.
2. `lenses-enterprise/src/shell/StudioShellV3.tsx` — how an existing shell mounts `StudioRouteListener` and the routed page.
3. `lenses-enterprise/src/components/SurfaceRouteGuard.tsx` — it renders the `Outlet`; the clear shell mounts it the same way the legacy header does.
4. `lenses-enterprise/src/features/clear/styles/clear-ui.css` and `ui/Button.tsx` — the tokens and class conventions from B02.
5. `workbench/clear-ui-pack/dist/styles.css` line 3 — `.app-shell`, `.sidebar`, `.brand`, `.nav-list`, `.nav-link`, `.sidebar-bottom`, `.main-wrap`, `.topbar`, `.top-context`, `.top-actions`, `.main` are the design source for the shell CSS. Rename to `lc-` classes; do not copy the file.

### Contract excerpt

- Four primary destinations, in this order: Requirements (`/requirements`), Agents (`/agents`), Repos (`/repos`), Ship (`/ship/environments`). Settings (`/settings/models`) sits at the bottom of the sidebar, apart from the four.
- A destination is current when the pathname equals its match prefix or starts with the prefix plus `/`. Match prefixes: `/requirements`, `/agents`, `/repos`, `/ship`, `/settings`. On any other path no destination is current.
- Native elements: `nav`, `a`, `header`, `main`. The current link carries `aria-current="page"`.
- The shell has exactly one `main` landmark, `id="lc-main"`, `tabIndex={-1}`. The shell itself renders no `h1`; the page inside owns it.
- No permanent right rail, no copilot rail, no floating launcher, no traceability drawer in this shell.
- Sidebar 184 px wide, top bar 56 px high (the `--lc-sidebar-width` and `--lc-topbar-height` tokens).
- Shell precedence: minimal studio (virtual camera) keeps the legacy header whatever the flags say; otherwise the clear flag wins over ribbon and square; otherwise the existing rule applies unchanged.

## Allowlist

- `lenses-enterprise/src/features/clear/shell/` — new files only: `clearNav.ts`, `pickStudioShell.ts`, `PrimaryNav.tsx`, `TopBar.tsx`, `ClearShell.tsx`, `ClearShell.test.tsx`, `pickStudioShell.test.ts`
- `lenses-enterprise/src/features/clear/styles/clear-ui.css` — edit (append the shell rules; change nothing that is there)
- `lenses-enterprise/src/components/Layout.tsx` — edit (the shell choice only; at most 12 changed lines)

## Denylist

- Any file not in the allowlist, including `App.tsx`, the legacy shells, `STATUS.md`, `ORDER.txt`, other leaf files and this file.
- `git commit`, `git push`, `git stash`, `git reset`, `git checkout` of other files, branch changes.
- `.skip`, `.only`, `.fixme`, or deleting or loosening an existing assertion (including `clear-ui.test.ts`, which must still pass).
- Rendering `LensesCopilotRail`, `TraceabilityDrawer`, `SectionSidebar`, `StudioRibbon`, `TopNavigation` or any other legacy chrome inside the clear shell. No `le-` class in the new files. No new npm dependency.
- Reformatting or re-indenting `Layout.tsx` beyond the changed lines.
- Prototype data or keys, timers, `sessionStorage`.
- `npm run build`, `npm install`, the full vitest suite, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:**

- `shell/clearNav.ts` exports:
  - `type ClearDestination = { id: 'requirements' | 'agents' | 'repos' | 'ship' | 'settings'; label: string; to: string; match: string }`
  - `PRIMARY_DESTINATIONS` (the four, in order) and `SETTINGS_DESTINATION`
  - `currentDestination(pathname: string): ClearDestination | null` implementing the match rule (trailing slashes ignored).
- `shell/pickStudioShell.ts` exports `pickStudioShell(input: { clear: boolean; ribbon: boolean; square: boolean; minimal: boolean }): 'clear' | 'v3' | 'v2' | 'legacy'`: `minimal` gives `legacy`; else `clear` gives `clear`; else `ribbon` with `square` gives `v3`; `ribbon` alone gives `v2`; else `legacy`.
- `shell/PrimaryNav.tsx` exports `PrimaryNav`: `nav.lc-sidebar` with `aria-label="Primary"`; a brand link to `/requirements` whose accessible name is `Forge Studio`; a list of the four destinations as router `Link`s (`a.lc-nav__link`, plus `lc-nav__link--current` and `aria-current="page"` when current); and, in a separate bottom group, the Settings link with the same rules. Each link has a small inline SVG icon with `aria-hidden="true"` and its label as text.
- `shell/TopBar.tsx` exports `TopBar`: `header.lc-topbar` containing `p.lc-topbar__context` with the current destination's label (empty when none is current) and an empty `div.lc-topbar__actions` (later leaves fill it). No `h1`.
- `shell/ClearShell.tsx` exports `ClearShell`: imports `../styles/clear-ui.css`; renders `div.lc-root` with `data-lc-theme="light"` and `data-testid="clear-shell"`, containing `PrimaryNav`, then `div.lc-main-wrap` with `TopBar` and `main#lc-main.lc-main` (`tabIndex={-1}`). Inside `main`: a `div` with `id={STUDIO_EXPORT_ROOT_ID}` (from `../../../lib/studioPageExport`) holding `StudioRouteListener` and `SurfaceRouteGuard`.
- `Layout.tsx` calls `pickStudioShell({ clear: lensesClearUiEnabled(), ribbon: lensesRibbonNavEnabled(), square: squareUiEnabled(), minimal: minimalStudio })` and renders `ClearShell` for `'clear'`, `StudioShellV3` for `'v3'`, `StudioShellV2` for `'v2'`, and the existing legacy header fragment for `'legacy'`. The legacy fragment itself is untouched.
- `clear-ui.css` gains `.lc-sidebar`, `.lc-brand`, `.lc-nav`, `.lc-nav__link`, `.lc-nav__link--current`, `.lc-nav__bottom`, `.lc-main-wrap`, `.lc-topbar`, `.lc-topbar__context`, `.lc-topbar__actions`, `.lc-main`: a fixed sidebar of `var(--lc-sidebar-width)`, the main column offset by the same width, a sticky top bar of `var(--lc-topbar-height)`, and `.lc-root` at least the height of the viewport. No media queries yet (B04 adds them).

**Named tests** in `shell/pickStudioShell.test.ts`:

- `minimal studio always keeps the legacy header` — every combination of the other three flags.
- `clear wins over ribbon and square`.
- `ribbon with square picks v3, ribbon alone picks v2, nothing picks legacy`.
- `square without ribbon is legacy` — the existing rule.

**Named tests** in `shell/ClearShell.test.tsx` (render inside `MemoryRouter` with a `Routes` tree whose layout route element is `ClearShell` and whose child routes render marker text; mock `../../../components/StudioRouteListener` to render nothing and `../../../components/SurfaceRouteGuard` to render `<Outlet />`):

- `renders one primary navigation with the four destinations in order` — link names `Requirements`, `Agents`, `Repos`, `Ship`, with hrefs `/requirements`, `/agents`, `/repos`, `/ship/environments`.
- `settings is in the navigation but apart from the four` — it is inside the `nav`, and not inside the list that holds the four.
- `marks the current destination` — at `/requirements`, `/requirements/alpha%3AM1E3/plan`, `/agents`, `/repos/alpha`, `/ship/pipeline`, `/settings/fleet` exactly one link has `aria-current="page"` and it is the expected one.
- `no destination is current on another route` — at `/wiki` no link has `aria-current`.
- `currentDestination ignores trailing slashes and does not match look-alikes` — `/ship/` matches Ship; `/shipping` and `/requirementsx` match nothing.
- `renders the routed page inside the single main landmark` — one `main`, its id is `lc-main`, `tabindex` is `-1`, and the marker text is inside it.
- `the shell renders no h1 of its own` — with a child route that renders no heading, the document has no `h1`.
- `the root is scoped and themed` — the element with test id `clear-shell` has class `lc-root` and `data-lc-theme="light"`.
- `the top bar names the current destination` — `Ship` at `/ship/flows`; empty at `/wiki`.
- `the brand link goes to requirements`.

**Expected red-first failure:** both test files fail to import the modules under test.

## Do

1. Write both test files with every named test. Run the check command from `lenses-enterprise/`. Confirm it fails for the expected reason and keep the output.
2. Write `clearNav.ts`, `pickStudioShell.ts`, `PrimaryNav.tsx`, `TopBar.tsx`, `ClearShell.tsx`; append the shell CSS.
3. Edit `Layout.tsx`: add the three imports and replace only the condition chain at lines 223 to 229 and its closing lines.
4. Run the check command until green, then the lint command, then the gate command.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/shell src/features/clear/styles
```

Then, from `lenses-enterprise/`:

```
npx eslint src/features/clear src/components/Layout.tsx
```

Then the gate, from the repository root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh B03
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: B03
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

- Attempt 1 (2026-11-26): tests 22 passed and the gate passed; reported red because the lint command exits 1 on `Layout.tsx:139` (`useRef(Date.now())`, rule `react-hooks/purity`). That line is not part of this leaf's diff: the leaf's lint command was wrong to include a file with an existing error. Closed by Fable without a second dispatch: lint is judged on `src/features/clear` only (clean), and the existing error is listed in `IMPLEMENTATION-MAP.md` for P13, when `Layout.tsx` loses the old shells. Fable also replaced the executor's single-line shell choice (three calls to `pickStudioShell` on one line, written to stay under the changed-line limit) with one `studioShell` constant and a formatted conditional; behaviour is the same.
