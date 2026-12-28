import { test, expect } from '@playwright/test'

const SCOPE_REPO = 'alpha'
const SCOPE_WBS = 'docs/requirements/WBS.md'

function scopeQuery(): string {
  return `repo=${encodeURIComponent(SCOPE_REPO)}&wbs_p=${encodeURIComponent(SCOPE_WBS)}`
}

function expectScopeParams(url: URL) {
  expect(url.searchParams.get('repo')).toBe(SCOPE_REPO)
  expect(url.searchParams.get('wbs_p')).toBe(SCOPE_WBS)
}

test.describe('Deep UX Work ribbon scope', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.localStorage.setItem('lenses_ribbon_nav', '1')
    })
  })

  test('Work ribbon links preserve repo and wbs_p across plan → board → timeline', async ({ page }) => {
    await page.goto(`/studio/plan?${scopeQuery()}`, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () => {
        const t = document.body?.innerText ?? ''
        return !t.includes('Receiving workspace') && !t.includes('Scanning workspace')
      },
      { timeout: 120_000 },
    )

    const ribbon = page.getByTestId('studio-ribbon')
    await expect(ribbon).toBeVisible({ timeout: 30_000 })

    expectScopeParams(new URL(page.url()))

    await page.getByTestId('ribbon-cmd-work.openBoards').click()
    await page.waitForURL(/\/studio\/board/)
    expectScopeParams(new URL(page.url()))

    await page.getByTestId('ribbon-cmd-work.openTimeline').click()
    await page.waitForURL(/\/studio\/timeline/)
    expectScopeParams(new URL(page.url()))

    await page.getByTestId('ribbon-cmd-work.openPlan').click()
    await page.waitForURL(/\/studio\/plan/)
    expectScopeParams(new URL(page.url()))
  })
})
