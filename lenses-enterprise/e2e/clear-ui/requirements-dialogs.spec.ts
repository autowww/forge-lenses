/**
 * P3 requirements dialogs and navigation. One test per scenario C-S20 through C-S29.
 * Focus mode's width check reads the project width and asserts that width; it does not skip.
 */
import type { APIRequestContext, Locator, Page } from '@playwright/test'

import { apiGet, expect, expectFocusReturns, gotoStudio, keySegment, test } from './helpers'

/** Above this width, focus mode widens the flow region. */
const NARROW_MAX_PX = 700

type NextAction = {
  id: string
  label: string
  enabled: boolean
  blocked_reason: string
  section: string
}

type RequirementItem = {
  key: string
  epic_id: string
  repo: string
  title: string
  phase: string
  state: string
  state_label: string
  agent: string
  needs_you: boolean
  next_action: NextAction
}

type RequirementsList = {
  requirements: RequirementItem[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function expectString(value: unknown, field: string): string {
  if (typeof value !== 'string') throw new Error(`${field} is not a string`)
  return value
}

function expectBoolean(value: unknown, field: string): boolean {
  if (typeof value !== 'boolean') throw new Error(`${field} is not a boolean`)
  return value
}

function parseNextAction(value: unknown, field: string): NextAction {
  if (!isRecord(value)) throw new Error(`${field} is not an object`)
  return {
    id: expectString(value.id, `${field}.id`),
    label: expectString(value.label, `${field}.label`),
    enabled: expectBoolean(value.enabled, `${field}.enabled`),
    blocked_reason: expectString(value.blocked_reason, `${field}.blocked_reason`),
    section: expectString(value.section, `${field}.section`),
  }
}

function parseRequirement(value: unknown, index: number): RequirementItem {
  if (!isRecord(value)) throw new Error(`requirements[${index}] is not an object`)
  const field = `requirements[${index}]`
  return {
    key: expectString(value.key, `${field}.key`),
    epic_id: expectString(value.epic_id, `${field}.epic_id`),
    repo: expectString(value.repo, `${field}.repo`),
    title: expectString(value.title, `${field}.title`),
    phase: expectString(value.phase, `${field}.phase`),
    state: expectString(value.state, `${field}.state`),
    state_label: expectString(value.state_label, `${field}.state_label`),
    agent: expectString(value.agent, `${field}.agent`),
    needs_you: expectBoolean(value.needs_you, `${field}.needs_you`),
    next_action: parseNextAction(value.next_action, `${field}.next_action`),
  }
}

function parseRequirementsList(body: Record<string, unknown>): RequirementsList {
  if (!Array.isArray(body.requirements)) throw new Error('requirements is not an array')
  return { requirements: body.requirements.map((entry, index) => parseRequirement(entry, index)) }
}

async function fetchRequirements(request: APIRequestContext): Promise<RequirementsList> {
  const { status, body } = await apiGet(request, '/api/requirements')
  expect(status, 'GET /api/requirements').toBe(200)
  return parseRequirementsList(body)
}

function viewportWidth(page: Page): number {
  const width = page.viewportSize()?.width
  if (width === undefined) throw new Error('Playwright viewport is not set')
  return width
}

function primaryNav(page: Page): Locator {
  return viewportWidth(page) <= NARROW_MAX_PX
    ? page.getByTestId('clear-mobile-nav')
    : page.locator('nav.lc-sidebar')
}

function cardByKey(page: Page, key: string): Locator {
  return page.locator(`article.lc-flow-card[data-key=${JSON.stringify(key)}]`)
}

function requirementHref(key: string, section?: string): string {
  const path = `/studio/requirements/${keySegment(key)}`
  if (section === undefined) return path
  return `${path}/${section}`
}

function queueHeading(count: number): string {
  const noun = count === 1 ? 'requirement' : 'requirements'
  return `Build · ${count} ${noun}`
}

async function expectQueueKeys(rows: Locator, keys: string[]): Promise<void> {
  await expect(rows).toHaveCount(keys.length)
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index]
    if (key === undefined) throw new Error(`missing expected queue key ${index}`)
    await expect(rows.nth(index)).toHaveAttribute('data-key', key)
  }
}

async function openRequirements(page: Page): Promise<void> {
  await gotoStudio(page, '/requirements')
  await expect(page.getByTestId('requirements-flow-page')).toBeVisible()
}

async function waitForRequirements(page: Page): Promise<void> {
  await expect(page.getByTestId('requirements-flow-page')).toBeVisible({ timeout: 20_000 })
}

/** The address contains the key encoded once, and the decoded path is exactly `pathname`. */
async function expectEncodedLanding(page: Page, key: string, pathname: string): Promise<void> {
  const encoded = `/studio/requirements/${keySegment(key)}`
  await expect.poll(() => page.url().includes(encoded)).toBe(true)
  await expect.poll(() => decodeURIComponent(new URL(page.url()).pathname)).toBe(pathname)
  expect(page.url().includes('%253A')).toBe(false)
}

test.describe('requirements dialogs', () => {
  test('C-S20 a card title opens quick inspect and Close returns focus', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    const item = list.requirements[0]
    if (!item) throw new Error('the API reports no requirements')
    await openRequirements(page)
    const card = cardByKey(page, item.key)
    const title = card.getByRole('button', { name: item.title, exact: true })
    await title.click()

    const dialog = page.locator('dialog[open]')
    await expect(dialog).toHaveCount(1)
    await expect(dialog.locator('h2')).toHaveText(item.title)
    const lifecycle = dialog.getByRole('list', { name: 'Lifecycle' })
    await expect(lifecycle.getByRole('listitem')).toHaveCount(5)
    const current = lifecycle.locator('[aria-current="step"]')
    await expect(current).toHaveCount(1)
    await expect(current).toHaveAttribute('data-phase', item.phase)

    const next = dialog.locator('.lc-inspect-next')
    await expect(next.getByRole('heading', { name: 'Next step', exact: true })).toBeVisible()
    if (item.next_action.id === 'none') {
      await expect(card.locator('[data-action]')).toHaveCount(0)
      await expect(next.locator('[data-action]')).toHaveCount(0)
      await expect(next).toContainText(item.next_action.label)
    } else {
      const href = requirementHref(item.key, item.next_action.section)
      const cardLink = card.locator('a[data-action]')
      const dialogLink = next.locator('a[data-action]')
      await expect(cardLink).toHaveText(item.next_action.label)
      await expect(dialogLink).toHaveText(item.next_action.label)
      await expect(cardLink).toHaveAttribute('href', href)
      await expect(dialogLink).toHaveAttribute('href', href)
    }
    await expect(dialog.getByRole('link', { name: 'Open requirement', exact: true })).toBeVisible()

    await dialog.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await expect(title).toBeFocused()
  })

  test('C-S21 Escape closes quick inspect and focus returns to the title', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    const item = list.requirements[0]
    if (!item) throw new Error('the API reports no requirements')
    await openRequirements(page)
    const title = cardByKey(page, item.key).getByRole('button', { name: item.title, exact: true })
    await expectFocusReturns(page, title, () => page.keyboard.press('Escape'))
  })

  test("C-S22 the Build header opens that phase's queue", async ({ page, request }) => {
    const list = await fetchRequirements(request)
    const build = list.requirements.filter((item) => item.phase === 'build')
    await openRequirements(page)
    const header = page.locator('button.lc-phase-head[data-phase="build"]')
    await header.click()

    const dialog = page.locator('dialog[open]')
    await expect(dialog).toHaveCount(1)
    await expect(dialog.locator('h2')).toHaveText(queueHeading(build.length))
    await expect(dialog).toContainText('Assign and implement')
    await expectQueueKeys(dialog.locator('.lc-queue__row'), build.map((item) => item.key))

    await dialog.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await page
      .getByRole('group', { name: 'Filter requirements' })
      .getByRole('button', { name: /^Needs you\b/ })
      .click()
    await header.click()
    const needed = build.filter((item) => item.needs_you)
    const filtered = page.locator('dialog[open]')
    await expect(filtered.locator('h2')).toHaveText(queueHeading(needed.length))
    await expectQueueKeys(filtered.locator('.lc-queue__row'), needed.map((item) => item.key))
  })

  test('C-S23 a queue title hands over to quick inspect and Close returns to Build', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    const item = list.requirements.find((entry) => entry.phase === 'build')
    if (!item) throw new Error('the API reports no build-phase requirement')
    await openRequirements(page)
    const buildHeader = page.locator('button.lc-phase-head[data-phase="build"]')
    await buildHeader.click()
    await page.locator('dialog[open]').locator(`.lc-queue__row[data-key=${JSON.stringify(item.key)}] button`).click()

    await page.waitForFunction((title) => {
      const open = Array.from(document.querySelectorAll('dialog[open]'))
      if (open.length !== 1) return false
      return (open[0]?.querySelector('h2')?.textContent ?? '').trim() === title
    }, item.title)
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toBeVisible()
    await expect(dialog).toHaveCount(1)
    await expect(dialog.locator('h2')).toHaveText(item.title)
    await expect(page.getByRole('heading', { level: 2, name: /^Build ·/ })).toHaveCount(0)

    await dialog.getByRole('button', { name: 'Close', exact: true }).click()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await expect(buildHeader).toBeFocused()
  })

  test('C-S24 Open requirement opens the record and back returns to the flow', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    const item = list.requirements.find((entry) => entry.phase === 'plan')
    if (!item) throw new Error('the API reports no plan-phase requirement')
    await openRequirements(page)
    await cardByKey(page, item.key).getByRole('button', { name: item.title, exact: true }).click()
    const opener = page.locator('dialog[open]').getByRole('link', { name: 'Open requirement', exact: true })
    await expect(opener).toHaveAttribute('href', requirementHref(item.key))
    await opener.click()

    await expectEncodedLanding(page, item.key, `/studio/requirements/${item.key}`)
    await expect(page.getByRole('heading', { level: 1, name: item.epic_id, exact: true })).toBeVisible()
    await expect(page.getByText('Missing WBS scope')).toHaveCount(0)

    await page.goBack({ waitUntil: 'domcontentloaded' })
    await waitForRequirements(page)
    await expect(page.getByRole('region', { name: 'Requirements flow' })).toBeVisible()
  })

  test('C-S25 a card action opens its plan section', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    const item = list.requirements.find(
      (entry) => entry.next_action.section === 'plan' && entry.next_action.id !== 'none',
    )
    if (!item) throw new Error('the API reports no requirement whose action section is plan')
    await openRequirements(page)
    const action = cardByKey(page, item.key).locator('a[data-action]')
    await expect(action).toHaveAttribute('href', requirementHref(item.key, item.next_action.section))
    await action.click()

    const pathname = `/studio/requirements/${item.key}/plan`
    await expectEncodedLanding(page, item.key, pathname)
    await expect.poll(() => new URL(page.url()).pathname.endsWith('/plan')).toBe(true)
    const panels = page.getByRole('navigation', { name: 'Requirement panels' })
    await expect(panels).toBeVisible()
    await expect(panels.getByRole('button', { name: 'Breakdown', exact: true })).toHaveClass(/le-btn--primary/)
    for (const label of ['Spec', 'Agent', 'Evidence', 'Ship']) {
      await expect(panels.getByRole('button', { name: label, exact: true })).not.toHaveClass(/le-btn--primary/)
    }

    await page.getByRole('link', { name: '← Requirements', exact: true }).click()
    await expect.poll(() => decodeURIComponent(new URL(page.url()).pathname)).toBe('/studio/requirements')
    await waitForRequirements(page)
  })

  test("C-S26 a blocked action shows the server's reason", async ({ page, request }) => {
    const list = await fetchRequirements(request)
    const blocked = list.requirements.filter((item) => item.next_action.blocked_reason !== '')
    expect(blocked.length, 'the API reports a requirement with a blocked reason').toBeGreaterThan(0)
    await openRequirements(page)
    for (const item of blocked) {
      const card = cardByKey(page, item.key)
      const link = card.locator('a[data-action]')
      await expect(link).toBeVisible()
      await expect(link).toHaveAccessibleDescription(item.next_action.blocked_reason)
      await expect(card.getByText(item.next_action.blocked_reason, { exact: true })).toBeVisible()
    }
  })

  test('C-S27 focus mode gives the flow the window and Escape or Exit focus ends it', async ({ page }) => {
    await openRequirements(page)
    const region = page.getByRole('region', { name: 'Requirements flow' })
    const root = page.locator('.lc-root')
    await expect(primaryNav(page)).toBeVisible()
    await expect(page.locator('header.lc-topbar')).toBeVisible()
    const before = await region.evaluate((element) => element.getBoundingClientRect().width)

    await page.getByRole('button', { name: 'Focus', exact: true }).click()
    await expect(root).toHaveAttribute('data-lc-focus', 'true')
    await expect(page.locator('nav.lc-sidebar')).toBeHidden()
    await expect(page.getByTestId('clear-mobile-nav')).toBeHidden()
    await expect(page.locator('header.lc-topbar')).toBeHidden()
    await expect(page.getByRole('button', { name: 'Exit focus', exact: true })).toBeVisible()
    if (viewportWidth(page) > NARROW_MAX_PX) {
      await expect.poll(() => region.evaluate((element) => element.getBoundingClientRect().width)).toBeGreaterThan(before)
    }

    await page.keyboard.press('Escape')
    await expect(root).not.toHaveAttribute('data-lc-focus')
    await expect(primaryNav(page)).toBeVisible()
    await expect(page.locator('header.lc-topbar')).toBeVisible()

    await page.getByRole('button', { name: 'Focus', exact: true }).click()
    await expect(root).toHaveAttribute('data-lc-focus', 'true')
    await page.getByRole('button', { name: 'Exit focus', exact: true }).click()
    await expect(root).not.toHaveAttribute('data-lc-focus')
    await expect(primaryNav(page)).toBeVisible()
    await expect(page.locator('header.lc-topbar')).toBeVisible()
  })

  test('C-S28 in focus mode Escape closes an open dialog first', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    const item = list.requirements[0]
    if (!item) throw new Error('the API reports no requirements')
    await openRequirements(page)
    await page.getByRole('button', { name: 'Focus', exact: true }).click()
    await expect(page.locator('.lc-root')).toHaveAttribute('data-lc-focus', 'true')
    await cardByKey(page, item.key).getByRole('button', { name: item.title, exact: true }).click()
    await expect(page.locator('dialog[open]')).toBeVisible()

    await page.keyboard.press('Escape')
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    await expect(page.locator('.lc-root')).toHaveAttribute('data-lc-focus', 'true')
    await page.keyboard.press('Escape')
    await expect(page.locator('.lc-root')).not.toHaveAttribute('data-lc-focus')
  })

  test('C-S29 focus mode does not follow the person to the record page', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    const item = list.requirements[0]
    if (!item) throw new Error('the API reports no requirements')
    await openRequirements(page)
    await page.getByRole('button', { name: 'Focus', exact: true }).click()
    await expect(page.locator('.lc-root')).toHaveAttribute('data-lc-focus', 'true')
    await cardByKey(page, item.key).getByRole('button', { name: item.title, exact: true }).click()
    const opener = page.locator('dialog[open]').getByRole('link', { name: 'Open requirement', exact: true })
    await expect(opener).toHaveAttribute('href', requirementHref(item.key))
    await opener.click()

    await expectEncodedLanding(page, item.key, `/studio/requirements/${item.key}`)
    await expect(primaryNav(page)).toBeVisible()
    await expect(page.locator('.lc-root')).not.toHaveAttribute('data-lc-focus')
  })
})
