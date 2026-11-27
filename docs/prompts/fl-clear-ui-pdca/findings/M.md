# Findings — P11 — Hardening

Run: 2026-11-27 to 2026-11-28, 12 commands, passed 74, failed 1.

- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/hardening.browser.spec.ts --project=desktop-light` from `lenses-enterprise/` → passed 3, failed 0, 10.0s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/hardening.browser.spec.ts --project=desktop-dark` from `lenses-enterprise/` → passed 3, failed 0, 10.1s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/hardening.browser.spec.ts --project=tablet-light` from `lenses-enterprise/` → passed 3, failed 0, 9.8s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/hardening.browser.spec.ts --project=tablet-dark` from `lenses-enterprise/` → passed 3, failed 0, 10.5s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/hardening.browser.spec.ts --project=mobile-light` from `lenses-enterprise/` → passed 3, failed 0, 11.3s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/hardening.browser.spec.ts --project=mobile-dark` from `lenses-enterprise/` → passed 3, failed 0, 10.9s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/keyboard.browser.spec.ts --project=desktop-light` from `lenses-enterprise/` → passed 1, failed 0, 6.7s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/keyboard.browser.spec.ts --project=mobile-light` from `lenses-enterprise/` → passed 1, failed 0, 5.5s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/settings.browser.spec.ts --project=mobile-light` from `lenses-enterprise/` → passed 4, failed 0, 22.4s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/shell.spec.ts --project=mobile-dark` from `lenses-enterprise/` → passed 16, failed 1, 1.8m
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/shell.spec.ts --project=mobile-dark` from `lenses-enterprise/` → passed 17, failed 0, 1.3m
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/shell.spec.ts --project=desktop-light` from `lenses-enterprise/` → passed 17, failed 0, 1.2m

| id | scenario | severity | status | class | fix commit | re-test |
|---|---|---|---|---|---|---|
| F-M-001 | B-S12 | blocker | fixed | spec defect | `a0d79b6` | passed, 17 of 17 in 1.3m |

## F-M-001

- Spec and test: `e2e/clear-ui/shell.spec.ts` › `B-S12 ship panel buttons switch the path and keep Ship current`
- Severity: blocker (journey cannot complete, or an invariant is violated)
- Expected: At `/studio/ship/environments`, with Ship current, clicking the `Pipeline` button in the navigation `Ship panels` lands on `/studio/ship/pipeline`, and clicking the `Flows` button lands on `/studio/ship/flows`. Ship stays the current destination throughout. The scenario is the acceptance text in `B-T-shell.md`; this run does not treat it as wrong.
- Observed: Test timeout of 30000ms. `locator.click` waited for `getByRole('navigation', { name: 'Ship panels', exact: true }).getByRole('button', { name: 'Pipeline', exact: true })` at `shell.spec.ts:214` and never clicked. The page was the clear shell on `/studio/ship/environments`, dark theme, with Ship current in the Primary navigation. The accessibility snapshot has `navigation "Ship sections"` containing links `Environments`, `Pipeline` (`/studio/ship/pipeline`), and `Flows` (`/studio/ship/flows`). The path assertions were not reached. The main region also shows an alert heading `The environments could not be loaded.` with a `Try again` button. The other 16 tests in this run passed.
- Evidence: `lenses-enterprise/test-results/clear-ui/shell-shell-B-S12-ship-pan-ffb7c--path-and-keep-Ship-current-mobile-dark/test-failed-1.png`, `lenses-enterprise/test-results/clear-ui/shell-shell-B-S12-ship-pan-ffb7c--path-and-keep-Ship-current-mobile-dark/error-context.md`, and `lenses-enterprise/test-results/clear-ui/shell-shell-B-S12-ship-pan-ffb7c--path-and-keep-Ship-current-mobile-dark/trace.zip`
- Suspected area: `ShipSections` in `lenses-enterprise/src/features/clear/ship/ClearShipPage.tsx` renders `nav aria-label="Ship sections"` and links. `lenses-enterprise/src/pages/ShipPage.tsx` renders `nav aria-label="Ship panels"` and buttons. Mobile-dark showed the clear ship page.
- Class: spec defect. P9 replaced the panel buttons with section links. The path journey is unchanged. The environments alert is that page's error state and was not what the locator waited on.
- Re-test: (appended in T4)
- Re-test: passed, 2026-11-28. `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/shell.spec.ts --project=mobile-dark` from `lenses-enterprise/`: passed 17, failed 0, 1.3m. ✓ 11 [mobile-dark] › e2e/clear-ui/shell.spec.ts:209:3 › shell › B-S12 ship panel buttons switch the path and keep Ship current (2.5s). No failure artifact under `lenses-enterprise/test-results/clear-ui`.

