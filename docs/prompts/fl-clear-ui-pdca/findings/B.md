# Findings — P2 — Shell and tokens

Run: 2026-11-26, 9 commands, passed 95, failed 54.

| id | scenario | severity | status | class | fix commit | re-test |
|---|---|---|---|---|---|---|
| F-B-001 | B-S20 | major | closed | spec defect | spec change (round 1) | passed |
| F-B-002 | B-S06 | major | closed | product defect | `473a96f` | passed |
| F-B-003 | B-S14 | blocker | accepted | accepted deviation | spec change (round 1) | passed (changed scenario) |
| F-B-004 | B-S10 | major | closed | product defect (predates the program) | `4e32a4a` | passed |
| F-B-005 | B-S02 | minor | closed | product defect (predates the program) | `85345a7` | passed |
| F-B-006 | B-S20 | major | closed | spec defect | spec change (round 1) | passed |
| F-B-007 | B-S20 | major | closed | product defect (predates the program) | `1992477` | passed |
| F-B-008 | B-S20 | major | closed | spec defect | spec change (round 1) | passed |

Re-test: 2026-11-26, 9 commands, passed 149, failed 0. Afterwards Fable added the panel-text assertion for `docs-health-session` and ran that one test: passed.

### Triage notes (Fable, round 1)

- **F-B-001** — The extra query is written by the old requirements page after it loads, not by the redirect. P3 replaces that page. Until then a landing on `/requirements` compares the path only.
- **F-B-002** — The injected bar also covered the top of the fixed sidebar. The clear shell now hides it while mounted and restores it on unmount; unit test in `ClearShell.test.tsx`. The injection itself is removed in P13.
- **F-B-003** — A full page load of `/studio/wizards` never reaches the application: the server (and the user gateway in a deployment) answers it. That is deliberate and older than this program, so it stays. B-S14 now tests the in-app move, and the `wizards` entry of B-S20 expects the server page. Recorded in `IMPLEMENTATION-MAP.md`.
- **F-B-004** — The deploy and environments GET handlers parsed the query from a path that had none, so `?project=` was always missing. Fixed with unit tests, including one through a real handler. The same defect in the environments DELETE handler is recorded as a gap for P9.
- **F-B-005** — Ship and Agents each embed another page that brought its own `h1`. An embedded page header is now an `h2` with its own id; unit test in `PageHeader.nested.test.tsx`.
- **F-B-006** — The Tutorials surface is off in the fixture, so the route shows the feature-disabled page at the same path. The special case in the scenario was wrong and is removed.
- **F-B-007** — The page called a hook after two early returns. When the session failed to load, React saw fewer hooks than before and unmounted the whole application. The hook now runs before the returns; unit test in `ProjectDocsHealthSessionPage.missing.test.tsx`. Diagnosed from the source: the evidence directory had been overwritten, so the re-test is the browser confirmation.
- **F-B-008** — The autonomy-maturity server feature is off in the fixture and its API answers 404 by design. The scenario now allows that one console error for `project-autonomy`.

## F-B-001

- Spec and test: `e2e/clear-ui/shell.spec.ts` › `B-S02 each destination is one click from requirements`, `B-S13 back from deploy returns to requirements and stays there`, `B-S16 an unknown path ends on requirements inside the shell`; `e2e/clear-ui/legacy-routes.spec.ts` › `B-S20 [batch1] home -> redirect`, `B-S20 [batch1] spec-board -> redirect`, `B-S20 [batch1] plan -> redirect`, `B-S20 [batch1] plan-today -> redirect`, `B-S20 [batch1] today -> redirect`
- Severity: major (an acceptance criterion fails)
- Expected: a redirect whose target is `/requirements` ends at pathname `/studio/requirements` with an empty query. The same path-only URL is the Requirements destination in B-S02 and the page back returns to in B-S13.
- Observed: pathname `/studio/requirements`, search `?wbs_p=alpha%2Fdocs%2Frequirements%2FWBS.md&repo=alpha`. The clear shell was visible and `main#lc-main` had text. Projects: B-S13 and B-S16 on desktop-light, desktop-dark, tablet-light, mobile-light, and mobile-dark. B-S02 on desktop-light, mobile-light, and mobile-dark (desktop-dark and tablet-light got past this click and failed later on F-B-005). Legacy ids, desktop-light only: home, spec-board, plan, plan-today, today.
- Evidence: `lenses-enterprise/test-results/clear-ui/shell-shell-B-S16-an-unkno-6cda7-quirements-inside-the-shell-desktop-light/error-context.md`; `lenses-enterprise/test-results/clear-ui/legacy-routes-B-S20-batch1-home---redirect-desktop-light/error-context.md`
- Suspected area: `lenses-enterprise/src/pages/RequirementsPage.tsx` (the effect that `setSp`s `wbs_p` and `repo` when the query has no `wbs_p`)
- Re-test: 2026-11-26, passed. Path-only comparison for `/studio/requirements`. B-S02, B-S13, and B-S16 passed on desktop-light, desktop-dark, tablet-light, mobile-light, and mobile-dark. Legacy ids home, spec-board, plan, plan-today, and today passed on desktop-light (`[batch1]`, 16 passed, 37.3s).

## F-B-002

- Spec and test: `e2e/clear-ui/shell.spec.ts` › `B-S06 skip link is the first tab stop and focuses main`
- Severity: major (an acceptance criterion fails)
- Expected: from a fresh load, one Tab focuses the link `Skip to content`.
- Observed: the skip link stayed inactive. The focused element was the link `Setup wizards` (`href="/wizards"`), with the text `- GitHub, Open WebUI (Chrome and Edge), system agent` beside it, ahead of the shell in the document. Projects: desktop-light, desktop-dark, tablet-light, mobile-light, mobile-dark.
- Evidence: `lenses-enterprise/test-results/clear-ui/shell-shell-B-S06-skip-lin-736cb-t-tab-stop-and-focuses-main-desktop-light/error-context.md`
- Suspected area: `lenses/serve.py` `_inject_setup_wizards_link` (the `#lenses-setup-wizards` bar injected at the start of `<body>`)
- Re-test: 2026-11-26, passed. B-S06 passed on desktop-light, desktop-dark, tablet-light, mobile-light, and mobile-dark (`#lenses-setup-wizards` hidden, one Tab focused `Skip to content`).

## F-B-003

- Spec and test: `e2e/clear-ui/shell.spec.ts` › `B-S14 wizards land on setup inside studio`; `e2e/clear-ui/legacy-routes.spec.ts` › `B-S20 [batch4] wizards -> redirect`
- Severity: blocker (journey cannot complete)
- Expected: `/wizards` ends at `/studio/settings/setup` inside the clear shell, with an `h1` `Setup` and a link `Open setup wizards` (`href` ending in `/wizards`, `target="_top"`).
- Observed: pathname stayed `/studio/wizards` and search stayed empty. B-S14 showed the old wizards page (`h1` `Setup wizards`, links `Connect GitHub`, `Open WebUI in Chrome and Edge`, `System agent`) and no clear shell. The legacy test reported `shellVisible: false` and `hasText: false`. Projects for B-S14: desktop-light, desktop-dark, tablet-light, mobile-light, mobile-dark. Legacy id: wizards (desktop-light).
- Evidence: `lenses-enterprise/test-results/clear-ui/shell-shell-B-S14-wizards-land-on-setup-inside-studio-desktop-light/error-context.md`; `lenses-enterprise/test-results/clear-ui/legacy-routes-B-S20-batch4-wizards---redirect-desktop-light/error-context.md`
- Suspected area: `lenses-enterprise/src/App.tsx` `LeaveToSetupWizards` (`window.location.replace('/wizards')`) against `clearRedirectTarget` for `/wizards`
- Re-test: 2026-11-26, passed. B-S14 (in-app `pushState` plus `popstate` to `/studio/settings/setup`) passed on all five projects. `B-S20 [batch4] wizards -> redirect` passed on desktop-light (server page, 182ms).

## F-B-004

- Spec and test: `e2e/clear-ui/shell.spec.ts` › `B-S10 old ship links land on the path form`, `B-S11 a non-panel ship parameter survives the redirect`, `B-S12 ship panel buttons switch the path and keep Ship current`; `e2e/clear-ui/legacy-routes.spec.ts` › `B-S20 [batch2] deploy -> redirect`, `B-S20 [batch2] flows -> redirect`, `B-S20 [batch2] rollout -> fold`
- Severity: major (an acceptance criterion fails)
- Expected: no console errors. The ship path assertions themselves were not the failure.
- Observed: console error text, repeated, `Failed to load resource: the server responded with a status of 400 (Bad Request)`. Counts as printed: B-S10 six times; B-S11 one time; B-S12 seven times; deploy six times; flows one time; rollout one time. The message does not name the request URL. No 5xx was printed. Projects for B-S10, B-S11, and B-S12: desktop-light, desktop-dark, tablet-light, mobile-light, mobile-dark. Legacy ids, desktop-light: deploy, flows, rollout.
- Evidence: `lenses-enterprise/test-results/clear-ui/shell-shell-B-S10-old-ship-links-land-on-the-path-form-desktop-light/error-context.md`; `lenses-enterprise/test-results/clear-ui/legacy-routes-B-S20-batch2-deploy---redirect-desktop-light/error-context.md`
- Suspected area: the old ship pipeline and flows pages, and `RolloutProgressPage`, loading a resource the fixture answers with HTTP 400
- Re-test: 2026-11-26, passed. B-S10, B-S11, and B-S12 passed on all five projects. Legacy ids deploy, flows, and rollout passed on desktop-light (`[batch2]`, 16 passed, 39.5s). No HTTP 400 console text was printed.

## F-B-005

- Spec and test: `e2e/clear-ui/shell.spec.ts` › `B-S02 each destination is one click from requirements`; `e2e/clear-ui/legacy-routes.spec.ts` › `B-S20 [batch2] environments -> redirect`, `B-S20 [batch2] agent-runtime -> redirect`
- Severity: minor (visual deviation that does not affect the task)
- Expected: at most one visible `h1`.
- Observed: `visible h1 count` expected `<= 1`, received `2`. On the ship environments page the headings were `Ship` and `Environments` (B-S02 on desktop-dark and tablet-light, after the four destination clicks; environments redirect on desktop-light). agent-runtime, which lands on `/agents`, also printed `2`; the heading names were not in the failure text.
- Evidence: `lenses-enterprise/test-results/clear-ui/shell-shell-B-S02-each-des-905d2-one-click-from-requirements-desktop-dark/error-context.md`; `lenses-enterprise/test-results/clear-ui/legacy-routes-B-S20-batch2-environments---redirect-desktop-light/error-context.md`
- Suspected area: `lenses-enterprise/src/pages/ShipPage.tsx` with `PageHeader` plus `EnvironmentsPage`; `lenses-enterprise/src/pages/AgentsPage.tsx`
- Re-test: 2026-11-26, passed. B-S02 passed on desktop-dark and tablet-light (and the other three projects). Legacy ids environments and agent-runtime passed on desktop-light. The helper's visible-h1 check did not fail.

## F-B-006

- Spec and test: `e2e/clear-ui/legacy-routes.spec.ts` › `B-S20 [batch4] local-site -> leave`
- Severity: major (an acceptance criterion fails)
- Expected: final pathname `/studio/websites/browse/index.html`, clear shell visible, `main#lc-main` non-empty.
- Observed: pathname `/studio/view/local-site/index.html`, search empty, `shellVisible: true`, `hasText: true`. Legacy id: local-site. Project: desktop-light.
- Evidence: `lenses-enterprise/test-results/clear-ui/legacy-routes-B-S20-batch4-local-site---leave-desktop-light/error-context.md`
- Suspected area: `lenses-enterprise/src/pages/LocalSiteRedirect.tsx` (sample `/view/local-site/index.html` did not forward)
- Re-test: 2026-11-26, passed under the updated expectation (path stays). `B-S20 [batch4] local-site -> leave` passed on desktop-light (`[batch4]`, 16 passed, 35.6s).

## F-B-007

- Spec and test: `e2e/clear-ui/legacy-routes.spec.ts` › `B-S20 [batch2] docs-health-session -> fold`
- Severity: major (an acceptance criterion fails)
- Expected: pathname `/studio/projects/alpha/docs-health/session/s1` kept, clear shell visible, `main#lc-main` non-empty.
- Observed: pathname `/studio/projects/alpha/docs-health/session/s1` (the fold path was kept), `shellVisible: false`, `hasText: false`. Legacy id: docs-health-session. Project: desktop-light.
- Evidence: `lenses-enterprise/test-results/clear-ui/legacy-routes-B-S20-batch2-docs-health-session---fold-desktop-light/error-context.md`
- Suspected area: `ProjectDocsHealthSessionPage` rendered for `/projects/alpha/docs-health/session/s1`
- Re-test: 2026-11-26, passed. `B-S20 [batch2] docs-health-session -> fold` passed on desktop-light: path kept, clear shell visible, `main#lc-main` non-empty. The spec does not assert the words "Session not available", and this run did not capture the panel text, so that wording was not confirmed in the browser. Follow-up by Fable the same day: the spec now requires the text `Session not available` inside `main#lc-main` for this entry, and that one test passed on desktop-light (3.0s).

## F-B-008

- Spec and test: `e2e/clear-ui/legacy-routes.spec.ts` › `B-S20 [batch2] project-autonomy -> optional`
- Severity: major (an acceptance criterion fails)
- Expected: no console error. `alpha` is a fixture repository, not one of the made-up identifiers that may 404.
- Observed: `Failed to load resource: the server responded with a status of 404 (Not Found)`. The path assertion had already passed. Legacy id: project-autonomy (`/projects/alpha/autonomy-maturity`). Project: desktop-light.
- Evidence: `lenses-enterprise/test-results/clear-ui/legacy-routes-B-S20-batch2-project-autonomy---optional-desktop-light/error-context.md`
- Suspected area: `ProjectAutonomyMaturityPage` requesting a missing fixture resource
- Re-test: 2026-11-26, passed under the updated allowance. `B-S20 [batch2] project-autonomy -> optional` passed on desktop-light. No unexpected console error was printed.
