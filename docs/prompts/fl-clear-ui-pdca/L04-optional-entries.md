# L04 — Optional entries

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P10 — Settings and optional surfaces (frontend)
- Executor: Grok (one Task, this leaf only)
- Orchestrator: Fable (main chat)
- Prior step: L03 (green in `STATUS.md`)

You are executing exactly one leaf. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`. The React app is in `lenses-enterprise/`; run frontend commands from that directory.

## Read first

1. `lenses-enterprise/src/features/clear/settings/SettingsLayout.tsx` — the four settings links. Do not add a fifth.
2. `lenses-enterprise/src/features/clear/settings/SettingsLayout.test.tsx` — `test_the_nav_marks_the_current_section` must keep passing.
3. `lenses-enterprise/src/features/surfaceCatalog.ts` — `OPTIONAL_SURFACES`. Each entry has `id`, `label`, and `routePrefixes`.
4. `lenses-enterprise/src/features/useSurfaceFlags.ts` — `isEnabled(id)` is the gate. Default is off.
5. `lenses-enterprise/src/features/surfaceFlagsStorage.ts` — `writeSurfaceFlags` and `SURFACE_STORAGE_KEY` (re-exported from the catalog).
6. `lenses-enterprise/src/features/clear/shell/clearNav.ts` — `PRIMARY_DESTINATIONS` is Requirements, Agents, Repos, and Ship.
7. `docs/prompts/fl-clear-ui-pdca/L01-settings-layout.md` — `settings/ux-insights` stays off the settings section nav.

### Contract excerpt

`optionalEntries(enabled)` reads `OPTIONAL_SURFACES`. A surface is included only when `enabled` contains its id and its first `routePrefixes` entry is a non-empty string. The result is `{ id, label, to }`, with `to` equal to that first prefix. Sort by `label` with `localeCompare`. A surface with no prefix is omitted. Do not invent a path.

`OptionalEntries` calls `isEnabled` for each catalog id. It renders a nav labelled `Optional modules`. When nothing is enabled, the nav shows `No optional modules are turned on.` and no links. Otherwise each entry is a link whose name is the catalog label and whose href is `to`.

`SettingsLayout` renders `OptionalEntries` only when `section` is `features`, after `children`. Models, Fleet, and Setup do not show it. The settings section nav stays Models, Fleet, Features, Setup. No fetch. No timer. No `h1`.

## Allowlist

- `lenses-enterprise/src/features/clear/settings/optionalEntries.ts` — new
- `lenses-enterprise/src/features/clear/settings/optionalEntries.test.ts` — new
- `lenses-enterprise/src/features/clear/settings/OptionalEntries.tsx` — new
- `lenses-enterprise/src/features/clear/settings/SettingsLayout.tsx` — edit
- `lenses-enterprise/src/features/clear/settings/SettingsLayout.test.tsx` — edit

## Denylist

- Any file not in the allowlist.
- A fifth link in the settings section nav, or a change to `PRIMARY_DESTINATIONS`.
- A network fetch or a timer.
- An `h1`.
- `git commit`, `git push`, `git stash`, `git reset`, branch changes.
- `.skip`, `.only`, `.fixme`, `xfail`.
- Full test suites, builds, servers, Playwright, and any command that locks the screen or ends the desktop session.
- More than one shell command per turn, or chained commands (`&&`, `;`).

## Plan

**Acceptance evidence:** An enabled optional surface is a link on the Features page, using its catalog path. A disabled surface is absent. The primary destinations and the settings section nav do not list it.

**Named tests.**

- `test_an_enabled_surface_keeps_its_catalog_path` — `optionalEntries(new Set(['ux_insights', 'foundry']))` returns Foundry to `/foundry` and UX insights to `/settings/ux-insights`, in that order.
- `test_a_surface_without_a_path_is_omitted` — `optionalEntries(new Set(['knowledge_rail']))` returns `[]`.
- `test_optional_modules_appear_only_when_enabled` — clear `lenses.surfaceFlags.v1`, render `SettingsLayout` with `section="features"` inside `MemoryRouter`. The nav `Optional modules` shows `No optional modules are turned on.` Write `{ ux_insights: true }` with `writeSurfaceFlags`, render again, and the link `UX insights` has href `/settings/ux-insights`. That nav has no link named `Foundry`. Rendering `section="setup"` does not show `No optional modules are turned on.`
- `test_the_primary_nav_does_not_list_optional_modules` — `PRIMARY_DESTINATIONS` labels are exactly `Requirements`, `Agents`, `Repos`, `Ship`. The settings section nav inside a features render is still exactly `Models`, `Fleet`, `Features`, `Setup`.

**Expected red-first failure:** `optionalEntries.test.ts` fails to resolve `./optionalEntries`, or the Features render has no nav named `Optional modules`. Write that assertion before the component exists.

## Do

1. Write the tests. Run the check command. Confirm the expected failure and keep the output.
2. Add `optionalEntries`, `OptionalEntries`, and the Features-only mount.
3. Run the check command until green, then the gate.

## Check

One command, under 30 seconds, from `lenses-enterprise/`:

```
npx vitest run src/features/clear/settings/optionalEntries.test.ts src/features/clear/settings/SettingsLayout.test.tsx
```

Then the gate, from the repo root:

```
./scripts/fl-clear-ui-pdca/check-phase-gate.sh L04
```

## Report

Return exactly this, and nothing else counts as evidence:

```
STEP: L04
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
