# L-T — Feature test stage for P10 — Settings, search, and optional modules

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P10 — Settings and optional surfaces (frontend)
- Tester: Grok (one Task per step: T1, T2, T4)
- Remediator: Fable (main chat, T3)
- Kind: browser specs, desktop-light only

You are testing a delivered feature. You do not change product code. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

The feature under test is the clear UI on the fixture Studio at `http://127.0.0.1:17561`. `gotoStudio(page, route)` opens it with the clear UI flag on.

The bundle the fixture serves is already built. Do not build it. Do not start, stop, or restart the fixture.

**This spec reads the fixture workspace.** Call `resetRequirementsState()` in `test.beforeEach` and in `test.afterAll`.

Fixture facts, on a reset workspace:

- `alpha:M1E1` is titled `Capture the onboarding outcome`.
- Search is the top-bar dialog. `Control+K` opens it. The field is labelled `Search`. The accessible name of a requirement hit is its title; the key is `aria-hidden`.
- An empty field shows `Type a requirement, repository, or page.` A query with no hit shows `No results.`
- Optional modules default to off. The storage key is `lenses.surfaceFlags.v1`.
- Playwright hrefs include the `/studio` basename.

## Scenarios

- **L-S01** — Settings routes mark the current section: `gotoStudio(page, '/settings/models')`. In the nav `Settings sections`, the link `Models` has href `/studio/settings/models` and `aria-current="page"`. `gotoStudio(page, '/settings/fleet')`. The link `Fleet` is current. `gotoStudio(page, '/settings/features')`. The link `Features` is current. `gotoStudio(page, '/settings/setup')`. The link `Setup` is current and has href `/studio/settings/setup`.
- **L-S02** — Search opens from the keyboard, finds a requirement, and opens it: `gotoStudio(page, '/requirements')`. Press `Control+K`. The dialog `Search` is visible. Fill the field `Search` with `onboarding`. The link `Capture the onboarding outcome` has href `/studio/requirements/alpha%3AM1E1`. Click it. The URL contains `alpha%3AM1E1` and the page shows `Capture the onboarding outcome`.
- **L-S03** — An empty search asks for text: `gotoStudio(page, '/requirements')`. Press `Control+K`. The dialog shows `Type a requirement, repository, or page.` Fill `Search` with `zzzz-not-a-requirement`. The dialog shows `No results.` and that prompt is gone.
- **L-S04** — Optional modules are reachable only through their deliberate entry: `gotoStudio(page, '/settings/features')`. The nav `Optional modules` shows `No optional modules are turned on.` The nav `Primary` has no link `Foundry` and no link `UX insights`. The nav `Settings sections` has no link `UX insights`. Set `lenses.surfaceFlags.v1` to `{"ux_insights":true}` and open `/settings/features` again. In `Optional modules`, the link `UX insights` has href `/studio/settings/ux-insights`. `Primary` and `Settings sections` still have no link `UX insights`.

## Allowlist

- `lenses-enterprise/e2e/clear-ui/settings.browser.spec.ts` — new
- `docs/prompts/fl-clear-ui-pdca/findings/L.md` — new; the detail sections only; Fable owns the index table's status, class, fix commit and re-test columns

Not allowed: any product source file, `helpers.ts` (report a helper gap as a finding), the fixture workspace builder, the other spec files, this file, `STATUS.md`. No `git commit`.

## T1 Specs

1. Read `lenses-enterprise/e2e/clear-ui/helpers.ts`, `lenses-enterprise/e2e/clear-ui/repos.browser.spec.ts`, and `lenses-enterprise/playwright.clear-ui.config.ts`.
2. Write `settings.browser.spec.ts`. Import `test`, `expect`, and the helpers from `./helpers`.
3. One test per scenario, title prefixed with the scenario id (`'L-S01 settings routes mark the current section'`).
4. `test.beforeEach(() => resetRequirementsState())` and `test.afterAll(() => resetRequirementsState())`.
5. You may add exploratory tests titled `'L-X01 …'`. You may not drop or merge scenarios.
6. Do not run Playwright in T1. There is no `e2e/clear-ui/tsconfig.json`, so do not run `tsc`.

## T2 Run

One command per turn, in this order. Do not build, and do not start or restart the fixture.

1. `systemctl --user is-active fl-clear-ui-fixture.service` — if it is not `active`, stop and report; Fable starts it.
2. From `lenses-enterprise/`: `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/settings.browser.spec.ts --project=desktop-light`
3. Write `docs/prompts/fl-clear-ui-pdca/findings/L.md` in the format of `_test-stage-template.md`. A passing scenario gets no finding. Record the pass and fail counts read from that run. If everything passed, the index table has a header and no rows.

A failing test is a finding, not something to make pass: do not weaken an assertion or change a scenario to fit what the server does. If you believe the scenario is wrong, say so in the finding.

## T3 Remediate

Fable only. Classify each finding (product defect, spec defect, fixture or environment defect, accepted deviation with a reason). One fix, one commit. Add a unit test where the defect reproduces below the browser. Missing scope becomes a new leaf.

## T4 Re-test

Re-run the spec files Fable lists in the Round log, one file per command. For each finding append the re-test result and evidence path to its detail section. Do not edit the index table's status.

## Run limits

- One Playwright command per turn, one spec file per command, one worker, headless only. This stage uses `--project=desktop-light` only.
- No headed mode, UI mode, debug mode or report server.
- Never the operator's Edge profile, never ports 9222 or 9223.
- Never build. Never start, stop or restart the fixture service.
- The spec finishes in about 90 seconds; the per-test timeout is 30 seconds.
- Stop signals: an AppArmor denial, `Command failed to spawn: Aborted`, or any sign of the desktop session degrading. Do not retry. Report the exact command so the operator can run it.
- Never lock the screen, log out, or kill session processes.

## Report

```
STEP: L-T1 | L-T2 | L-T4
SPEC FILES:
- path (N tests)
SCENARIO COVERAGE:
- L-S01 -> test title
RUN (T2/T4 only):
- command -> passed N, failed M, duration
FINDINGS FILE: path (N findings: b blocker, m major, n minor)
STOP SIGNALS: none | what happened and the exact command
OPEN QUESTIONS:
- none | question
```

## Round log

Appended by Fable: round number, findings triaged, fix commits, the spec files to re-run.

- Round 1: F-L-001 and F-L-002 are one product defect. The command bar listens for Ctrl+K on `document`, and search listened on `window` during bubble, so Find · Ask · Do opened and the Search dialog was not present. Search now listens during capture and stops the event. Fix `d65520c`. Re-run `lenses-enterprise/e2e/clear-ui/settings.browser.spec.ts`.
- Round 2: the re-test still opened Find · Ask · Do. Search now also listens on `document` during capture, and the command bar leaves Ctrl+K alone while the clear UI flag is on. Fix `c5e4199`. Re-run `lenses-enterprise/e2e/clear-ui/settings.browser.spec.ts`.
- Round 3: `gotoStudio` returned while the splash was still up, because the splash text is `Scanning your workspace…` and the wait looked for `Scanning workspace`. Control+K arrived before search was mounted. `gotoStudio` now waits until `.le-splash` is hidden. Fix `3de006e`. Re-run `lenses-enterprise/e2e/clear-ui/settings.browser.spec.ts`.
