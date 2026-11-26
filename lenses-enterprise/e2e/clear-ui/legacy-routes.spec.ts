/**
 * P2 legacy routes. One generated test per LEGACY_ROUTES entry (B-S20).
 * B-S21 has no test of its own: a fold that redirects early fails that entry's B-S20 test,
 * because a fold still asserts the legacy path.
 */
import type { Page } from '@playwright/test'

import { LEGACY_ROUTES } from '../../src/features/clear/shell/legacyRouteOutcomes'
import { allowConsoleError, expect, gotoStudio, test } from './helpers'

type LegacyRoute = (typeof LEGACY_ROUTES)[number]

/** Identifiers the fixture does not contain. A 404 for one of these is expected; a 5xx is not. */
const MADE_UP_SEGMENTS = new Set(['s1', 'job-1', 'run-1', 'e1', 'hello', 'flow-1', 'site', 'index.html'])

type ExpectedUrl = {
  pathname: string
  /** Null means this outcome only constrains the path, not the query. */
  search: string | null
}

function studioPath(pathname: string): string {
  const decoded = decodeURIComponent(pathname)
  if (decoded === '/' || decoded === '') return '/studio'
  return `/studio${decoded.startsWith('/') ? decoded : `/${decoded}`}`
}

/**
 * Entries whose API answers 404 by design in the fixture:
 * project-autonomy asks for a server feature (autonomy maturity) that is off there.
 */
const FEATURE_OFF_IDS = new Set(['project-autonomy'])

/**
 * The server answers a full page load of /studio/wizards itself, before the application starts
 * (accepted deviation F-B-003). The in-app redirect to /settings/setup is covered by B-S14.
 */
const SERVER_PAGE_ID = 'wizards'

/**
 * Text an entry must show once settled. The made-up session of docs-health-session once
 * unmounted the whole application (F-B-007); it has to end on its own error panel.
 */
const REQUIRED_TEXT: Readonly<Record<string, string>> = {
  'docs-health-session': 'Session not available',
}

function expectedUrl(entry: LegacyRoute): ExpectedUrl {
  if (entry.outcome.kind === 'redirect') {
    const target = new URL(entry.outcome.to, 'http://127.0.0.1')
    const pathname = studioPath(target.pathname)
    // Until P3 replaces it, the old requirements page adds its own scope query after landing.
    const search = pathname === '/studio/requirements' && target.search === '' ? null : target.search
    return { pathname, search }
  }
  const sample = new URL(entry.sample, 'http://127.0.0.1')
  return { pathname: studioPath(sample.pathname), search: null }
}

function sampleMay404(entry: LegacyRoute): boolean {
  if (FEATURE_OFF_IDS.has(entry.id)) return true
  const { pathname } = new URL(entry.sample, 'http://127.0.0.1')
  const segments = pathname.split('/').filter((segment) => segment.length > 0)
  if (segments[0] === 'board' && segments[1] === '1') return true
  return segments.some((segment) => MADE_UP_SEGMENTS.has(segment))
}

async function settledShell(page: Page): Promise<{
  pathname: string
  search: string
  shellVisible: boolean
  hasText: boolean
}> {
  const url = new URL(page.url())
  let shellVisible = false
  let hasText = false
  try {
    shellVisible = await page.getByTestId('clear-shell').isVisible()
    const main = page.locator('main#lc-main')
    if ((await main.count()) > 0) hasText = (await main.innerText()).trim().length > 0
  } catch {
    shellVisible = false
    hasText = false
  }
  return {
    pathname: decodeURIComponent(url.pathname),
    search: url.search,
    shellVisible,
    hasText,
  }
}

for (const [index, entry] of LEGACY_ROUTES.entries()) {
  const batch = Math.floor(index / 16) + 1
  test(`B-S20 [batch${batch}] ${entry.id} -> ${entry.outcome.kind}`, async ({ page }) => {
    expect(LEGACY_ROUTES).toHaveLength(64)
    if (sampleMay404(entry)) {
      allowConsoleError(page, /Failed to load resource.*\b404\b/)
    }
    if (entry.id === SERVER_PAGE_ID) {
      await page.goto(`/studio${entry.sample}`, { waitUntil: 'domcontentloaded' })
      await expect(page.getByRole('heading', { level: 1, name: 'Setup wizards' })).toBeVisible()
      await expect(page.getByTestId('clear-shell')).toHaveCount(0)
      expect(new URL(page.url()).pathname).toBe('/studio/wizards')
      return
    }
    const expected = expectedUrl(entry)
    await gotoStudio(page, entry.sample)
    await expect.poll(async () => {
      const state = await settledShell(page)
      return {
        pathname: state.pathname,
        search: expected.search === null ? null : state.search,
        shellVisible: state.shellVisible,
        hasText: state.hasText,
      }
    }).toEqual({
      pathname: expected.pathname,
      search: expected.search,
      shellVisible: true,
      hasText: true,
    })
    const requiredText = REQUIRED_TEXT[entry.id]
    if (requiredText !== undefined) {
      await expect(page.locator('main#lc-main').getByText(requiredText, { exact: true })).toBeVisible()
    }
  })
}
