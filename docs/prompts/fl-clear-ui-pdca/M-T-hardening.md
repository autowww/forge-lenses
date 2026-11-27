# M-T — Feature test stage for P11 — Hardening

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P11 — Hardening
- Tester: Grok (one Task per step: T1, T2, T4)
- Remediator: Fable (main chat, T3)
- Kind: browser specs at 1440, 768 and 390 px, light and dark

You are testing a delivered feature. You do not change product code. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

The feature under test is the clear UI on the fixture Studio at `http://127.0.0.1:17561`. `gotoStudio(page, route)` opens it with the clear UI flag on. The project sets the theme: a project whose name ends in `dark` stores `lenses_clear_theme=dark` before the page loads.

The bundle the fixture serves is already built. Do not build it. Do not start, stop, or restart the fixture.

**These specs read the fixture workspace.** Call `resetRequirementsState()` in `test.beforeEach` and in `test.afterAll`.

Fixture facts, on a reset workspace:

- `alpha:M1E1` is titled `Capture the onboarding outcome`.
- The clear shell root is `[data-testid="clear-shell"]` and carries `data-lc-theme`.
- The flow hint is the paragraph `Swipe sideways to see the later phases.`
- The filter button whose name starts with `Needs you` is in the group `Filter requirements`.
- Playwright hrefs include the `/studio` basename.
- `M-S01` is already the test `M-S01 a keyboard user opens the list and a requirement` in `keyboard.browser.spec.ts`. Do not edit that file.

## Scenarios

- **M-S01** — A keyboard user opens the list and a requirement. Already specified in `keyboard.browser.spec.ts`. Do not rewrite it.
- **M-S02** — The shell theme follows the project: `gotoStudio(page, '/requirements')`. The element `[data-testid="clear-shell"]` has `data-lc-theme="dark"` when the project name ends with `dark`, and `data-lc-theme="light"` otherwise.
- **M-S03** — The swipe hint follows the width: `gotoStudio(page, '/requirements')`. When the project name starts with `desktop`, `Swipe sideways to see the later phases.` is hidden. When the project name starts with `tablet` or `mobile`, that text is visible.
- **M-S04** — Filter labels stay on one line on a phone: `gotoStudio(page, '/requirements')`. The button whose name starts with `Needs you` is visible. When the project name starts with `mobile`, its computed `white-space` is `nowrap`.

## Allowlist

- `lenses-enterprise/e2e/clear-ui/hardening.browser.spec.ts` — new
- `docs/prompts/fl-clear-ui-pdca/findings/M.md` — new; the detail sections only; Fable owns the index table's status, class, fix commit and re-test columns

Not allowed: any product source file, `helpers.ts` (report a helper gap as a finding), the fixture workspace builder, `keyboard.browser.spec.ts`, the other spec files, this file, `STATUS.md`. No `git commit`.

## T1 Specs

1. Read `lenses-enterprise/e2e/clear-ui/helpers.ts`, `lenses-enterprise/e2e/clear-ui/settings.browser.spec.ts`, and `lenses-enterprise/playwright.clear-ui.config.ts`.
2. Write `hardening.browser.spec.ts` with one test each for M-S02, M-S03 and M-S04. Import `test`, `expect`, `gotoStudio` and `resetRequirementsState` from `./helpers`.
3. Titles: `M-S02 the shell theme follows the project`, `M-S03 the swipe hint follows the width`, `M-S04 filter labels stay on one line on a phone`.
4. `test.beforeEach(() => resetRequirementsState())` and `test.afterAll(() => resetRequirementsState())`.
5. Read the project name from `test.info().project.name`.
6. Do not run Playwright in T1. There is no `e2e/clear-ui/tsconfig.json`, so do not run `tsc`.

## T2 Run

One command per turn. Do not build, and do not start or restart the fixture.

1. `systemctl --user is-active fl-clear-ui-fixture.service` — if it is not `active`, stop and report; Fable starts it.
2. From `lenses-enterprise/`, run only the command in the newest Round log entry that says `Next command`.
3. Write or update `docs/prompts/fl-clear-ui-pdca/findings/M.md`. A passing scenario gets no finding. Record the pass and fail counts read from that run. If everything passed, the index table has a header and no rows. On a later command, append the counts; do not delete an earlier failure.

A failing test is a finding, not something to make pass: do not weaken an assertion or change a scenario to fit what the server does. If you believe the scenario is wrong, say so in the finding.

The full stage is every browser spec on `desktop-light`, `desktop-dark`, `tablet-light`, `tablet-dark`, `mobile-light` and `mobile-dark`, then every `*.api.spec.ts` on `api`. Fable names the next command after each run. This task runs one of them.

## T3 Remediate

Fable only. Classify each finding (product defect, spec defect, fixture or environment defect, accepted deviation with a reason). One fix, one commit. Add a unit test where the defect reproduces below the browser. Missing scope becomes a new leaf.

## T4 Re-test

Re-run the spec files Fable lists in the Round log, one file and one project per command. For each finding append the re-test result and evidence path to its detail section. Do not edit the index table's status.

## Run limits

- One Playwright command per turn, one spec file per command, one project per command, one worker, headless only.
- No headed mode, UI mode, debug mode or report server.
- Never the operator's Edge profile, never ports 9222 or 9223.
- Never build. Never start, stop or restart the fixture service.
- A spec file finishes in about 90 seconds; the per-test timeout is 30 seconds.
- Stop signals: an AppArmor denial, `Command failed to spawn: Aborted`, or any sign of the desktop session degrading. Do not retry. Report the exact command so the operator can run it.
- Never lock the screen, log out, or kill session processes.

## Report

```
STEP: M-T1 | M-T2 | M-T4
SPEC FILES:
- path (N tests)
SCENARIO COVERAGE:
- M-S01 -> test title
- M-S02 -> test title
- M-S03 -> test title
- M-S04 -> test title
RUN (T2/T4 only):
- command -> passed N, failed M, duration
FINDINGS FILE: path (N findings: b blocker, m major, n minor)
STOP SIGNALS: none | what happened and the exact command
OPEN QUESTIONS:
- none | question
```

## Round log

Appended by Fable: round number, findings triaged, fix commits, the spec files to re-run.

- Round 1: `hardening.browser.spec.ts --project=desktop-light` passed 3, failed 0, 10.0s. No findings. Studio 1.0.125.
- Round 2: `hardening.browser.spec.ts --project=desktop-dark` passed 3, failed 0, 10.1s. No findings.
- Round 3: `hardening.browser.spec.ts --project=tablet-light` passed 3, failed 0, 9.8s. No findings.
- Round 4: `hardening.browser.spec.ts --project=tablet-dark` passed 3, failed 0, 10.5s. No findings.
- Round 5: `hardening.browser.spec.ts --project=mobile-light` passed 3, failed 0, 11.3s. No findings.
- Round 6: `hardening.browser.spec.ts --project=mobile-dark` passed 3, failed 0, 10.9s. No findings. Hardening spec is green on all six browser projects.
- Round 7: `keyboard.browser.spec.ts --project=desktop-light` passed 1, failed 0, 6.7s. No findings.
- Round 8: `keyboard.browser.spec.ts --project=mobile-light` passed 1, failed 0, 5.5s. No findings.
- Round 9: `settings.browser.spec.ts --project=mobile-light` passed 4, failed 0, 22.4s. No findings.
- Round 10: `shell.spec.ts --project=mobile-dark` passed 16, failed 1, 1.8m. F-M-001 blocker, B-S12. Spec defect: the clear ship page uses `Ship sections` links. Fix `a0d79b6`.
- Round 11: re-test `shell.spec.ts --project=mobile-dark` passed 17, failed 0, 1.3m. F-M-001 fixed.
- Round 12: `shell.spec.ts --project=desktop-light` passed 17, failed 0, 1.2m. No new findings.
- Next command: `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/shell.spec.ts --project=desktop-dark`
