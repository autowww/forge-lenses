# Findings — P9 — Repos and Ship

Run: 2026-11-27, 2 commands, passed 3, failed 0.

- `systemctl --user is-active fl-clear-ui-fixture.service` → `active`
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/repos.browser.spec.ts --project=desktop-light` from `lenses-enterprise/` → passed 3, failed 0, 13.5s

| id | scenario | severity | status | class | fix commit | re-test |
|---|---|---|---|---|---|---|
