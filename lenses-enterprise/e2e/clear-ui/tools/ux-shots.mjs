// Review aid, not a test. Takes screenshots of clear-UI pages on the fixture Studio so a
// UX review at a gate looks at the real rendering instead of reading stylesheets.
//
//   node e2e/clear-ui/tools/ux-shots.mjs <outDir> <name>=<route> [<name>=<route> ...]
//
// Example:
//   node e2e/clear-ui/tools/ux-shots.mjs test-results/ux-g3 flow=/requirements list=/requirements?view=list
//
// Each route is captured at desktop light, desktop dark, tablet light and mobile light.
// Bundled Chromium with a throwaway profile, headless; never the operator's browser.
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const ORIGIN = `http://127.0.0.1:${process.env.E2E_CLEAR_UI_PORT ?? '17561'}`

const VARIANTS = [
  { id: 'desktop-light', width: 1440, height: 900, theme: 'light' },
  { id: 'desktop-dark', width: 1440, height: 900, theme: 'dark' },
  { id: 'tablet-light', width: 768, height: 1024, theme: 'light' },
  { id: 'mobile-light', width: 390, height: 844, theme: 'light' },
]

const [outDir, ...pairs] = process.argv.slice(2)
if (!outDir || pairs.length === 0) {
  console.error('usage: node e2e/clear-ui/tools/ux-shots.mjs <outDir> <name>=<route> [...]')
  process.exit(2)
}
mkdirSync(outDir, { recursive: true })

const browser = await chromium.launch({ headless: true })
try {
  for (const variant of VARIANTS) {
    const context = await browser.newContext({
      viewport: { width: variant.width, height: variant.height },
    })
    await context.addInitScript((theme) => {
      window.localStorage.setItem('lenses_clear_ui', '1')
      window.localStorage.setItem('lenses_clear_theme', theme)
    }, variant.theme)
    const page = await context.newPage()
    for (const pair of pairs) {
      const split = pair.indexOf('=')
      const name = pair.slice(0, split)
      const route = pair.slice(split + 1)
      await page.goto(`${ORIGIN}/studio${route}`, { waitUntil: 'domcontentloaded' })
      await page.locator('[data-testid="clear-shell"]').waitFor({ timeout: 20_000 })
      await page.locator('main#lc-main :is(h1, [role="status"], [role="alert"])').first().waitFor()
      // Let the page's own content replace its loading state.
      await page
        .waitForFunction(() => !document.body.innerText.includes('Loading the flow'), undefined, {
          timeout: 10_000,
        })
        .catch(() => {})
      const file = join(outDir, `${name}-${variant.id}.png`)
      await page.screenshot({ path: file, fullPage: variant.width < 1000 })
      console.log(file)
    }
    await context.close()
  }
} finally {
  await browser.close()
}
