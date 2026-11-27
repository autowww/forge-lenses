# Findings — P7 — Release and process

Run: 2026-11-27, 3 commands, passed 18, failed 0.

- `systemctl --user is-active fl-clear-ui-fixture.service` → `active`
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/process.api.spec.ts --project=api` from `lenses-enterprise/` → passed 5, failed 0, 4.7s
- `/home/lzvyahin/.nvm/versions/node/v22.22.2/bin/npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/actions.api.spec.ts --project=api` from `lenses-enterprise/` → passed 13, failed 0, 5.7s

| id | scenario | severity | status | class | fix commit | re-test |
|---|---|---|---|---|---|---|
