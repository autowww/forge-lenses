/**
 * P9 repos and ship. One test per scenario K-S01 through K-S03.
 * These specs read the fixture workspace and reset it around every test.
 */
import type { Locator, Page } from '@playwright/test'

import { expect, gotoStudio, resetRequirementsState, test } from './helpers'

const DIRTY_SENTENCE = 'The repository has uncommitted changes.'
const DIALOG_DESCRIPTION = 'Review the working tree in the repository before starting another run.'

function repoRow(page: Page, name: string): Locator {
  return page.locator('li').filter({ has: page.getByRole('link', { name, exact: true }) })
}

function shipSections(page: Page): Locator {
  return page.getByRole('navigation', { name: 'Ship sections' })
}

test.describe('repos and ship', () => {
  test.beforeEach(() => resetRequirementsState())

  test.afterAll(() => resetRequirementsState())

  test('K-S01 the dirty repository is flagged', async ({ page }) => {
    await gotoStudio(page, '/repos')

    await expect(page.getByRole('heading', { level: 1, name: 'Repos', exact: true })).toBeVisible()
    await expect(page.locator('h1')).toHaveCount(1)

    const beta = page.getByRole('link', { name: 'beta', exact: true })
    await expect(beta).toHaveAttribute('href', '/studio/repos/beta')
    await expect(repoRow(page, 'beta')).toContainText(DIRTY_SENTENCE)
    await expect(page.getByRole('link', { name: 'alpha', exact: true })).toBeVisible()
    await expect(page.getByText(DIRTY_SENTENCE, { exact: true })).toHaveCount(1)

    const text = await page.locator('body').innerText()
    expect(text).not.toContain('WBS.md')
    expect(text).not.toContain('/home')
  })

  test('K-S02 the working-tree dialog opens', async ({ page }) => {
    await gotoStudio(page, '/repos/beta')

    await expect(page.getByRole('heading', { level: 1, name: 'beta', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Review changes', exact: true }).click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toContainText('Uncommitted changes')
    await expect(dialog).toContainText(DIALOG_DESCRIPTION)

    const text = await dialog.innerText()
    expect(text).not.toContain('WBS.md')
    expect(text).not.toContain('/home')
  })

  test('K-S03 ship panels have their own routes, and a pipeline row names its requirement', async ({ page }) => {
    await gotoStudio(page, '/ship/environments')

    await expect(page.getByRole('heading', { level: 1, name: 'Ship', exact: true })).toBeVisible()
    const sections = shipSections(page)
    await expect(sections.getByRole('link', { name: 'Environments', exact: true })).toBeVisible()
    await expect(sections.getByRole('link', { name: 'Pipeline', exact: true })).toBeVisible()
    await expect(sections.getByRole('link', { name: 'Flows', exact: true })).toBeVisible()
    await expect(sections.getByRole('link', { name: 'Environments', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )

    await gotoStudio(page, '/ship/pipeline')
    await expect(page.getByRole('link', { name: 'Retire the old importer', exact: true })).toHaveAttribute(
      'href',
      '/studio/requirements/alpha%3AM1E8',
    )
    const text = await page.locator('body').innerText()
    expect(text).not.toContain('WBS.md')
    expect(text).not.toContain('/home')

    await gotoStudio(page, '/ship/flows')
    await expect(shipSections(page).getByRole('link', { name: 'Flows', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    )
    await expect(page.getByRole('heading', { level: 1, name: 'Ship', exact: true })).toBeVisible()
  })
})
