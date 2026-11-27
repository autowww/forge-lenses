/**
 * P11 hardening. One test each for scenarios M-S02, M-S03 and M-S04.
 * These specs read the fixture workspace and reset it around every test.
 */
import { expect, gotoStudio, resetRequirementsState, test } from './helpers'

const SWIPE_HINT = 'Swipe sideways to see the later phases.'

test.describe('hardening', () => {
  test.beforeEach(() => resetRequirementsState())

  test.afterAll(() => resetRequirementsState())

  test('M-S02 the shell theme follows the project', async ({ page }) => {
    await gotoStudio(page, '/requirements')
    const theme = test.info().project.name.endsWith('dark') ? 'dark' : 'light'
    await expect(page.locator('[data-testid="clear-shell"]')).toHaveAttribute('data-lc-theme', theme)
  })

  test('M-S03 the swipe hint follows the width', async ({ page }) => {
    await gotoStudio(page, '/requirements')
    const name = test.info().project.name
    const hint = page.locator('p', { hasText: SWIPE_HINT })
    if (name.startsWith('desktop')) {
      await expect(hint).toBeHidden()
      return
    }
    expect(name.startsWith('tablet') || name.startsWith('mobile'), `project ${name}`).toBe(true)
    await expect(hint).toBeVisible()
  })

  test('M-S04 filter labels stay on one line on a phone', async ({ page }) => {
    await gotoStudio(page, '/requirements')
    const needsYou = page
      .getByRole('group', { name: 'Filter requirements' })
      .getByRole('button', { name: /^Needs you/ })
    await expect(needsYou).toBeVisible()
    if (test.info().project.name.startsWith('mobile')) {
      await expect(needsYou).toHaveCSS('white-space', 'nowrap')
    }
  })
})
