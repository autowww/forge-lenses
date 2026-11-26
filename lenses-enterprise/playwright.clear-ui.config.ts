import { defineConfig, devices } from '@playwright/test'
import type { ClearOptions } from './e2e/clear-ui/helpers'

/**
 * Clear UI specs. Run one spec file and one project per command:
 *
 *   npx playwright test -c playwright.clear-ui.config.ts e2e/clear-ui/<file>.spec.ts --project=desktop-light
 *
 * There is deliberately no `webServer`: the fixture Studio is the transient user service
 * `fl-clear-ui-fixture.service` (see scripts/e2e-clear-ui-with-fixture.sh), started and stopped
 * explicitly, and Playwright never builds the bundle. A server that is not listening fails the run.
 *
 * `baseURL` is origin-only; specs navigate with `gotoStudio(page, '/requirements')`, which prefixes `/studio`.
 */
const port = process.env.E2E_CLEAR_UI_PORT ?? '17561'
const origin = `http://127.0.0.1:${port}`

const chromium = devices['Desktop Chrome']
const sizes = {
  desktop: { width: 1440, height: 900 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 390, height: 844 },
} as const

function browserProject(size: keyof typeof sizes, theme: 'light' | 'dark') {
  return {
    name: `${size}-${theme}`,
    testIgnore: /\.api\.spec\.ts$/,
    use: {
      ...chromium,
      viewport: sizes[size],
      hasTouch: size === 'mobile',
      colorScheme: theme,
      clearTheme: theme,
    },
  }
}

export default defineConfig<ClearOptions>({
  testDir: './e2e/clear-ui',
  outputDir: './test-results/clear-ui',
  fullyParallel: false,
  forbidOnly: true,
  retries: 0,
  workers: 1,
  reporter: [['list']],
  timeout: 30_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: origin,
    headless: true,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'off',
    clearFlag: 'on',
    clearTheme: 'light',
  },
  projects: [
    // Backend features: request context only, no browser is launched.
    { name: 'api', testMatch: /\.api\.spec\.ts$/ },
    browserProject('desktop', 'light'),
    browserProject('desktop', 'dark'),
    browserProject('tablet', 'light'),
    browserProject('tablet', 'dark'),
    browserProject('mobile', 'light'),
    browserProject('mobile', 'dark'),
  ],
})
