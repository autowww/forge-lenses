/**
 * P3 requirements flow. One test per scenario C-S01 through C-S11.
 * A viewport-dependent scenario reads the project width and asserts that width; it does not skip.
 */
import type { APIRequestContext, Locator, Page } from '@playwright/test'

import { apiGet, expect, expectNoHorizontalOverflow, gotoStudio, test } from './helpers'

/** At this width and below, the list collapses to labelled rows. */
const NARROW_MAX_PX = 700

/** Below this width the flow grid is wider than its region and pans inside it. */
const PAN_BELOW_PX = 1050

const PHASES = ['define', 'plan', 'build', 'review', 'release'] as const

const DARK_SURFACE = 'rgb(17, 24, 39)'
const DARK_TEXT = 'rgb(248, 250, 252)'
const LIGHT_CARD = 'rgb(255, 255, 255)'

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

type PhaseSummary = {
  id: string
  label: string
}

type RequirementsList = {
  phases: PhaseSummary[]
  requirements: RequirementItem[]
}

const FILTERS = [
  { label: 'All', query: '' },
  { label: 'Needs you', query: '?filter=needs_you' },
  { label: 'In progress', query: '?filter=in_progress' },
  { label: 'Shipped', query: '?filter=shipped' },
] as const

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
  if (!Array.isArray(body.phases)) throw new Error('phases is not an array')
  if (!Array.isArray(body.requirements)) throw new Error('requirements is not an array')
  const phases = body.phases.map((entry, index) => {
    if (!isRecord(entry)) throw new Error(`phases[${index}] is not an object`)
    return {
      id: expectString(entry.id, `phases[${index}].id`),
      label: expectString(entry.label, `phases[${index}].label`),
    }
  })
  return {
    phases,
    requirements: body.requirements.map((entry, index) => parseRequirement(entry, index)),
  }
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

function decodedLocation(page: Page): { pathname: string; search: string } {
  const url = new URL(page.url())
  return { pathname: decodeURIComponent(url.pathname), search: url.search }
}

async function expectStudioLocation(page: Page, pathname: string, search = ''): Promise<void> {
  await expect.poll(() => decodedLocation(page)).toEqual({ pathname, search })
}

async function openRequirements(page: Page, route = '/requirements'): Promise<void> {
  await gotoStudio(page, route)
  await expect(page.getByTestId('requirements-flow-page')).toBeVisible()
}

async function waitForRequirements(page: Page): Promise<void> {
  await expect(page.getByTestId('requirements-flow-page')).toBeVisible({ timeout: 20_000 })
}

function filterButton(page: Page, label: string): Locator {
  return page
    .getByRole('group', { name: 'Filter requirements' })
    .getByRole('button', { name: new RegExp(`^${label}\\b`) })
}

function viewButton(page: Page, name: 'Flow' | 'List'): Locator {
  return page.getByRole('group', { name: 'View' }).getByRole('button', { name, exact: true })
}

function cardByKey(page: Page, key: string): Locator {
  return page.locator(`article.lc-flow-card[data-key=${JSON.stringify(key)}]`)
}

function requirementHref(key: string, section: string): string {
  return `/studio/requirements/${encodeURIComponent(key)}/${section}`
}

function phaseLabel(list: RequirementsList, item: RequirementItem): string {
  const match = list.phases.find((phase) => phase.id === item.phase)
  return match ? match.label : item.phase
}

function leadingInteger(text: string, label: string): number {
  const match = text.trim().match(/^(\d+)\b/)
  if (!match) throw new Error(`${label} does not start with a count: ${JSON.stringify(text)}`)
  return Number(match[1])
}

async function shownCount(locator: Locator, label: string): Promise<number> {
  return leadingInteger(await locator.innerText(), label)
}

async function filterCount(page: Page, label: string): Promise<number> {
  const text = await filterButton(page, label).locator('.lc-filter-tab__count').innerText()
  if (!/^\d+$/.test(text.trim())) throw new Error(`${label} count is not a whole number: ${JSON.stringify(text)}`)
  return Number(text.trim())
}

async function expectRowsInOrder(rows: Locator, keys: string[]): Promise<void> {
  await expect(rows).toHaveCount(keys.length)
  for (let index = 0; index < keys.length; index += 1) {
    const key = keys[index]
    if (key === undefined) throw new Error(`missing expected key ${index}`)
    await expect(rows.nth(index)).toHaveAttribute('data-key', key)
  }
}

async function cardKeys(scope: Page | Locator): Promise<string[]> {
  const values = await scope.locator('article.lc-flow-card').evaluateAll((elements) =>
    elements.map((element) => element.getAttribute('data-key')),
  )
  if (values.some((value) => value === null)) throw new Error('a card has no data-key')
  return values.filter((value): value is string => value !== null)
}

/** The header row is out of view when it is not displayed or clipped to a 1px box. */
async function expectHeaderNotShown(row: Locator): Promise<void> {
  const shown = await row.evaluate((element) => {
    const style = getComputedStyle(element)
    if (style.display === 'none' || style.visibility === 'hidden') return false
    const rect = element.getBoundingClientRect()
    return rect.width > 1 && rect.height > 1
  })
  expect(shown, 'column header row is shown').toBe(false)
}

async function expectFlowPans(region: Locator): Promise<void> {
  const metrics = await region.evaluate((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }))
  expect(metrics.scrollWidth).toBeGreaterThan(metrics.clientWidth)
  const scrollLeft = await region.evaluate((element) => {
    element.scrollLeft = 80
    return element.scrollLeft
  })
  expect(scrollLeft).toBeGreaterThan(0)
  const releaseInside = await region.evaluate((element) => {
    element.scrollLeft = element.scrollWidth
    const header = element.querySelector('.lc-phase-head[data-phase="release"]')
    if (!(header instanceof HTMLElement)) return false
    const view = element.getBoundingClientRect()
    const box = header.getBoundingClientRect()
    return box.width > 0 && box.left >= view.left - 1 && box.right <= view.right + 1
  })
  expect(releaseInside, 'Release header scrolled into the flow region').toBe(true)
}

test.describe('requirements flow', () => {
  test('C-S01 opening requirements shows the flow, one heading and a clean address', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    await openRequirements(page)
    const total = list.requirements.length

    await expect(page.locator('main#lc-main').getByTestId('requirements-flow-page')).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1)
    await expect(page.getByRole('heading', { level: 1, name: 'Requirements', exact: true })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Requirements flow' })).toBeVisible()

    const phases = await page.locator('button.lc-phase-head').evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-phase')),
    )
    expect(phases).toEqual([...PHASES])
    await expect(page.locator('article.lc-flow-card')).toHaveCount(total)
    await expect(page.locator('.lc-req-footer')).toContainText(`${total} of ${total} requirements`)
    await expectStudioLocation(page, '/studio/requirements')
  })

  test('C-S02 every card sits in the phase the server reports', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    await openRequirements(page)
    await expect(page.locator('article.lc-flow-card')).toHaveCount(list.requirements.length)

    for (const item of list.requirements) {
      const card = cardByKey(page, item.key)
      await expect(card).toHaveCount(1)
      const phase = await card.evaluate((element) => element.closest('.lc-flow-cell')?.getAttribute('data-phase'))
      expect(phase, item.key).toBe(item.phase)
      await expect(card).toHaveAttribute('data-state', item.state)
      await expect(card.getByRole('button', { name: item.title, exact: true })).toBeVisible()
      await expect(card.locator('.lc-badge')).toHaveText(item.state_label)
      if (item.next_action.id === 'none') {
        await expect(card.locator('[data-action]')).toHaveCount(0)
      } else {
        const link = card.locator('a[data-action]')
        await expect(link).toHaveCount(1)
        await expect(link).toHaveText(item.next_action.label)
        await expect(link).toHaveAttribute('href', requirementHref(item.key, item.next_action.section))
      }
    }

    for (const phase of PHASES) {
      const header = page.locator(`button.lc-phase-head[data-phase="${phase}"]`)
      const count = await shownCount(header.locator('.lc-phase-head__count'), `${phase} header`)
      const expected = list.requirements.filter((item) => item.phase === phase).length
      expect(count, phase).toBe(expected)
    }
  })

  test('C-S03 filters split the list and the counts add up', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    await openRequirements(page)
    const total = await filterCount(page, 'All')
    const needsYou = await filterCount(page, 'Needs you')
    const inProgress = await filterCount(page, 'In progress')
    const shipped = await filterCount(page, 'Shipped')
    expect(total).toBe(list.requirements.length)
    expect(needsYou + inProgress + shipped).toBe(total)

    for (const filter of FILTERS) {
      await filterButton(page, filter.label).click()
      await expectStudioLocation(page, '/studio/requirements', filter.query)
      await expect(filterButton(page, filter.label)).toHaveAttribute('aria-pressed', 'true')
      for (const other of FILTERS) {
        if (other.label === filter.label) continue
        await expect(filterButton(page, other.label)).toHaveAttribute('aria-pressed', 'false')
      }
      const count = await filterCount(page, filter.label)
      await expect(page.locator('article.lc-flow-card')).toHaveCount(count)
      await expect(page.locator('.lc-req-footer')).toContainText(`${count} of ${total} requirements`)
      if (filter.label === 'Needs you') {
        const keys = await cardKeys(page)
        const expected = list.requirements.filter((entry) => entry.needs_you).map((entry) => entry.key)
        expect(keys.slice().sort()).toEqual(expected.slice().sort())
        for (const key of keys) {
          const item = list.requirements.find((entry) => entry.key === key)
          expect(item?.needs_you, key).toBe(true)
        }
      }
    }
  })

  test('C-S04 the address selects the view and unknown params fall back to the default flow', async ({
    page,
    request,
  }) => {
    const list = await fetchRequirements(request)
    const expected = list.requirements.filter((item) => item.repo === 'beta' && item.needs_you)
    await openRequirements(page, '/requirements?view=list&filter=needs_you&repo=beta')
    await expectStudioLocation(page, '/studio/requirements', '?view=list&filter=needs_you&repo=beta')

    const table = page.getByRole('table', { name: 'Requirements' })
    await expect(table).toBeVisible()
    const rows = table.locator('tbody tr')
    await expectRowsInOrder(rows, expected.map((item) => item.key))

    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitForRequirements(page)
    await expectStudioLocation(page, '/studio/requirements', '?view=list&filter=needs_you&repo=beta')
    await expect(table).toBeVisible()
    await expectRowsInOrder(rows, expected.map((item) => item.key))

    await openRequirements(page, '/requirements?view=board&filter=mine&repo=nowhere&lanes=team')
    await expect(page.getByRole('region', { name: 'Requirements flow' })).toBeVisible()
    await expect(page.getByRole('table', { name: 'Requirements' })).toHaveCount(0)
    await expect(page.locator('.lc-swimlane')).toHaveCount(0)
    await expect(page.locator('article.lc-flow-card')).toHaveCount(list.requirements.length)
    await expect(filterButton(page, 'All')).toHaveAttribute('aria-pressed', 'true')
    await expect(viewButton(page, 'Flow')).toHaveAttribute('aria-pressed', 'true')
  })

  test('C-S05 back returns to the shipped flow and then to the default view', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    await openRequirements(page)
    await filterButton(page, 'Shipped').click()
    await expectStudioLocation(page, '/studio/requirements', '?filter=shipped')
    await viewButton(page, 'List').click()
    await expectStudioLocation(page, '/studio/requirements', '?view=list&filter=shipped')

    await page.goBack({ waitUntil: 'domcontentloaded' })
    await waitForRequirements(page)
    await expectStudioLocation(page, '/studio/requirements', '?filter=shipped')
    await expect(filterButton(page, 'Shipped')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.getByRole('region', { name: 'Requirements flow' })).toBeVisible()

    await page.goBack({ waitUntil: 'domcontentloaded' })
    await waitForRequirements(page)
    await expectStudioLocation(page, '/studio/requirements')
    await expect(filterButton(page, 'All')).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('article.lc-flow-card')).toHaveCount(list.requirements.length)
  })

  test('C-S06 the repository choice narrows the cards and the address', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    await openRequirements(page)
    const beta = list.requirements.filter((item) => item.repo === 'beta')
    expect(beta.length).toBeGreaterThan(0)
    for (const item of beta) {
      await expect(cardByKey(page, item.key).locator('.lc-flow-card__repo')).toHaveText(item.repo)
    }

    await page.getByRole('combobox', { name: 'Repository' }).selectOption('beta')
    await expectStudioLocation(page, '/studio/requirements', '?repo=beta')
    const keys = await cardKeys(page)
    expect(keys.slice().sort()).toEqual(beta.map((item) => item.key).slice().sort())
    for (const key of keys) expect(key.startsWith('beta:'), key).toBe(true)
    expect(await filterCount(page, 'All')).toBe(keys.length)
    await expect(page.locator('.lc-flow-card__repo')).toHaveCount(0)

    await page.getByRole('combobox', { name: 'Repository' }).selectOption({ label: 'All repositories' })
    await expect.poll(() => new URL(page.url()).searchParams.get('repo')).toBeNull()
    await expectStudioLocation(page, '/studio/requirements')
    for (const item of beta) {
      await expect(cardByKey(page, item.key).locator('.lc-flow-card__repo')).toHaveText(item.repo)
    }
  })

  test('C-S07 repository and agent swimlanes list every requirement once and fold', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    await openRequirements(page)
    await page.getByRole('combobox', { name: 'Swimlanes' }).selectOption('repository')
    await expectStudioLocation(page, '/studio/requirements', '?lanes=repository')

    const laneIds = await page.locator('.lc-swimlane').evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-lane')),
    )
    expect(laneIds).toEqual(['repo:alpha', 'repo:beta'])
    const keys = await cardKeys(page)
    expect(keys.slice().sort()).toEqual(list.requirements.map((item) => item.key).slice().sort())
    for (const repo of ['alpha', 'beta'] as const) {
      const laneKeys = await cardKeys(page.locator(`.lc-swimlane[data-lane="repo:${repo}"]`))
      for (const key of laneKeys) {
        const item = list.requirements.find((entry) => entry.key === key)
        expect(item?.repo, key).toBe(repo)
      }
    }

    const first = page.locator('.lc-swimlane').first()
    const toggle = first.locator('.lc-lane-toggle')
    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'false')
    await expect(first.locator('article.lc-flow-card')).toHaveCount(0)
    const betaCount = list.requirements.filter((item) => item.repo === 'beta').length
    await expect(page.locator('.lc-swimlane[data-lane="repo:beta"] article.lc-flow-card')).toHaveCount(betaCount)
    for (const phase of PHASES) {
      const count = list.requirements.filter((item) => item.repo === 'alpha' && item.phase === phase).length
      const summary = first.locator(`.lc-flow-cell[data-phase="${phase}"] .lc-lane-summary`)
      if (count === 0) {
        await expect(summary).toHaveCount(0)
        continue
      }
      await expect(summary).toBeVisible()
      expect(await shownCount(summary, `folded alpha ${phase}`)).toBe(count)
    }

    await toggle.click()
    await expect(toggle).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('article.lc-flow-card')).toHaveCount(list.requirements.length)
    const alphaCount = list.requirements.filter((item) => item.repo === 'alpha').length
    await expect(first.locator('article.lc-flow-card')).toHaveCount(alphaCount)

    await page.getByRole('combobox', { name: 'Swimlanes' }).selectOption('agent')
    await expectStudioLocation(page, '/studio/requirements', '?lanes=agent')
    const agentLanes = await page.locator('.lc-swimlane').evaluateAll((elements) =>
      elements.map((element) => element.getAttribute('data-lane')),
    )
    expect(agentLanes).toEqual(['agent:builder', 'agent:'])
    await expect(page.locator('article.lc-flow-card')).toHaveCount(list.requirements.length)
    for (const item of list.requirements) {
      const lane = page.locator(`.lc-swimlane[data-lane=${JSON.stringify(`agent:${item.agent}`)}]`)
      await expect(lane.locator(`article.lc-flow-card[data-key=${JSON.stringify(item.key)}]`)).toHaveCount(1)
    }
  })

  test('C-S08 the list view is a table in the server order', async ({ page, request }) => {
    const list = await fetchRequirements(request)
    expect(list.requirements.length).toBeGreaterThan(0)
    await openRequirements(page)
    await viewButton(page, 'List').click()

    const table = page.getByRole('table', { name: 'Requirements' })
    await expect(table).toBeVisible()
    await expect(page.getByRole('region', { name: 'Requirements flow' })).toHaveCount(0)
    await expect(page.getByRole('list', { name: 'Legend' })).toHaveCount(0)

    const rows = table.locator('tbody tr')
    await expect(rows).toHaveCount(list.requirements.length)
    for (let index = 0; index < list.requirements.length; index += 1) {
      const item = list.requirements[index]
      if (!item) throw new Error(`the API list has no row ${index}`)
      const row = rows.nth(index)
      await expect(row).toHaveAttribute('data-key', item.key)
      const labels = await row.locator('th, td').evaluateAll((elements) =>
        elements.map((element) => element.getAttribute('data-label')),
      )
      expect(labels, item.key).toEqual(['Requirement', 'Phase', 'Status', 'Agent', 'Next step'])
      await expect(row.getByRole('button', { name: item.title, exact: true })).toBeVisible()
      await expect(row.locator('td[data-label="Status"]')).toContainText(item.state_label)
      const next = row.locator('td[data-label="Next step"]')
      if (item.next_action.id === 'none') {
        await expect(next.locator('[data-action]')).toHaveCount(0)
        await expect(next).toContainText(item.next_action.label)
      } else {
        const link = next.locator('a[data-action]')
        await expect(link).toHaveText(item.next_action.label)
        await expect(link).toHaveAttribute('href', requirementHref(item.key, item.next_action.section))
      }
    }

    const headerRow = table.locator('thead tr')
    if (viewportWidth(page) <= NARROW_MAX_PX) {
      await expectHeaderNotShown(headerRow)
      const first = list.requirements[0]
      if (!first) throw new Error('the API reports no requirements')
      const phaseCell = rows.first().locator('td[data-label="Phase"]')
      const before = await phaseCell.evaluate((element) => getComputedStyle(element, '::before').content)
      expect(before.replace(/^['"]|['"]$/g, '')).toBe('Phase')
      await expect(phaseCell).toContainText(phaseLabel(list, first))
    } else {
      await expect(headerRow).toBeVisible()
    }
  })

  test('C-S09 the page does not scroll sideways and the flow pans in its region', async ({ page }) => {
    await openRequirements(page)
    const region = page.getByRole('region', { name: 'Requirements flow' })
    await expect(region).toBeVisible()
    await expectNoHorizontalOverflow(page)
    if (viewportWidth(page) < PAN_BELOW_PX) await expectFlowPans(region)

    await page.getByRole('combobox', { name: 'Swimlanes' }).selectOption('repository')
    await expect(page.locator('.lc-swimlane').first()).toBeVisible()
    await expectNoHorizontalOverflow(page)
    if (viewportWidth(page) < PAN_BELOW_PX) await expectFlowPans(region)

    await viewButton(page, 'List').click()
    await expect(page.getByRole('table', { name: 'Requirements' })).toBeVisible()
    await expect(region).toHaveCount(0)
    await expectNoHorizontalOverflow(page)
  })

  test('C-S10 nothing moves by dragging a card', async ({ page }) => {
    await openRequirements(page)
    await expect(page.locator('[draggable="true"]')).toHaveCount(0)
    // Only requests from here on are judged. The shell's blog provider posts once whenever the
    // application loads; that request is not caused by dragging and is left out below (F-C-002).
    const writes: string[] = []
    page.on('request', (req) => {
      if (req.method() !== 'GET') writes.push(`${req.method()} ${new URL(req.url()).pathname}`)
    })

    const card = page.locator('article.lc-flow-card').first()
    const origin = await card.evaluate((element) => ({
      key: element.getAttribute('data-key') ?? '',
      phase: element.closest('.lc-flow-cell')?.getAttribute('data-phase') ?? '',
    }))
    expect(origin.key).not.toBe('')
    expect(origin.phase).not.toBe('')
    const points = await page.evaluate(() => {
      const source = document.querySelector('article.lc-flow-card')
      const release = document.querySelector('.lc-flow-cell[data-phase="release"]')
      if (!(source instanceof HTMLElement) || !(release instanceof HTMLElement)) return null
      const from = source.getBoundingClientRect()
      const to = release.getBoundingClientRect()
      return {
        x1: from.x + from.width / 2,
        y1: from.y + from.height / 2,
        x2: to.x + to.width / 2,
        y2: to.y + Math.min(to.height / 2, 48),
      }
    })
    if (points === null) throw new Error('the first card or the Release cell is missing')
    await page.mouse.move(points.x1, points.y1)
    await page.mouse.down()
    for (const step of [1, 2, 3, 4]) {
      const progress = step / 4
      await page.mouse.move(
        points.x1 + (points.x2 - points.x1) * progress,
        points.y1 + (points.y2 - points.y1) * progress,
      )
    }
    await page.mouse.up()

    const home = page.locator(
      `.lc-flow-cell[data-phase=${JSON.stringify(origin.phase)}] article.lc-flow-card[data-key=${JSON.stringify(origin.key)}]`,
    )
    await expect(home).toHaveCount(1)
    // A write caused by the drop would be sent at once; a reload shows whether anything was stored.
    await page.reload({ waitUntil: 'domcontentloaded' })
    await waitForRequirements(page)
    await expect(home).toHaveCount(1)
    expect(writes.filter((entry) => !entry.endsWith(' /api/forgesdlc-blog/sync'))).toEqual([])
  })

  test('C-S11 card and region backgrounds follow the project theme', async ({ page, clearTheme }) => {
    await openRequirements(page)
    await expect(page.locator('.lc-root')).toHaveAttribute('data-lc-theme', clearTheme)
    const card = page.locator('article.lc-flow-card').first()
    const region = page.getByRole('region', { name: 'Requirements flow' })
    await expect(card).toBeVisible()
    const cardBackground = await card.evaluate((element) => getComputedStyle(element).backgroundColor)
    const regionBackground = await region.evaluate((element) => getComputedStyle(element).backgroundColor)
    if (clearTheme === 'dark') {
      expect(cardBackground).toBe(DARK_SURFACE)
      expect(regionBackground).toBe(DARK_SURFACE)
    } else {
      expect(clearTheme).toBe('light')
      expect(cardBackground).toBe(LIGHT_CARD)
    }

    // Headings follow the theme: the page title and a card title have the colour of the page's
    // text, which is light on a dark project (F-C-005).
    const textColour = await page.locator('.lc-root').evaluate((element) => getComputedStyle(element).color)
    const titleColour = await page
      .getByRole('heading', { level: 1, name: 'Requirements', exact: true })
      .evaluate((element) => getComputedStyle(element).color)
    const cardTitleColour = await card
      .locator('.lc-flow-card__title button')
      .evaluate((element) => getComputedStyle(element).color)
    expect(titleColour).toBe(textColour)
    expect(cardTitleColour).toBe(textColour)
    if (clearTheme === 'dark') expect(textColour).toBe(DARK_TEXT)

    const badge = card.locator('.lc-badge')
    await expect(badge).toBeVisible()
    const ink = await badge.evaluate((element) => {
      const style = getComputedStyle(element)
      return { color: style.color, backgroundColor: style.backgroundColor, text: element.textContent ?? '' }
    })
    expect(ink.text.trim().length).toBeGreaterThan(0)
    expect(ink.color).not.toBe('rgba(0, 0, 0, 0)')
    expect(ink.color).not.toBe(ink.backgroundColor)
  })
})
