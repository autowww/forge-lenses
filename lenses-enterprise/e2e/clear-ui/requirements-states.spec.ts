/**
 * P3 requirements data states. One test per scenario C-S40 through C-S47.
 * The flag-off scenario is its own describe so the clear UI stays off for that test only.
 */
import type { APIRequestContext, Locator, Page, Route } from '@playwright/test'

import { allowConsoleError, apiGet, expect, gotoStudio, test } from './helpers'

type NextAction = {
  id: string
  label: string
}

type RequirementItem = {
  key: string
  title: string
  next_action: NextAction
}

type RequirementsList = {
  requirements: RequirementItem[]
}

type RequirementsPayload = {
  list: RequirementsList
  raw: Record<string, unknown>
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function expectString(value: unknown, field: string): string {
  if (typeof value !== 'string') throw new Error(`${field} is not a string`)
  return value
}

function parseNextAction(value: unknown, field: string): NextAction {
  if (!isRecord(value)) throw new Error(`${field} is not an object`)
  return {
    id: expectString(value.id, `${field}.id`),
    label: expectString(value.label, `${field}.label`),
  }
}

function parseRequirement(value: unknown, index: number): RequirementItem {
  if (!isRecord(value)) throw new Error(`requirements[${index}] is not an object`)
  const field = `requirements[${index}]`
  return {
    key: expectString(value.key, `${field}.key`),
    title: expectString(value.title, `${field}.title`),
    next_action: parseNextAction(value.next_action, `${field}.next_action`),
  }
}

function parseRequirementsList(body: Record<string, unknown>): RequirementsList {
  if (!Array.isArray(body.requirements)) throw new Error('requirements is not an array')
  return { requirements: body.requirements.map((entry, index) => parseRequirement(entry, index)) }
}

async function fetchRequirements(request: APIRequestContext): Promise<RequirementsPayload> {
  const { status, body } = await apiGet(request, '/api/requirements')
  expect(status, 'GET /api/requirements').toBe(200)
  return { list: parseRequirementsList(body), raw: body }
}

/** List path only. A record request (`/api/requirements/<key>`) is not this route. */
function isRequirementsList(url: URL): boolean {
  return url.pathname === '/api/requirements'
}

async function fulfillList(route: Route, body: Record<string, unknown>): Promise<void> {
  await route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify(body),
  })
}

/** Abort list requests until `stop`. A later request then reaches the server even if unroute misses. */
function abortUntilStopped(): { handle: (route: Route) => Promise<void>; stop: () => void } {
  let aborting = true
  return {
    stop() {
      aborting = false
    },
    async handle(route: Route) {
      if (aborting) {
        await route.abort('failed')
        return
      }
      await route.continue()
    },
  }
}

async function openRequirements(page: Page, route = '/requirements'): Promise<void> {
  await gotoStudio(page, route)
  await expect(page.getByTestId('requirements-flow-page')).toBeVisible()
}

async function bodyText(page: Page): Promise<string> {
  return page.locator('body').innerText()
}

function cardByKey(page: Page, key: string): Locator {
  return page.locator(`article.lc-flow-card[data-key=${JSON.stringify(key)}]`)
}

test.describe('requirements data states', () => {
  test('C-S40 a held list request shows Loading the flow and then the cards', async ({ page, request }) => {
    const { list } = await fetchRequirements(request)
    let release = (): void => {}
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    await page.route(isRequirementsList, async (route) => {
      await gate
      await route.continue()
    })

    await openRequirements(page)
    const status = page.getByRole('status')
    await expect(status).toContainText('Loading the flow')
    await expect(page.getByRole('group', { name: 'Filter requirements' })).toHaveCount(0)
    await expect(page.getByRole('region', { name: 'Requirements flow' })).toHaveCount(0)

    release()
    await expect(page.getByRole('region', { name: 'Requirements flow' })).toBeVisible()
    await expect(page.locator('article.lc-flow-card')).toHaveCount(list.requirements.length)
  })

  test('C-S41 a failed first load can be retried', async ({ page, request }) => {
    const { list } = await fetchRequirements(request)
    allowConsoleError(page, /Failed to load resource/)
    const intercepted = abortUntilStopped()
    await page.route(isRequirementsList, intercepted.handle)
    await openRequirements(page)

    const alert = page.getByRole('alert')
    await expect(alert).toContainText('The flow could not be loaded')
    const retry = alert.getByRole('button', { name: 'Try again', exact: true })
    await expect(retry).toBeVisible()
    const text = await bodyText(page)
    expect(text).not.toContain('Traceback')
    expect(text).not.toContain('at http')

    intercepted.stop()
    await page.unroute(isRequirementsList, intercepted.handle)
    await retry.click()
    await expect(page.getByRole('region', { name: 'Requirements flow' })).toBeVisible()
    await expect(page.locator('article.lc-flow-card')).toHaveCount(list.requirements.length)
  })

  test('C-S42 an empty workspace shows Start with an outcome', async ({ page, request }) => {
    const { raw } = await fetchRequirements(request)
    await page.route(isRequirementsList, async (route) => {
      await fulfillList(route, { ...raw, requirements: [] })
    })
    await openRequirements(page)

    await expect(page.getByRole('heading', { name: 'Start with an outcome', exact: true })).toBeVisible()
    await expect(page.getByRole('group', { name: 'Filter requirements' })).toHaveCount(0)
    await expect(page.locator('.lc-req-footer')).toHaveCount(0)
  })

  test('C-S43 a failed refresh blocks actions until Refresh', async ({ page, request }) => {
    const { list } = await fetchRequirements(request)
    const actionable = list.requirements.filter((item) => item.next_action.id !== 'none')
    await openRequirements(page)
    await expect(page.locator('article.lc-flow-card')).toHaveCount(list.requirements.length)

    allowConsoleError(page, /Failed to load resource/)
    const intercepted = abortUntilStopped()
    await page.route(isRequirementsList, intercepted.handle)
    await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })

    const sentence = page.locator('.lc-notice__text', {
      hasText: 'Refresh this flow before changing or approving work.',
    })
    await expect(sentence).toBeVisible()
    const noticeId = await sentence.getAttribute('id')
    if (!noticeId) throw new Error('the stale notice sentence has no id')
    await expect(page.locator('article.lc-flow-card')).toHaveCount(list.requirements.length)

    const actions = page.locator('[data-action]')
    await expect(actions).toHaveCount(actionable.length)
    const count = await actions.count()
    for (let index = 0; index < count; index += 1) {
      const action = actions.nth(index)
      await expect(action).toBeDisabled()
      await expect(action).toHaveAttribute('aria-describedby', noticeId)
      const tag = await action.evaluate((element) => element.tagName)
      expect(tag).toBe('BUTTON')
    }
    await expect(page.locator('a[data-action]')).toHaveCount(0)

    intercepted.stop()
    await page.unroute(isRequirementsList, intercepted.handle)
    await page.getByRole('button', { name: 'Refresh', exact: true }).click()
    await expect(sentence).toHaveCount(0)
    await expect(page.locator('button[data-action]')).toHaveCount(0)
    await expect(page.locator('a[data-action]')).toHaveCount(actionable.length)
    for (const item of actionable) {
      await expect(cardByKey(page, item.key).locator('a[data-action]')).toBeVisible()
    }
  })

  test('C-S44 an unreadable repository is named and its error text is not shown', async ({ page, request }) => {
    const { raw } = await fetchRequirements(request)
    await page.route(isRequirementsList, async (route) => {
      await fulfillList(route, {
        ...raw,
        errors: [{ repo: 'gamma', error: 'Traceback (most recent call last): boom' }],
      })
    })
    await openRequirements(page)

    await expect(
      page.getByText('1 repository could not be read: gamma. Its requirements are not shown.'),
    ).toBeVisible()
    const text = await bodyText(page)
    expect(text).not.toContain('Traceback')
    expect(text).not.toContain('boom')
  })

  test('C-S45 filters that match nothing offer Clear filters', async ({ page, request }) => {
    const { list } = await fetchRequirements(request)
    await openRequirements(page, '/requirements?filter=shipped&repo=beta')
    await expect(page.getByText('No work matches these filters', { exact: true })).toBeVisible()
    await expect(page.getByRole('group', { name: 'Filter requirements' })).toBeVisible()
    await expect(page.getByRole('group', { name: 'View' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Requirements flow' })).toHaveCount(0)

    await page.getByRole('button', { name: 'Clear filters', exact: true }).click()
    await expect.poll(() => new URL(page.url()).searchParams.get('filter')).toBeNull()
    await expect.poll(() => new URL(page.url()).searchParams.get('repo')).toBeNull()
    await expect(page.locator('article.lc-flow-card')).toHaveCount(list.requirements.length)
  })

  test('C-S47 the page requests the list once, and once more when it becomes visible', async ({ page, request }) => {
    const { list } = await fetchRequirements(request)
    const item = list.requirements[0]
    if (!item) throw new Error('the API reports no requirements')
    const hits: string[] = []
    page.on('request', (req) => {
      if (new URL(req.url()).pathname === '/api/requirements') hits.push(req.url())
    })

    await openRequirements(page)
    await expect(page.getByRole('region', { name: 'Requirements flow' })).toBeVisible()
    expect(hits).toHaveLength(1)

    await cardByKey(page, item.key).getByRole('button', { name: item.title, exact: true }).click()
    await expect(page.locator('dialog[open]')).toBeVisible()
    await page.locator('dialog[open]').getByRole('button', { name: 'Close', exact: true }).click()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await page
      .getByRole('group', { name: 'Filter requirements' })
      .getByRole('button', { name: /^Shipped\b/ })
      .click()
    await expect.poll(() => new URL(page.url()).searchParams.get('filter')).toBe('shipped')
    expect(hits).toHaveLength(1)

    await page.evaluate(() => {
      document.dispatchEvent(new Event('visibilitychange'))
    })
    await expect.poll(() => hits.length).toBe(2)
    await expect(page.getByTestId('requirements-flow-page')).toBeVisible()
    expect(hits).toHaveLength(2)
  })
})

test.describe('requirements data states, clear flag off', () => {
  test.use({ clearFlag: 'off' })

  test('C-S46 the clear UI off shows the old requirements page', async ({ page }) => {
    await gotoStudio(page, '/requirements')
    await expect(page.getByTestId('requirements-flow-page')).toHaveCount(0)
    await expect(page.getByTestId('clear-shell')).toHaveCount(0)
    const chrome = page.locator('.le-studio-chrome')
    await expect(chrome).toBeVisible()
    await expect(chrome).toHaveText(/\S/)
  })
})
