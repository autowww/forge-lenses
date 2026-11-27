/**
 * P11 keyboard-only requirements journey. One test for scenario M-S01.
 * This spec reads the fixture workspace and resets it around the test.
 */
import type { Page } from '@playwright/test'

import { expect, gotoStudio, resetRequirementsState, test } from './helpers'

const ONBOARDING_TITLE = 'Capture the onboarding outcome'
const TAB_LIMIT = 40

type FocusedControl = {
  name: string
  tag: string
}

function focusedControl(page: Page): Promise<FocusedControl> {
  return page.locator(':focus').evaluate((el) => {
    const label = el.getAttribute('aria-label')
    const text = el instanceof HTMLElement ? el.innerText : (el.textContent ?? '')
    const name = (label !== null && label.trim() !== '' ? label : text).replace(/\s+/g, ' ').trim()
    return { name, tag: el.tagName.toLowerCase() }
  })
}

async function tabUntil(
  page: Page,
  matches: (focused: FocusedControl) => boolean,
  why: string,
): Promise<void> {
  for (let step = 0; step < TAB_LIMIT; step += 1) {
    await page.keyboard.press('Tab')
    if (matches(await focusedControl(page))) return
  }
  throw new Error(`${why} after ${TAB_LIMIT} tabs`)
}

test.describe('keyboard-only requirements journey', () => {
  test.beforeEach(() => resetRequirementsState())

  test.afterAll(() => resetRequirementsState())

  test('M-S01 a keyboard user opens the list and a requirement', async ({ page }) => {
    await gotoStudio(page, '/requirements')

    await tabUntil(page, (focused) => focused.name.startsWith('List'), 'the List control was not focused')
    await page.keyboard.press('Enter')
    await expect(page.getByRole('button', { name: 'List', exact: true })).toHaveAttribute('aria-pressed', 'true')

    await tabUntil(
      page,
      (focused) => focused.tag === 'button' && focused.name === ONBOARDING_TITLE,
      'the onboarding requirement was not focused',
    )
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()
  })
})
