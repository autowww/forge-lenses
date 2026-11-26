/**
 * P2 shell. One test per scenario B-S01 through B-S17.
 * A viewport-dependent scenario reads the project width and asserts that width; it does not skip.
 */
import type { Page } from '@playwright/test'

import { expect, expectNoHorizontalOverflow, gotoStudio, test } from './helpers'

/** Sidebar is shown above this width. At this width and below, the bottom navigation is shown. */
const NARROW_MAX_PX = 700

const DARK_ROOT_BACKGROUND = 'rgb(7, 11, 18)'

const DESTINATIONS = [
  { label: 'Requirements', pathname: '/studio/requirements' },
  { label: 'Agents', pathname: '/studio/agents' },
  { label: 'Repos', pathname: '/studio/repos' },
  { label: 'Ship', pathname: '/studio/ship/environments' },
] as const

const SHELL_PAGES = [
  '/requirements',
  '/agents',
  '/repos',
  '/ship/environments',
  '/settings/models',
  '/settings/setup',
] as const

function viewportWidth(page: Page): number {
  const width = page.viewportSize()?.width
  if (width === undefined) throw new Error('Playwright viewport is not set')
  return width
}

function isNarrow(page: Page): boolean {
  return viewportWidth(page) <= NARROW_MAX_PX
}

/** The one primary navigation that is visible at this width. */
function primaryNav(page: Page) {
  return isNarrow(page) ? page.getByTestId('clear-mobile-nav') : page.locator('nav.lc-sidebar')
}

/** Settings lives in the sidebar above 700px and in the top bar at 700px and below. */
function settingsLink(page: Page) {
  if (isNarrow(page)) {
    return page.locator('header.lc-topbar').getByRole('link', { name: 'Settings', exact: true })
  }
  return page.locator('nav.lc-sidebar').getByRole('link', { name: 'Settings', exact: true })
}

function decodedLocation(page: Page): { pathname: string; search: string } {
  const url = new URL(page.url())
  return { pathname: decodeURIComponent(url.pathname), search: url.search }
}

const REQUIREMENTS_PATH = '/studio/requirements'

/**
 * Wait until a client redirect has settled, then compare path and query separately.
 * A landing on the requirements list compares the path only: until P3 replaces it, the old
 * requirements page adds its own scope query (`wbs_p`, `repo`) after it loads.
 */
async function expectStudioLocation(page: Page, pathname: string, search = ''): Promise<void> {
  if (pathname === REQUIREMENTS_PATH && search === '') {
    await expect.poll(() => decodedLocation(page).pathname).toBe(pathname)
    return
  }
  await expect.poll(() => decodedLocation(page)).toEqual({ pathname, search })
}

async function openStudio(page: Page, route: string): Promise<void> {
  await gotoStudio(page, route)
  await expect(page.getByTestId('clear-shell')).toBeVisible()
}

/** The workspace splash is painted again after a reload, before the shell returns. */
async function waitForShellAfterReload(page: Page): Promise<void> {
  await expect(page.getByTestId('clear-shell')).toBeVisible({ timeout: 20_000 })
}

async function expectOnlyCurrent(page: Page, label: string): Promise<void> {
  const nav = primaryNav(page)
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1)
  await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute('aria-current', 'page')
}

test.describe('shell', () => {
  test('B-S01 clear shell shows the project theme and replaces the old header', async ({ page, clearTheme }) => {
    await openStudio(page, '/requirements')
    const shell = page.getByTestId('clear-shell')
    await expect(shell).toHaveClass(/\blc-root\b/)
    await expect(shell).toHaveAttribute('data-lc-theme', clearTheme)
    await expect(page.locator('main')).toHaveCount(1)
    await expect(page.locator('main#lc-main')).toHaveText(/\S/)
    await expect(page.locator('header.le-header')).toHaveCount(0)
  })

  test('B-S02 each destination is one click from requirements', async ({ page }) => {
    for (const destination of DESTINATIONS) {
      await openStudio(page, '/requirements')
      await primaryNav(page).getByRole('link', { name: destination.label, exact: true }).click()
      await expectStudioLocation(page, destination.pathname)
      await expectOnlyCurrent(page, destination.label)
    }
  })

  test('B-S03 settings is one click from requirements', async ({ page }) => {
    await openStudio(page, '/requirements')
    const link = settingsLink(page)
    await link.click()
    await expectStudioLocation(page, '/studio/settings/models')
    await expect(link).toHaveAttribute('aria-current', 'page')
  })

  test('B-S04 exactly one primary navigation is visible', async ({ page }) => {
    await openStudio(page, '/requirements')
    const width = viewportWidth(page)
    const sidebar = page.locator('nav.lc-sidebar')
    const bottom = page.getByTestId('clear-mobile-nav')
    if (width <= NARROW_MAX_PX) {
      await expect(sidebar).toBeHidden()
      await expect(bottom).toBeVisible()
    } else {
      await expect(sidebar).toBeVisible()
      await expect(bottom).toBeHidden()
    }
    if (width === 768) await expect(sidebar).toBeVisible()
    await expect(primaryNav(page)).toHaveAttribute('aria-label', 'Primary')
    await expect(page.getByRole('navigation', { name: 'Primary', exact: true })).toHaveCount(1)
  })

  test('B-S05 bottom navigation links are at least 44px and stay inside the viewport', async ({ page }) => {
    await openStudio(page, '/requirements')
    const bottom = page.getByTestId('clear-mobile-nav')
    if (viewportWidth(page) > NARROW_MAX_PX) {
      await expect(bottom).toBeHidden()
      return
    }
    await expect(bottom).toBeVisible()
    const fit = await bottom.evaluate((nav) => {
      const rect = nav.getBoundingClientRect()
      const heights = [...nav.querySelectorAll('a')].map((link) => link.getBoundingClientRect().height)
      return { bottom: rect.bottom, innerHeight: window.innerHeight, heights }
    })
    expect(fit.heights).toHaveLength(4)
    fit.heights.forEach((height, index) => {
      expect(height, `bottom navigation link ${index + 1}`).toBeGreaterThanOrEqual(44)
    })
    // One pixel covers subpixel rounding. The bar's bottom edge must not fall below the viewport.
    expect(fit.bottom).toBeLessThanOrEqual(fit.innerHeight + 1)
  })

  test('B-S06 skip link is the first tab stop and focuses main', async ({ page }) => {
    await openStudio(page, '/requirements')
    const skip = page.getByRole('link', { name: 'Skip to content', exact: true })
    await expect(skip).toBeAttached()
    // The server-injected setup bar would otherwise take the first tab stop and cover the sidebar.
    await expect(page.locator('#lenses-setup-wizards')).toBeHidden()
    await page.keyboard.press('Tab')
    await expect(skip).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.locator('main#lc-main')).toBeFocused()
  })

  test('B-S07 theme toggle flips, is stored, and survives reload', async ({ page, clearTheme }) => {
    await openStudio(page, '/requirements')
    const shell = page.getByTestId('clear-shell')
    const toggle = page.getByRole('button', { name: 'Dark theme', exact: true })
    const next = clearTheme === 'dark' ? 'light' : 'dark'
    await expect(shell).toHaveAttribute('data-lc-theme', clearTheme)
    await expect(toggle).toHaveAttribute('aria-pressed', clearTheme === 'dark' ? 'true' : 'false')
    await toggle.click()
    await expect(shell).toHaveAttribute('data-lc-theme', next)
    await expect.poll(() => page.evaluate(() => window.localStorage.getItem('lenses_clear_theme'))).toBe(next)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitForShellAfterReload(page)
    await expect(shell).toHaveAttribute('data-lc-theme', next)
    await expect(toggle).toHaveAttribute('aria-pressed', next === 'dark' ? 'true' : 'false')
  })

  test('B-S08 dark root background is rgb(7, 11, 18) and light is not', async ({ page, clearTheme }) => {
    await openStudio(page, '/requirements')
    const root = page.locator('.lc-root')
    await expect(root).toHaveAttribute('data-lc-theme', clearTheme)
    const color = await root.evaluate((element) => getComputedStyle(element).backgroundColor)
    if (clearTheme === 'dark') {
      expect(color).toBe(DARK_ROOT_BACKGROUND)
    } else {
      expect(clearTheme).toBe('light')
      expect(color).not.toBe(DARK_ROOT_BACKGROUND)
    }
  })

  test('B-S10 old ship links land on the path form', async ({ page }) => {
    const cases = [
      { route: '/ship?panel=pipeline', pathname: '/studio/ship/pipeline', search: '' },
      { route: '/ship', pathname: '/studio/ship/environments', search: '' },
      { route: '/ship/nonsense', pathname: '/studio/ship/environments', search: '' },
    ] as const
    for (const item of cases) {
      await gotoStudio(page, item.route)
      await expectStudioLocation(page, item.pathname, item.search)
      await expect(page.getByTestId('clear-shell')).toBeVisible()
    }
  })

  test('B-S11 a non-panel ship parameter survives the redirect', async ({ page }) => {
    await gotoStudio(page, '/ship?panel=flows&project=alpha')
    await expectStudioLocation(page, '/studio/ship/flows', '?project=alpha')
    expect(new URL(page.url()).searchParams.get('panel')).toBeNull()
  })

  test('B-S12 ship panel buttons switch the path and keep Ship current', async ({ page }) => {
    await openStudio(page, '/ship/environments')
    await expectStudioLocation(page, '/studio/ship/environments')
    await expectOnlyCurrent(page, 'Ship')
    const panels = page.getByRole('navigation', { name: 'Ship panels', exact: true })
    await panels.getByRole('button', { name: 'Pipeline', exact: true }).click()
    await expectStudioLocation(page, '/studio/ship/pipeline')
    await expectOnlyCurrent(page, 'Ship')
    await panels.getByRole('button', { name: 'Flows', exact: true }).click()
    await expectStudioLocation(page, '/studio/ship/flows')
    await expectOnlyCurrent(page, 'Ship')
  })

  test('B-S13 back from deploy returns to requirements and stays there', async ({ page }) => {
    await openStudio(page, '/requirements')
    await page.goto('/studio/deploy', { waitUntil: 'domcontentloaded' })
    await expectStudioLocation(page, '/studio/ship/pipeline')
    await expect(page.getByTestId('clear-shell')).toBeVisible()
    await page.goBack({ waitUntil: 'domcontentloaded' })
    await expectStudioLocation(page, '/studio/requirements')
    await waitForShellAfterReload(page)
    await expectOnlyCurrent(page, 'Requirements')
    expect(decodedLocation(page).pathname).toBe('/studio/requirements')
  })

  test('B-S14 an in-app move to wizards lands on setup inside studio', async ({ page }) => {
    // A full page load of /studio/wizards is answered by the server itself (see B-S20 `wizards`),
    // so the application's own redirect is reached the way an in-app link reaches it: through history.
    await openStudio(page, '/requirements')
    await page.evaluate(() => {
      window.history.pushState({}, '', '/studio/wizards')
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    await expectStudioLocation(page, '/studio/settings/setup')
    expect(new URL(page.url()).pathname.startsWith('/studio')).toBe(true)
    await expect(page.getByRole('heading', { level: 1, name: 'Setup', exact: true })).toBeVisible()
    const openWizards = page.getByRole('link', { name: 'Open setup wizards', exact: true })
    await expect(openWizards).toHaveAttribute('href', /\/wizards$/)
    await expect(openWizards).toHaveAttribute('target', '_top')
  })

  test('B-S15 a record section URL is kept and an unknown section folds back', async ({ page }) => {
    await gotoStudio(page, '/requirements/alpha%3AM1E3/plan')
    await expectStudioLocation(page, '/studio/requirements/alpha:M1E3/plan')
    await expectOnlyCurrent(page, 'Requirements')
    await gotoStudio(page, '/requirements/alpha%3AM1E3/nonsense')
    await expectStudioLocation(page, '/studio/requirements/alpha:M1E3')
    await expectOnlyCurrent(page, 'Requirements')
  })

  test('B-S16 an unknown path ends on requirements inside the shell', async ({ page }) => {
    await gotoStudio(page, '/no-such-route')
    await expectStudioLocation(page, '/studio/requirements')
    await expect(page.getByTestId('clear-shell')).toBeVisible()
    await expect(page.locator('main#lc-main')).toHaveText(/\S/)
  })

  test('B-S17 shell pages do not scroll sideways', async ({ page }) => {
    for (const route of SHELL_PAGES) {
      await openStudio(page, route)
      await expectNoHorizontalOverflow(page)
    }
  })
})

test.describe('shell, clear flag off', () => {
  test.use({ clearFlag: 'off' })

  test('B-S09 flag off shows the old studio and keeps the ship query', async ({ page }) => {
    await gotoStudio(page, '/requirements')
    await expect(page.getByTestId('clear-shell')).toHaveCount(0)
    await expect(page.locator('main#lc-main')).toHaveCount(0)
    const chrome = page.locator('.le-studio-chrome')
    await expect(chrome).toBeVisible()
    await expect(chrome).toHaveText(/\S/)

    await gotoStudio(page, '/ship?panel=pipeline')
    await expectStudioLocation(page, '/studio/ship', '?panel=pipeline')
  })
})
