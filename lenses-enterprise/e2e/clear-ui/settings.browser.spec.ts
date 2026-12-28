/**
 * P10 settings, search, and optional modules. One test per scenario L-S01 through L-S04.
 * These specs read the fixture workspace and reset it around every test.
 */
import type { Locator, Page } from '@playwright/test'

import { expect, gotoStudio, resetRequirementsState, test } from './helpers'

const EMPTY_SEARCH = 'Type a requirement, repository, or page.'
const NO_RESULTS = 'No results.'
const ONBOARDING_TITLE = 'Capture the onboarding outcome'
const NO_OPTIONAL = 'No optional modules are turned on.'

function settingsSections(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Settings sections' })
}

function optionalModules(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Optional modules' })
}

function primaryNav(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Primary' })
}

test.describe('settings, search, and optional modules', () => {
  test.beforeEach(() => resetRequirementsState())

  test.afterAll(() => resetRequirementsState())

  test('L-S01 settings routes mark the current section', async ({ page }) => {
    await gotoStudio(page, '/settings/models')

    const models = settingsSections(page).getByRole('link', { name: 'Models', exact: true })
    await expect(models).toHaveAttribute('href', '/studio/settings/models')
    await expect(models).toHaveAttribute('aria-current', 'page')

    await gotoStudio(page, '/settings/fleet')
    await expect(settingsSections(page).getByRole('link', { name: 'Fleet', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await gotoStudio(page, '/settings/features')
    await expect(settingsSections(page).getByRole('link', { name: 'Features', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await gotoStudio(page, '/settings/setup')
    const setup = settingsSections(page).getByRole('link', { name: 'Setup', exact: true })
    await expect(setup).toHaveAttribute('aria-current', 'page')
    await expect(setup).toHaveAttribute('href', '/studio/settings/setup')
  })

  test('L-S02 search opens from the keyboard, finds a requirement, and opens it', async ({ page }) => {
    await gotoStudio(page, '/requirements')
    await page.keyboard.press('Control+K')

    const dialog = page.getByRole('dialog', { name: 'Search' })
    await expect(dialog).toBeVisible()
    await dialog.getByRole('textbox', { name: 'Search', exact: true }).fill('onboarding')

    const hit = dialog.getByRole('link', { name: ONBOARDING_TITLE, exact: true })
    await expect(hit).toHaveAttribute('href', '/studio/requirements/alpha%3AM1E1')
    await hit.click()

    await expect(page).toHaveURL(/alpha%3AM1E1/)
    await expect(page.locator('body')).toContainText(ONBOARDING_TITLE)
  })

  test('L-S03 an empty search asks for text', async ({ page }) => {
    await gotoStudio(page, '/requirements')
    await page.keyboard.press('Control+K')

    const dialog = page.getByRole('dialog', { name: 'Search' })
    await expect(dialog).toContainText(EMPTY_SEARCH)

    await dialog.getByRole('textbox', { name: 'Search', exact: true }).fill('zzzz-not-a-requirement')
    await expect(dialog).toContainText(NO_RESULTS)
    await expect(dialog).not.toContainText(EMPTY_SEARCH)
  })

  test('L-S04 optional modules are reachable only through their deliberate entry', async ({ page }) => {
    await gotoStudio(page, '/settings/features')

    await expect(optionalModules(page)).toContainText(NO_OPTIONAL)
    await expect(primaryNav(page).getByRole('link', { name: 'Foundry', exact: true })).toHaveCount(0)
    await expect(primaryNav(page).getByRole('link', { name: 'UX insights', exact: true })).toHaveCount(0)
    await expect(settingsSections(page).getByRole('link', { name: 'UX insights', exact: true })).toHaveCount(0)

    await page.evaluate(() => {
      localStorage.setItem('lenses.surfaceFlags.v1', '{"ux_insights":true}')
    })
    await gotoStudio(page, '/settings/features')

    await expect(optionalModules(page).getByRole('link', { name: 'UX insights', exact: true })).toHaveAttribute(
      'href',
      '/studio/settings/ux-insights',
    )
    await expect(primaryNav(page).getByRole('link', { name: 'UX insights', exact: true })).toHaveCount(0)
    await expect(settingsSections(page).getByRole('link', { name: 'UX insights', exact: true })).toHaveCount(0)
  })
})
