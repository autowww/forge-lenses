import { readFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test as base, type APIRequestContext, type Locator, type Page } from '@playwright/test'

/**
 * Shared helpers for the clear UI specs.
 *
 * Import `test` and `expect` from here, never from '@playwright/test', so every spec inherits:
 *   - a fixture Studio that is not listening is a failure, never a skip
 *   - no console errors and no 5xx responses
 *   - no horizontal page overflow
 *   - at most one h1
 * Dialog specs additionally call `expectFocusReturns`.
 */

export type ClearOptions = {
  /** Clear UI flag in localStorage before the app loads: 'on' sets '1', 'off' sets '0', 'unset' leaves it alone. */
  clearFlag: 'on' | 'off' | 'unset'
  /** Theme stored before the app first loads in a context; later loads keep whatever the app stored. */
  clearTheme: 'light' | 'dark'
}

type ClearFixtures = {
  /** Fails the test when the fixture Studio is not listening. */
  server: void
}

const allowedConsoleErrors = new WeakMap<Page, RegExp[]>()

/** Declare a console error this test expects (for example a deliberate 404 probe). Use sparingly and say why. */
export function allowConsoleError(page: Page, pattern: RegExp): void {
  allowedConsoleErrors.set(page, [...(allowedConsoleErrors.get(page) ?? []), pattern])
}

export const PORT = process.env.E2E_CLEAR_UI_PORT ?? '17561'
export const ORIGIN = `http://127.0.0.1:${PORT}`
const START_HINT =
  'Start it with: systemd-run --user --unit=fl-clear-ui-fixture --collect ' +
  '--working-directory="$REPO" "$REPO/lenses-enterprise/scripts/e2e-clear-ui-with-fixture.sh"'

export type FixtureInfo = { port: number; fleet_port: number; workspace: string }

/** Where the running fixture service put its workspace and its fake Fleet. Throws when the service is down. */
export function fixtureInfo(): FixtureInfo {
  const file =
    process.env.E2E_CLEAR_UI_INFO ?? path.join(process.env.XDG_RUNTIME_DIR ?? '/tmp', 'fl-clear-ui-fixture.json')
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as FixtureInfo
  } catch {
    throw new Error(`Fixture info file not found at ${file}. ${START_HINT}`)
  }
}

/** A server that is not listening is a failure, never a skip. */
export async function requireServer(request: APIRequestContext): Promise<void> {
  let status = 0
  let detail = ''
  try {
    const res = await request.get(`${ORIGIN}/api/workspace-state`, { timeout: 5000 })
    status = res.status()
  } catch (err) {
    detail = err instanceof Error ? err.message.split('\n')[0] : String(err)
  }
  if (status !== 200) {
    throw new Error(`Fixture Studio is not listening on ${ORIGIN} (status ${status || 'none'} ${detail}). ${START_HINT}`)
  }
}

export const test = base.extend<ClearOptions & ClearFixtures>({
  clearFlag: ['on', { option: true }],
  clearTheme: ['light', { option: true }],

  server: [
    async ({ request }, use) => {
      await requireServer(request)
      await use()
    },
    { auto: true },
  ],

  context: async ({ context, clearFlag, clearTheme }, use) => {
    await context.addInitScript(
      ([flag, theme]) => {
        try {
          if (flag === 'on') window.localStorage.setItem('lenses_clear_ui', '1')
          if (flag === 'off') window.localStorage.setItem('lenses_clear_ui', '0')
          // Seed once per context: a theme the test toggles must survive a reload.
          if (window.localStorage.getItem('lenses_clear_theme') === null) {
            window.localStorage.setItem('lenses_clear_theme', theme)
          }
        } catch {
          /* storage unavailable on about:blank */
        }
      },
      [clearFlag, clearTheme] as const,
    )
    await use(context)
  },

  // The checks ride on `page`, so an API spec that never asks for a page never launches a browser.
  page: async ({ page }, use, testInfo) => {
    const consoleErrors: string[] = []
    const serverErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`))
    page.on('response', (res) => {
      if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.request().method()} ${res.url()}`)
    })

    await use(page)

    // Only judge a test that otherwise passed, so the first real failure stays the reported one.
    if (testInfo.status !== testInfo.expectedStatus) return
    const allowed = allowedConsoleErrors.get(page) ?? []
    const unexpected = consoleErrors.filter((text) => !allowed.some((re) => re.test(text)))
    expect(unexpected, 'console errors').toEqual([])
    expect(serverErrors, '5xx responses').toEqual([])
    if (!page.isClosed() && page.url().startsWith(ORIGIN)) {
      await expectNoHorizontalOverflow(page)
      await expectAtMostOneH1(page)
    }
  },
})

export { expect }

/** Navigate inside Studio (`/requirements` becomes `/studio/requirements`) and wait for the workspace splash to end. */
export async function gotoStudio(page: Page, route: string): Promise<void> {
  const target = route.startsWith('/studio') ? route : `/studio${route.startsWith('/') ? route : `/${route}`}`
  await page.goto(target, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    () => {
      const text = document.body?.innerText ?? ''
      return text.trim().length > 0 && !text.includes('Receiving workspace') && !text.includes('Scanning workspace')
    },
    undefined,
    { timeout: 20_000 },
  )
}

/** The page itself must not scroll sideways; wide content pans inside its own region. */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const el = document.documentElement
    return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }
  })
  expect(overflow.scrollWidth, 'horizontal page overflow').toBeLessThanOrEqual(overflow.clientWidth + 1)
}

export async function expectAtMostOneH1(page: Page): Promise<void> {
  expect(await page.locator('h1:visible').count(), 'visible h1 count').toBeLessThanOrEqual(1)
}

/** Open a dialog from `trigger`, close it with `close`, and require focus to be back on the trigger. */
export async function expectFocusReturns(page: Page, trigger: Locator, close: () => Promise<void>): Promise<void> {
  await trigger.focus()
  await trigger.press('Enter')
  await expect(page.locator('dialog[open]')).toBeVisible()
  await close()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(trigger).toBeFocused()
}

/** GET a JSON API path on the fixture Studio. */
export async function apiGet(
  request: APIRequestContext,
  apiPath: string,
): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await request.get(`${ORIGIN}${apiPath}`)
  const text = await res.text()
  let body: Record<string, unknown> = {}
  try {
    body = JSON.parse(text) as Record<string, unknown>
  } catch {
    body = { _raw: text.slice(0, 500) }
  }
  return { status: res.status(), body }
}

/** Requirement key as one path segment. */
export function keySegment(key: string): string {
  return encodeURIComponent(key)
}
