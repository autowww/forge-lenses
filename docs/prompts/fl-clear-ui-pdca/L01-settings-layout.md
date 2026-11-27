# L01 — Settings layout and Setup

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P10 — Settings and optional surfaces (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: G9 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/App.tsx` — `settings/models`, `settings/llm`, `settings/fleet`, `settings/features`, and `settings/setup` render the old pages directly.
2. `lenses-enterprise/src/features/clear/ship/ClearShipPage.tsx` — a nav with `aria-label` and `aria-current="page"` on the current link. Do not copy the ship fetch.
3. `docs/prompts/fl-clear-ui-pdca/B03-clear-shell.md` — Settings links to `/settings/models`.
4. `docs/prompts/fl-clear-ui-pdca/findings/C.md` — F-C-004. Do not add an `h1`. The existing page keeps its own heading.
5. `lenses-enterprise/src/features/clear/agents/AgentsProcessPage.test.tsx` — the route test reads `App.tsx` as text.
6. `docs/design/ux-interface/lenses-studio.to-be.json` — Settings covers LLM, Fleet, feature toggles, and setup. This leaf does not rebuild those pages.

### Contract excerpt

`SettingsLayout` wraps the page that is already rendered. It adds a navigation `Settings sections` and nothing else above it. No `h1`. No fetch. No timer.

The links, in order:

- `Models` to `/settings/models`
- `Fleet` to `/settings/fleet`
- `Features` to `/settings/features`
- `Setup` to `/settings/setup`

The link whose section equals the `section` prop has `aria-current="page"`. `section` is `models`, `fleet`, `features`, or `setup`. Children render after the nav.

`App.tsx`, only when `lensesClearUiEnabled()` is true:

- `settings/models` and `settings/llm` render `<SettingsLayout section="models"><LlmSettingsPage /></SettingsLayout>`.
- `settings/fleet` renders `<SettingsLayout section="fleet"><FleetSettingsPage /></SettingsLayout>`.
- `settings/features` renders `<SettingsLayout section="features"><SurfaceFeaturesSettingsPage /></SettingsLayout>`.
- `settings/setup` renders `<SettingsLayout section="setup"><SetupPage /></SettingsLayout>`.

When the flag is off, those five routes stay as they are. Do not change `settings/ux-insights` or `settings/agent-runtime`. Lazy-import `SettingsLayout` the way `ClearShipPage` is imported.

## Allowlist

- `lenses-enterprise/src/features/clear/settings/SettingsLayout.tsx` — new
- `lenses-enterprise/src/features/clear/settings/SettingsLayout.test.tsx` — new
- `lenses-enterprise/src/App.tsx` — edit, the five settings routes named above

## Denylist

- Any file not in the allowlist, including the existing settings pages.
- An `h1` in `SettingsLayout`.
- A fetch or a timer.
- Changing `settings/ux-insights`, `settings/agent-runtime`, or any route that is not one of the five.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** With the flag on, Models, Fleet, Features, and Setup share one settings nav, and the current section is marked. The layout adds no heading.

**Named tests.** Use `MemoryRouter`. Do not render the real settings pages.

- `test_the_nav_marks_the_current_section` — render `<SettingsLayout section="setup"><p>Setup body</p></SettingsLayout>` at `/settings/setup`. The navigation `Settings sections` has links `Models`, `Fleet`, `Features`, and `Setup` with hrefs `/settings/models`, `/settings/fleet`, `/settings/features`, and `/settings/setup`. `Setup` is current. The other three are not. The text `Setup body` is visible. There is no `h1`.
- `test_models_and_llm_use_the_models_section` — `App.tsx` contains `settings/models` and `settings/llm` each rendering `SettingsLayout section="models"` around `LlmSettingsPage` inside the flag check, and the fleet, features, and setup routes rendering `section="fleet"`, `section="features"`, and `section="setup"` around the existing pages. The flag-off element of each route is unchanged.

**Expected red-first failure:** `SettingsLayout.test.tsx` fails to resolve `./SettingsLayout`.

## Do

1. Write the test file. Run the check command. Confirm the expected failure and keep the output.
2. Add `SettingsLayout` and the five route wrappers.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/settings/SettingsLayout.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh L01
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: L01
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
