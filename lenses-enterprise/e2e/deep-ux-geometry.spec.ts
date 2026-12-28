import { test, expect, type APIRequestContext } from '@playwright/test'

/** Pack routes — geometry smoke (single H1, main column width). */
const PACK_ROUTES = [
  '/studio/',
  '/studio/plan',
  '/studio/plan?tab=spec-board',
  '/studio/board',
  '/studio/timeline',
  '/studio/wbs',
  '/studio/roadmap-section',
  '/studio/projects',
  '/studio/websites',
  '/studio/environments',
] as const

async function studioServerUp(request: APIRequestContext): Promise<boolean> {
  try {
    const res = await request.get('/', { timeout: 3000 })
    return res.ok()
  } catch {
    return false
  }
}

test.describe('deep UX geometry', () => {
  test.beforeEach(async ({ request }, testInfo) => {
    const up = await studioServerUp(request)
    if (!up) {
      testInfo.skip(true, 'Studio server not listening — geometry checks skipped')
    }
  })

  for (const route of PACK_ROUTES) {
    test(`at most one H1 on ${route}`, async ({ page }) => {
      await page.goto(route, { waitUntil: 'domcontentloaded' })
      await page.waitForFunction(
        () => {
          const t = document.body?.innerText ?? ''
          return !t.includes('Receiving workspace') && !t.includes('Scanning workspace')
        },
        { timeout: 120_000 },
      )
      const h1Count = await page.locator('h1').count()
      expect(h1Count).toBeLessThanOrEqual(1)
    })

    test(`main column has usable width on ${route}`, async ({ page }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto(route, { waitUntil: 'domcontentloaded' })
      await page.waitForFunction(
        () => {
          const t = document.body?.innerText ?? ''
          return !t.includes('Receiving workspace') && !t.includes('Scanning workspace')
        },
        { timeout: 120_000 },
      )
      const main = page.locator('.le-shell__main-column, .le-main-column').first()
      await expect(main).toBeVisible()
      const box = await main.boundingBox()
      expect(box).not.toBeNull()
      if (box) {
        expect(box.width).toBeGreaterThan(400)
      }
    })
  }
})
