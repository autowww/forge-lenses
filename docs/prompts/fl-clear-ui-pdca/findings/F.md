# Findings — P6 — Requirement record

Run: 2026-11-27, 2 commands, passed 9, failed 2.

- `systemctl --user is-active fl-clear-ui-fixture.service` → `active`
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/requirement.browser.spec.ts --project=desktop-light` from `lenses-enterprise/` → passed 9, failed 2, 49.7s

The failing pages show Define, Plan, Build, Review, and Release. They do not show the old Spec, Breakdown, or Agent panels.

| id | scenario | severity | status | class | fix commit | re-test |
|---|---|---|---|---|---|---|
| F-F-001 | F-S01 | blocker | fixed | product | e814511 | passed |
| F-F-002 | F-S04 | blocker | fixed | product | e814511 | passed |

## F-F-001

- Spec and test: `e2e/clear-ui/requirement.browser.spec.ts` › `F-S01 a deep link opens that section`
- Severity: blocker (an invariant is violated)
- Expected: `gotoStudio` to `/requirements/alpha%3AM1E3/plan` ends on `/plan`. The `h1` is the record's title. The document has one `h1`. In `Requirement sections`, only Plan has `aria-current="page"`.
- Observed: the URL check passed (`expectPathEnds` `/plan`). The heading whose accessible name is the record title was visible. `locator('h1')` stayed at 2 for the 10s timeout, so the single-`h1` check failed. The Plan `aria-current` check did not run. The screenshot shows the title "Export requirement evidence", the section row Define / Plan / Build / Review / Release with Plan selected, and `Approve plan`.
- Evidence: `lenses-enterprise/test-results/clear-ui/requirement.browser-requir-6aa65-eep-link-opens-that-section-desktop-light/test-failed-1.png`, `lenses-enterprise/test-results/clear-ui/requirement.browser-requir-6aa65-eep-link-opens-that-section-desktop-light/error-context.md`, and `lenses-enterprise/test-results/clear-ui/requirement.browser-requir-6aa65-eep-link-opens-that-section-desktop-light/trace.zip`
- Suspected area: `RequirementWorkspace` renders the record title as an `h1` (`lenses-enterprise/src/features/clear/requirement/RequirementWorkspace.tsx`). `Layout` keeps `Splash` mounted after the studio is ready, and that splash still contains `<h1>Studio</h1>` while its root is `hidden` (`lenses-enterprise/src/components/Splash.tsx`, `lenses-enterprise/src/components/Layout.tsx`). The run did not print the second heading's text. The accessible-name check ignores the hidden splash; `locator('h1')` counts it.
- Re-test: passed, 2026-11-27. `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/requirement.browser.spec.ts --project=desktop-light` from `lenses-enterprise/`: passed 11, failed 0, 27.5s. ✓ 1 [desktop-light] › e2e/clear-ui/requirement.browser.spec.ts:97:3 › requirement record › F-S01 a deep link opens that section (2.3s). No failure artifact.

## F-F-002

- Spec and test: `e2e/clear-ui/requirement.browser.spec.ts` › `F-S04 a plan is requested and then approved`
- Severity: blocker (journey cannot complete, and an invariant is violated)
- Expected: on `/requirements/alpha%3AM1E1/overview`, the `h1` is the record's title and the document has one `h1`. Click `Create a plan`, then `Approve plan`. The ledger gains one `plan.requested` and one `plan.approved`. The `h1` is still the record's title.
- Observed: the heading whose accessible name is the record title was visible. `locator('h1')` stayed at 2 for the 10s timeout. `Create a plan` was not clicked. The ledger checks and the later title check did not run. The screenshot shows the title "Capture the onboarding outcome", Define selected, and a visible `Create a plan` button.
- Evidence: `lenses-enterprise/test-results/clear-ui/requirement.browser-requir-cdf1e-requested-and-then-approved-desktop-light/test-failed-1.png`, `lenses-enterprise/test-results/clear-ui/requirement.browser-requir-cdf1e-requested-and-then-approved-desktop-light/error-context.md`, and `lenses-enterprise/test-results/clear-ui/requirement.browser-requir-cdf1e-requested-and-then-approved-desktop-light/trace.zip`
- Suspected area: same pair of `h1` elements as F-F-001. The approve journey was not reached.
- Re-test: passed, 2026-11-27. `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/requirement.browser.spec.ts --project=desktop-light` from `lenses-enterprise/`: passed 11, failed 0, 27.5s. ✓ 4 [desktop-light] › e2e/clear-ui/requirement.browser.spec.ts:130:3 › requirement record › F-S04 a plan is requested and then approved (2.5s). No failure artifact.
