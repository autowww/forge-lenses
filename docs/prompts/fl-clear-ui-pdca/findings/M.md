# Findings — P11 — Hardening

Run: 2026-11-27 to 2026-11-28, 7 commands, passed 19, failed 0.

- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/hardening.browser.spec.ts --project=desktop-light` from `lenses-enterprise/` → passed 3, failed 0, 10.0s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/hardening.browser.spec.ts --project=desktop-dark` from `lenses-enterprise/` → passed 3, failed 0, 10.1s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/hardening.browser.spec.ts --project=tablet-light` from `lenses-enterprise/` → passed 3, failed 0, 9.8s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/hardening.browser.spec.ts --project=tablet-dark` from `lenses-enterprise/` → passed 3, failed 0, 10.5s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/hardening.browser.spec.ts --project=mobile-light` from `lenses-enterprise/` → passed 3, failed 0, 11.3s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/hardening.browser.spec.ts --project=mobile-dark` from `lenses-enterprise/` → passed 3, failed 0, 10.9s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/keyboard.browser.spec.ts --project=desktop-light` from `lenses-enterprise/` → passed 1, failed 0, 6.7s

| id | scenario | severity | status | class | fix commit | re-test |
|---|---|---|---|---|---|---|
