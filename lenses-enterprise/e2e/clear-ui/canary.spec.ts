import { apiGet, expect, gotoStudio, test } from './helpers'

/**
 * S05 canary. It proves the test rig, not the product: the fixture Studio answers, the fixture
 * workspace is the one being served, and a headless bundled Chromium can open the current Studio on
 * this workstation without a session stop signal. It stays as the first spec of every later stage.
 */
test.describe('canary', () => {
  test('S05-S01 fixture Studio serves the fixture workspace', async ({ request }) => {
    const { status, body } = await apiGet(request, '/api/workspace-state')
    expect(status).toBe(200)
    const children = (body.children as Array<{ name: string }>).map((c) => c.name)
    expect(children).toEqual(expect.arrayContaining(['alpha', 'beta']))
    const wbs = (body.wbs as Array<{ rel_path: string }>).map((w) => w.rel_path)
    expect(wbs).toEqual(['alpha/docs/requirements/WBS.md', 'beta/docs/requirements/WBS.md'])
  })

  test('S05-S02 Studio opens in a headless browser', async ({ page }) => {
    await gotoStudio(page, '/requirements')
    await expect(page).toHaveURL(/\/studio\/requirements/)
    await expect(page.locator('#root')).not.toBeEmpty()
  })
})
