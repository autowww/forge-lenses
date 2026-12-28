/**
 * P8 agents and release. One test per scenario J-S01 through J-S05.
 * These specs change the fixture workspace and reset it around every test.
 */
import type { APIRequestContext, Locator, Page } from '@playwright/test'

import {
  apiGet,
  apiPost,
  expect,
  gotoStudio,
  keySegment,
  ledgerEvents,
  resetRequirementsState,
  test,
} from './helpers'

const ALPHA_M1E7 = 'alpha:M1E7'
const CREATED = 'alpha:M1E9'
const M1E7_RUN_ID = 'run-epic-m1e7-1'

const CREATE_BODY = {
  repo: 'alpha',
  title: 'Publish the audit',
  outcome: 'An auditor can export the trail.',
  criteria: ['The export names the actor.'],
}

const NODE_BUTTONS = [
  'Define outcome',
  'Draft plan',
  'Approve plan',
  'Prepare work',
  'Implement & run',
  'Test & check docs',
  'Accept evidence',
  'Approve release',
  'Deploy & verify',
] as const

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function expectString(value: unknown, field: string): string {
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`${field} is not a non-empty string`)
  }
  return value
}

async function loadRecord(request: APIRequestContext, key: string): Promise<Record<string, unknown>> {
  const { status, body } = await apiGet(request, `/api/requirements/${keySegment(key)}`)
  expect(status, key).toBe(200)
  return body
}

function runFields(body: Record<string, unknown>): { run_id: string; commit: string } {
  if (!isRecord(body.run)) throw new Error('run is not an object')
  return {
    run_id: expectString(body.run.run_id, 'run.run_id'),
    commit: expectString(body.run.commit, 'run.commit'),
  }
}

function countEvents(key: string, type: string): number {
  return ledgerEvents(key).filter((event) => event.type === type).length
}

function queueRegion(page: Page): Locator {
  return page.getByRole('region', { name: 'Queue', exact: true })
}

function runsSection(page: Page): Locator {
  return page.locator('section').filter({
    has: page.getByRole('heading', { level: 2, name: 'Runs', exact: true }),
  })
}

function releaseSection(page: Page): Locator {
  return page.locator('section').filter({
    has: page.getByRole('heading', { level: 3, name: 'Release', exact: true }),
  })
}

test.describe('agents and release', () => {
  test.beforeEach(() => resetRequirementsState())

  test.afterAll(() => resetRequirementsState())

  test('J-S01 the agents page is the process and the runs', async ({ page }) => {
    await gotoStudio(page, '/agents')

    await expect(page.getByRole('heading', { level: 1, name: 'Agents', exact: true })).toBeVisible()
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(
      page.getByText('Where the work moves, and which runs are not linked.', { exact: true }),
    ).toBeVisible()
    await expect(page.getByRole('button', { name: 'Focus', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: 'Process', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 2, name: 'Runs', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: 'People', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: 'Agents', exact: true })).toBeVisible()
    await expect(page.getByRole('heading', { level: 3, name: 'Workcells', exact: true })).toBeVisible()
    for (const name of NODE_BUTTONS) {
      await expect(page.getByRole('button', { name, exact: true })).toBeVisible()
    }
    await expect(runsSection(page).getByRole('listitem').filter({ hasText: 'orphan-run-1' })).toBeVisible()

    const text = await page.locator('body').innerText()
    expect(text).not.toContain('request_path')
    expect(text).not.toContain('/home')
  })

  test('J-S02 a step opens its queue, and Focus toggles', async ({ page }) => {
    await gotoStudio(page, '/agents')

    await page.getByRole('button', { name: 'Define outcome', exact: true }).click()
    const queue = queueRegion(page)
    await expect(queue).toContainText('No requirements are at this step.')
    await expect(queue).toContainText('Hands off to Draft plan.')

    await page.getByRole('button', { name: 'Focus', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Exit focus', exact: true })).toBeVisible()
  })

  test('J-S03 trace follows a created requirement', async ({ page, request }) => {
    const created = await apiPost(request, '/api/requirements', CREATE_BODY, {
      key: `j-s03-${Date.now()}`,
    })
    expect(created.status).toBe(200)
    expect(created.body.key).toBe(CREATED)

    await gotoStudio(page, '/agents')
    await page.getByRole('combobox', { name: 'Trace', exact: true }).selectOption({ label: 'Publish the audit' })

    const queue = queueRegion(page)
    await expect(queue).toContainText('Define outcome')
    await expect(queue).toContainText('Publish the audit alpha:M1E9')
    await expect(page.getByRole('button', { name: 'Define outcome', exact: true })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  test('J-S04 linking removes the orphan from the list', async ({ page }) => {
    await gotoStudio(page, '/agents')

    await page.getByRole('button', { name: 'Link orphan-run-1', exact: true }).click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toContainText('Link orphan-run-1 to a requirement.')
    await dialog
      .getByRole('combobox', { name: 'Requirement', exact: true })
      .selectOption({ label: 'Export requirement evidence' })
    await dialog.getByRole('button', { name: 'Link run', exact: true }).click()

    await expect(runsSection(page)).not.toContainText('orphan-run-1')
  })

  test('J-S05 a release request is visible on the requirement', async ({ page, request }) => {
    const run = runFields(await loadRecord(request, ALPHA_M1E7))
    expect(run.run_id).toBe(M1E7_RUN_ID)

    await gotoStudio(page, '/requirements/alpha%3AM1E7/evidence')
    await page.getByRole('button', { name: 'Approve evidence', exact: true }).click()
    await page.locator('dialog[open]').getByRole('button', { name: 'Record evidence', exact: true }).click()
    await expect.poll(() => countEvents(ALPHA_M1E7, 'evidence.approved')).toBe(1)

    await gotoStudio(page, '/requirements/alpha%3AM1E7/release')
    const section = releaseSection(page)
    await expect(section.getByText('A release has not been requested.', { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Prepare release', exact: true }).click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toContainText('This requests a release of')
    await expect(dialog).toContainText(run.commit)

    await dialog.getByRole('button', { name: 'Request release', exact: true }).click()
    await expect(section.getByText('A release has been requested.', { exact: true })).toBeVisible()
    await expect(section.getByText(`Run ${M1E7_RUN_ID}`, { exact: true })).toBeVisible()
  })
})
