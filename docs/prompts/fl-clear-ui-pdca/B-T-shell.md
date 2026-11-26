# B-T — Feature test stage for P2 — Shell and tokens

- Program: Forge Lenses clear UI (`docs/prompts/fl-clear-ui-pdca/`)
- Phase: P2 — Shell and tokens (frontend)
- Tester: Grok (one Task per step: T1, T2, T4)
- Remediator: Fable (main chat, T3)
- Kind: browser specs at 1440, 768 and 390 px, light and dark

You are testing a delivered feature. You do not change product code. You have no chat history; everything you need is in this file and the files it names. Work in `/home/lzvyahin/Code/forge-lenses` on branch `feature/clear-ui`.

The feature under test is the clear shell of Forge Lenses Studio, served by the fixture Studio at `http://127.0.0.1:17561/studio/`. It is on when `localStorage.lenses_clear_ui` is `'1'` (the helpers set this by default; `test.use({ clearFlag: 'off' })` sets `'0'`).

What the shell is, as delivered:

- Root `div.lc-root[data-testid="clear-shell"]` with `data-lc-theme="light"` or `"dark"`.
- Sidebar `nav.lc-sidebar[aria-label="Primary"]`: a brand link named `Forge Studio`, the four destinations `Requirements`, `Agents`, `Repos`, `Ship`, and `Settings` in a bottom group. The current one has `aria-current="page"`.
- At 700 px and below the sidebar is hidden and `nav[data-testid="clear-mobile-nav"]` shows the four destinations at the bottom; Settings is the link named `Settings` in the top bar (`a.lc-topbar__mobile-settings`).
- Top bar: a `button` named `Dark theme` with `aria-pressed`. The choice is stored in `localStorage.lenses_clear_theme`.
- `main#lc-main` holds the page. The first focusable element of the shell is the link `Skip to content`.
- Destination URLs: `/requirements`, `/agents`, `/repos`, `/ship/environments`, `/settings/models`.
- Old URL forms redirect (with replace) to path forms; the table is `clearRedirectTarget` in `lenses-enterprise/src/features/clear/shell/clearRoutes.ts`, and the outcome of each of the 64 legacy routes is `LEGACY_ROUTES` in `lenses-enterprise/src/features/clear/shell/legacyRouteOutcomes.ts`.

The pages inside the shell are still the pages of the old application in this phase. Their own content is not under test here; that they render inside the shell without errors is.

## Scenarios

Shell (`shell.spec.ts`; run on `desktop-light`, `desktop-dark`, `tablet-light`, `mobile-light`, `mobile-dark`). A scenario that depends on the viewport reads `page.viewportSize()` and asserts the behaviour for that width in the same test; it never skips.

- **B-S01** — Given the flag is on, when `/requirements` is opened, then the clear shell is visible, its `data-lc-theme` equals the project's theme, `main#lc-main` has text, there is exactly one `main` element, and the old header is absent (`header.le-header` count is 0).
- **B-S02** — Each of the four destinations is one click from `/requirements`: clicking it in the visible navigation (sidebar above 700 px, bottom navigation at 700 px and below) lands on its URL and it is the only link with `aria-current="page"` in that navigation.
- **B-S03** — Settings is one click away: the sidebar link above 700 px, the top-bar link at 700 px and below; the URL is `/studio/settings/models` and that link has `aria-current="page"`.
- **B-S04** — Exactly one primary navigation is visible at any width: above 700 px the sidebar is visible and the bottom navigation is not; at 700 px and below the reverse. At 768 px the sidebar is visible.
- **B-S05** — At 700 px and below every bottom-navigation link is at least 44 px high and the bottom navigation is inside the viewport (its bottom edge is not below `window.innerHeight`).
- **B-S06** — The skip link is the first stop: from a fresh load, the server-injected setup bar (`#lenses-setup-wizards`) is hidden, one `Tab` focuses `Skip to content`; `Enter` moves focus to `main#lc-main`.
- **B-S07** — The theme toggle works and persists: its `aria-pressed` matches the starting theme; after a click the root's `data-lc-theme` flips and `localStorage.lenses_clear_theme` holds the new value; after `page.reload()` the root still has the new theme and the toggle's `aria-pressed` agrees. (The helpers seed the stored theme only when none is stored, so a reload keeps the toggled value.)
- **B-S08** — Dark is really dark: with the root at `data-lc-theme="dark"`, the computed `background-color` of `.lc-root` is `rgb(7, 11, 18)`; with light it is not that colour.
- **B-S09** — (negative) With the flag off (`clearFlag: 'off'`), `/requirements` shows no clear shell (`[data-testid="clear-shell"]` count 0, `main#lc-main` count 0, `.le-studio-chrome` visible with text) and `/ship?panel=pipeline` keeps its URL (path `/studio/ship`, query `panel=pipeline`).
- **B-S10** — Old ship links land on the path form: `/ship?panel=pipeline` ends at `/studio/ship/pipeline` with no `panel` in the query; `/ship` ends at `/studio/ship/environments`; `/ship/nonsense` ends at `/studio/ship/environments`.
- **B-S11** — Other parameters survive a redirect: `/ship?panel=flows&project=alpha` ends at `/studio/ship/flows?project=alpha`.
- **B-S12** — Ship panels switch in path form: at `/ship/environments`, clicking the `Pipeline` button in the `Ship panels` navigation gives `/studio/ship/pipeline`; `Flows` gives `/studio/ship/flows`; Ship stays the current destination throughout.
- **B-S13** — Back does not loop: open `/requirements`, then go to `/deploy` by `page.goto`; it ends at `/studio/ship/pipeline`; `page.goBack()` returns to `/studio/requirements` and stays there.
- **B-S14** — Setup stays inside Studio until asked: an in-app move to `/wizards` (from `/requirements`, `history.pushState` to `/studio/wizards` followed by a `popstate` event, which is how an in-app link reaches the router) ends at `/studio/settings/setup` (the browser did not leave `/studio`), with an `h1` `Setup` and a link `Open setup wizards` whose `href` ends with `/wizards` and whose `target` is `_top`. Do not click it. A full page load of `/studio/wizards` is answered by the server and is covered by B-S20.
- **B-S15** — A record section URL is served: `/requirements/alpha%3AM1E3/plan` keeps its URL and Requirements is the current destination; `/requirements/alpha%3AM1E3/nonsense` ends at `/studio/requirements/alpha%3AM1E3`.
- **B-S16** — (negative) An unknown path ends at `/studio/requirements` inside the clear shell.
- In B-S02, B-S13 and B-S16 a landing on `/studio/requirements` compares the path only, for the reason given under B-S20.
- **B-S17** — No page inside the shell scrolls sideways at this width: `/requirements`, `/agents`, `/repos`, `/ship/environments`, `/settings/models`, `/settings/setup` each pass `expectNoHorizontalOverflow` (import it from the helpers).

Legacy routes (`legacy-routes.spec.ts`; run on `desktop-light` only, in four batches):

- **B-S20** — For each of the 64 entries of `LEGACY_ROUTES` (import the constant from `../../src/features/clear/shell/legacyRouteOutcomes`; assert its length is 64), one generated test: open the entry's `sample`, wait for the URL to settle, and check the outcome:
  - `redirect`: the final path and query equal `/studio` + `to`. Two exceptions: a landing on `/requirements` compares the path only (until P3 replaces it, the old requirements page adds its own scope query after it loads); and `wizards`, where a full page load is answered by the server before the application starts, so the test expects the server page (path `/studio/wizards`, an `h1` `Setup wizards`, no clear shell).
  - `same`, `fold`, `optional`, `leave`: the final path equals `/studio` + the sample's path.
  - In every case except `wizards` the clear shell is visible and `main#lc-main` has non-empty text.
  - `docs-health-session` additionally shows the text `Session not available` inside `main#lc-main`: its made-up session once unmounted the whole application (F-B-007).
  - `project-autonomy` may also call `allowConsoleError(page, /Failed to load resource.*\b404\b/)`: the autonomy-maturity server feature is off in the fixture and its API answers 404 by design.
  - Title format: `B-S20 [batchN] <legacy_id> -> <kind>`, where N is 1 to 4 and entry i (0-based) is in batch `Math.floor(i / 16) + 1`.
  - Samples that carry a made-up identifier (`s1`, `job-1`, `run-1`, `e1`, `hello`, `flow-1`, `site`, board `1`, `index.html`) may call `allowConsoleError(page, /Failed to load resource.*\b404\b/)`: the page asking for a thing that does not exist is expected. No other console error is allowed, and a 5xx is never allowed.
- **B-S21** — The fold outcomes are honest: for every `fold` entry, `clearRedirectTarget` is not involved yet, so the test for that entry (B-S20) asserts the legacy path is kept. No extra test; this line records that a fold that starts redirecting before its phase is a failure of B-S20.

## Allowlist

- `lenses-enterprise/e2e/clear-ui/shell.spec.ts` — new
- `lenses-enterprise/e2e/clear-ui/legacy-routes.spec.ts` — new
- `docs/prompts/fl-clear-ui-pdca/findings/B.md` — new; the detail sections only; Fable owns the index table's status, class, fix commit and re-test columns

Not allowed: any product source file, `helpers.ts` (report a helper gap as a finding), the fixture workspace or its builder, other spec files, this file, `STATUS.md`. No `git commit`.

## T1 Specs

1. Read `lenses-enterprise/e2e/clear-ui/helpers.ts`, `lenses-enterprise/e2e/clear-ui/canary.spec.ts`, `lenses-enterprise/playwright.clear-ui.config.ts`, and the two product files named above (`clearRoutes.ts`, `legacyRouteOutcomes.ts`). For selectors read `lenses-enterprise/src/features/clear/shell/ClearShell.tsx`, `PrimaryNav.tsx`, `MobileNav.tsx` and `TopBar.tsx`.
2. Write `shell.spec.ts`: one test per scenario B-S01 to B-S17, title prefixed with the scenario id. Import `test`, `expect`, `gotoStudio`, `expectNoHorizontalOverflow`, `allowConsoleError` from `./helpers`. Put the flag-off scenario in its own `test.describe` with `test.use({ clearFlag: 'off' })`.
3. Write `legacy-routes.spec.ts`: a loop over `LEGACY_ROUTES` generating the B-S20 tests.
4. After a `page.reload()` wait for the shell again before asserting (the workspace splash shows first).
5. Use role and name selectors first (`getByRole('link', { name: 'Agents' })` scoped to the visible navigation), test ids second, classes last.
6. Wait on conditions (`expect(page).toHaveURL(...)`, `expect(locator).toBeVisible()`), never on fixed delays.
7. You may add exploratory tests titled `'B-X01 …'`. You may not drop or merge scenarios. Never `.skip`, `.only` or `.fixme`.
8. Do not run Playwright in T1.

## T2 Run

One command per turn, from `lenses-enterprise/` unless stated, in this order:

1. `systemctl --user is-active fl-clear-ui-fixture.service` — if it is not `active`, stop and report; Fable starts it.
2. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/shell.spec.ts --project=desktop-light`
3. The same for `--project=desktop-dark`, then `--project=tablet-light`, then `--project=mobile-light`, then `--project=mobile-dark`: one command each.
4. `npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/legacy-routes.spec.ts --project=desktop-light --grep "\[batch1\]"`
5. The same for `batch2`, `batch3`, `batch4`: one command each.
6. Write `docs/prompts/fl-clear-ui-pdca/findings/B.md` in the format of `_test-stage-template.md`. A passing scenario gets no finding. Record the pass and fail counts read from each run. One finding per distinct defect, not per project: list the projects where it shows. If everything passed, the index table has a header and no rows.

If a spec is wrong (a selector that does not match what the product files say, a wrong wait), fix the spec and re-run that one command; say so in the report. If the product is wrong, do not fix it and do not weaken the test: record the finding.

## T3 Remediate

Fable only. Classify each finding (product defect, spec defect, fixture or environment defect, accepted deviation with a reason). One fix, one commit. Add a unit test where the defect reproduces below the browser. Missing scope becomes a new leaf. After a product fix Fable rebuilds the bundle and restarts the fixture service.

## T4 Re-test

Re-run the spec files Fable lists in the Round log, one file and one project per command. For each finding append the re-test result and evidence path to its detail section. Do not edit the index table's status.

## Run limits

- One Playwright command per turn, one spec file and one project per command, one worker, headless only.
- No headed mode, UI mode, debug mode or report server.
- Bundled Chromium with a temporary profile. Never the operator's Edge profile, never ports 9222 or 9223.
- Never build. Never start, stop or restart the fixture service. The bundle is built once per stage by Fable.
- Each command finishes in about 60 seconds; the per-test timeout is 30 seconds. If a command runs past two minutes, stop it and report.
- Stop signals: an AppArmor denial, `Command failed to spawn: Aborted`, or any sign of the desktop session degrading. Do not retry. Report the exact command so the operator can run it.
- Never lock the screen, log out, or kill session processes.

## Report

```
STEP: B-T1 | B-T2 | B-T4
SPEC FILES:
- path (N tests)
SCENARIO COVERAGE:
- B-S01 -> test title
RUN (T2/T4 only):
- command -> passed N, failed M, duration
FINDINGS FILE: path (N findings: b blocker, m major, n minor)
STOP SIGNALS: none | what happened and the exact command
OPEN QUESTIONS:
- none | question
```

## Round log

Appended by Fable: round number, findings triaged, fix commits, the spec files to re-run.

- **Round 1** (2026-11-26) — eight findings triaged (see the triage notes in `findings/B.md`).
  - Product fixes: F-B-004 `4e32a4a`, F-B-002 `473a96f`, F-B-005 `85345a7`, F-B-007 `1992477`.
  - Spec changes by Fable (scenario text above updated to match): F-B-001 path-only comparison for a landing on `/requirements`; F-B-003 B-S14 tests the in-app move and the `wizards` entry expects the server page; F-B-006 `local-site` special case removed; F-B-008 the 404 is allowed for `project-autonomy`.
  - Bundle rebuilt and fixture restarted after the fixes.
  - Re-run: `shell.spec.ts` on all five projects, and `legacy-routes.spec.ts` on `desktop-light` in its four batches. Both files in full, because the fixes touch shared code (page header, shell, location helper).
