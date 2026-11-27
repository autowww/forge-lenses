# L03 — Guide

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P10 — Settings and optional surfaces (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: L02 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/shell/TopBar.tsx` — `GlobalSearch` is mounted in the top bar.
2. `lenses-enterprise/src/features/clear/search/GlobalSearch.tsx` — a button opens a `Dialog`. Follow that shape. This leaf does not search.
3. `lenses-enterprise/src/features/clear/ui/Dialog.tsx` — `Dialog({ open, onClose, title, children })`.
4. `lenses-enterprise/src/features/clear/ui/testing/dialogStandIn.ts` — call `installDialogStandIn()` once.
5. `docs/prompts/fl-clear-ui-pdca/B03-clear-shell.md` — Requirements `/requirements`, Agents `/agents`, Repos `/repos`, Ship `/ship/environments`.
6. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. The dialog title is an `h2`. Do not add an `h1`.

### Contract excerpt

`Guide` is mounted from `TopBar`, beside search. A button `Guide` opens a dialog titled `Guide`. No fetch. No timer.

The dialog lists four links, in this order, each followed by its sentence:

- `Requirements` to `/requirements` — `Follow a requirement from its outcome to release.`
- `Agents` to `/agents` — `See where the work moves, and which runs are not linked.`
- `Repos` to `/repos` — `See which repositories have uncommitted changes.`
- `Ship` to `/ship/environments` — `See environments, the pipeline, and flows.`

Choosing a link closes the dialog. The dialog does not name a sample requirement, a sample repository, or a button that opens an example.

## Allowlist

- `lenses-enterprise/src/features/clear/guide/Guide.tsx` — new
- `lenses-enterprise/src/features/clear/guide/Guide.test.tsx` — new
- `lenses-enterprise/src/features/clear/shell/TopBar.tsx` — edit, mount `Guide`

## Denylist

- Any file not in the allowlist.
- A fetch or a timer.
- An `h1`.
- The strings `REQ-`, `example requirement`, `SavedViews`, or `Production`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** Guide opens from the top bar and links the four destinations with the four sentences. It offers no sample.

**Named tests.** Call `installDialogStandIn()` once. Render `TopBar` through `MemoryRouter` with `theme="light"` and an `onToggleTheme` spy.

- `test_guide_links_the_four_destinations` — click `Guide`. The dialog shows `Guide`. The link `Requirements` has href `/requirements` and the dialog shows `Follow a requirement from its outcome to release.` The link `Agents` has href `/agents`. The link `Repos` has href `/repos`. The link `Ship` has href `/ship/environments` and the dialog shows `See environments, the pipeline, and flows.` There is no `h1`.
- `test_guide_offers_no_sample` — open `Guide`. The dialog text contains neither `REQ-` nor `example requirement`.

**Expected red-first failure:** `Guide.test.tsx` fails to resolve `./Guide`, or the `Guide` button is missing. Write the test against `TopBar`, so the first failure is the missing button.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Add `Guide` and mount it from `TopBar`.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/guide/Guide.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh L03
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: L03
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
