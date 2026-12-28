/**
 * P6 requirement record. One test per scenario F-S01 through F-S11.
 * These specs change the fixture workspace and reset it around every test.
 */
import type { APIRequestContext, Page } from '@playwright/test'

import {
  FIXTURE_POLICY,
  FIXTURE_SESSIONS,
  ORIGIN,
  apiGet,
  expect,
  gotoStudio,
  keySegment,
  ledgerEvents,
  resetRequirementsState,
  setAccessPolicy,
  test,
} from './helpers'

const ALPHA_M1E1 = 'alpha:M1E1'
const ALPHA_M1E3 = 'alpha:M1E3'
const ALPHA_M1E4 = 'alpha:M1E4'
const ALPHA_M1E6 = 'alpha:M1E6'
const ALPHA_M1E7 = 'alpha:M1E7'
const BETA_M1E1 = 'beta:M1E1'
const BETA_M1E2 = 'beta:M1E2'
const BETA_M1E3 = 'beta:M1E3'

const M1E7_RUN_ID = 'run-epic-m1e7-1'
const DIRTY_REASON = 'The repository has uncommitted changes.'
const READ_ONLY = 'You have read-only access to this repository.'
const ASSIGN_COPY = 'This starts a run for the current plan.'
const ASK_UNAVAILABLE = 'Ask is not available for this requirement yet.'
const DOCS_STALE = 'Documentation is stale.'
const FLSW_STALE = 'flsw is stale.'
const CAN_RECORD = 'This run can be recorded as evidence.'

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

function runFields(body: Record<string, unknown>): { run_id: string; verdict: string; commit: string } {
  if (!isRecord(body.run)) throw new Error('run is not an object')
  return {
    run_id: expectString(body.run.run_id, 'run.run_id'),
    verdict: expectString(body.run.verdict, 'run.verdict'),
    commit: expectString(body.run.commit, 'run.commit'),
  }
}

function countEvents(key: string, type: string): number {
  return ledgerEvents(key).filter((event) => event.type === type).length
}

function decodedPath(page: Page): string {
  return decodeURIComponent(new URL(page.url()).pathname)
}

function sections(page: Page) {
  return page.getByRole('navigation', { name: 'Requirement sections' })
}

async function expectPathEnds(page: Page, suffix: string): Promise<void> {
  await expect.poll(() => decodedPath(page).endsWith(suffix)).toBe(true)
}

/** Only one section link is current, and it is `label`. Scoped to Requirement sections. */
async function expectOnlySection(page: Page, label: string): Promise<void> {
  const nav = sections(page)
  await expect(nav.locator('[aria-current="page"]')).toHaveCount(1)
  await expect(nav.getByRole('link', { name: label, exact: true })).toHaveAttribute('aria-current', 'page')
}

async function expectTitle(page: Page, title: string): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: title, exact: true })).toBeVisible()
  await expect(page.locator('h1')).toHaveCount(1)
}

test.describe('requirement record', () => {
  test.beforeEach(() => resetRequirementsState())

  test.afterAll(() => resetRequirementsState())

  test('F-S01 a deep link opens that section', async ({ page, request }) => {
    const record = await loadRecord(request, ALPHA_M1E3)
    const title = expectString(record.title, 'title')

    await gotoStudio(page, '/requirements/alpha%3AM1E3/plan')
    await expectPathEnds(page, '/plan')
    await expectTitle(page, title)
    await expectOnlySection(page, 'Plan')
  })

  test('F-S02 back and forward keep the section', async ({ page }) => {
    await gotoStudio(page, '/requirements/alpha%3AM1E3/plan')
    await expectOnlySection(page, 'Plan')

    await sections(page).getByRole('link', { name: 'Define', exact: true }).click()
    await expectPathEnds(page, '/overview')
    await expectOnlySection(page, 'Define')

    await page.goBack({ waitUntil: 'commit' })
    await expectPathEnds(page, '/plan')
    await expectOnlySection(page, 'Plan')

    await page.goForward({ waitUntil: 'commit' })
    await expectPathEnds(page, '/overview')
    await expectOnlySection(page, 'Define')
  })

  test('F-S03 an unknown section opens the current one', async ({ page }) => {
    await gotoStudio(page, '/requirements/alpha%3AM1E3/nope')
    await expectPathEnds(page, '/plan')
    await expectOnlySection(page, 'Plan')
  })

  test('F-S04 a plan is requested and then approved', async ({ page, request }) => {
    const before = await loadRecord(request, ALPHA_M1E1)
    const title = expectString(before.title, 'title')

    await gotoStudio(page, '/requirements/alpha%3AM1E1/overview')
    await expectTitle(page, title)

    await page.getByRole('button', { name: 'Create a plan', exact: true }).click()
    const ask = page.locator('dialog[open]')
    await expect(ask).toContainText('This asks for a plan of the current requirement.')
    expect(countEvents(ALPHA_M1E1, 'plan.requested')).toBe(0)
    await ask.getByRole('button', { name: 'Request the plan', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Approve plan', exact: true })).toBeVisible()
    expect(countEvents(ALPHA_M1E1, 'plan.requested')).toBe(1)

    await page.getByRole('button', { name: 'Approve plan', exact: true }).click()
    const approve = page.locator('dialog[open]')
    await expect(approve).toContainText('This approves the current plan.')
    expect(countEvents(ALPHA_M1E1, 'plan.approved')).toBe(0)
    await approve.getByRole('button', { name: 'Approve the plan', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Assign agent', exact: true })).toBeVisible()
    expect(countEvents(ALPHA_M1E1, 'plan.approved')).toBe(1)

    const after = await loadRecord(request, ALPHA_M1E1)
    await expectTitle(page, expectString(after.title, 'title'))
  })

  test('F-S05 assign posts once', async ({ page }) => {
    await gotoStudio(page, '/requirements/alpha%3AM1E4/agent')
    await page.getByRole('button', { name: 'Assign agent', exact: true }).click()

    const dialog = page.locator('dialog[open]')
    await expect(dialog).toContainText(ASSIGN_COPY)
    expect(countEvents(ALPHA_M1E4, 'run.assigned')).toBe(0)

    await dialog.getByRole('button', { name: 'Start the run', exact: true }).dblclick()
    await expect.poll(() => countEvents(ALPHA_M1E4, 'run.assigned')).toBe(1)
  })

  test('F-S06 a dirty repository is not assigned', async ({ page }) => {
    await gotoStudio(page, '/requirements/beta%3AM1E1/agent')
    await expect(page.getByRole('button', { name: 'Assign agent', exact: true })).toBeDisabled()
    await expect(page.getByText(DIRTY_REASON, { exact: true })).toBeVisible()
    expect(countEvents(BETA_M1E1, 'run.assigned')).toBe(0)
  })

  test('F-S07 a failed run stays on Build', async ({ page, request }) => {
    const run = runFields(await loadRecord(request, ALPHA_M1E6))

    await gotoStudio(page, '/requirements/alpha%3AM1E6/agent')
    await expectPathEnds(page, '/agent')
    await expectOnlySection(page, 'Build')
    await expect(page.getByText(`Verdict ${run.verdict}`, { exact: true })).toBeVisible()
    await expect(page.getByText(`Run ${run.run_id}`, { exact: true })).toBeVisible()

    const text = await page.locator('body').innerText()
    expect(text).not.toContain('request_path')
    expect(text).not.toContain('workcell-request.json')
    expect(text).not.toContain('/home')
  })

  test('F-S08 refreshing documentation leaves it stale', async ({ page }) => {
    await gotoStudio(page, '/requirements/beta%3AM1E3/evidence')
    await expect(page.getByText(DOCS_STALE, { exact: true })).toBeVisible()
    await expect(page.getByText(FLSW_STALE, { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Refresh documentation', exact: true }).click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toContainText('This asks for the documentation to be refreshed.')
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    expect(countEvents(BETA_M1E3, 'docs.refresh_requested')).toBe(0)

    await page.getByRole('button', { name: 'Refresh documentation', exact: true }).click()
    await page.locator('dialog[open]').getByRole('button', { name: 'Request the refresh', exact: true }).click()
    await expect(page.getByText(DOCS_STALE, { exact: true })).toBeVisible()
    await expect(page.getByText(FLSW_STALE, { exact: true })).toBeVisible()
    await expect.poll(() => countEvents(BETA_M1E3, 'docs.refresh_requested')).toBe(1)
  })

  test('a fix is requested only after confirm', async ({ page }) => {
    await gotoStudio(page, '/requirements/alpha%3AM1E6/agent')
    await page.getByRole('button', { name: 'Request a fix', exact: true }).click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toContainText('This asks for a fix of the current run.')
    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    expect(countEvents(ALPHA_M1E6, 'fix.requested')).toBe(0)

    await page.getByRole('button', { name: 'Request a fix', exact: true }).click()
    await page.locator('dialog[open]').getByRole('button', { name: 'Request the fix', exact: true }).click()
    await expect.poll(() => countEvents(ALPHA_M1E6, 'fix.requested')).toBe(1)

    await gotoStudio(page, '/requirements/beta%3AM1E2/agent')
    await expect(page.getByRole('button', { name: 'Request a fix', exact: true })).toBeDisabled()
    await expect(page.getByText(DIRTY_REASON, { exact: true })).toBeVisible()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    expect(countEvents(BETA_M1E2, 'fix.requested')).toBe(0)
  })

  test('F-S09 evidence is recorded only after confirm', async ({ page, request }) => {
    const run = runFields(await loadRecord(request, ALPHA_M1E7))
    expect(run.run_id).toBe(M1E7_RUN_ID)

    await gotoStudio(page, '/requirements/alpha%3AM1E7/evidence')
    await expect(page.getByText(CAN_RECORD, { exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Approve evidence', exact: true }).click()
    const dialog = page.locator('dialog[open]')
    await expect(dialog).toContainText(`This records evidence for ${run.run_id} at ${run.commit}`)

    await dialog.getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(page.locator('dialog[open]')).toHaveCount(0)
    expect(countEvents(ALPHA_M1E7, 'evidence.approved')).toBe(0)

    await page.getByRole('button', { name: 'Approve evidence', exact: true }).click()
    await page.locator('dialog[open]').getByRole('button', { name: 'Record evidence', exact: true }).click()
    await expect.poll(() => countEvents(ALPHA_M1E7, 'evidence.approved')).toBe(1)
  })

  test('F-S10 a viewer cannot approve', async ({ page, context }) => {
    setAccessPolicy(FIXTURE_POLICY)
    await context.addCookies([
      { name: 'lenses_session', value: FIXTURE_SESSIONS.vera, url: ORIGIN },
    ])

    await gotoStudio(page, '/requirements/alpha%3AM1E3/plan')
    await expect(page.getByRole('button', { name: 'Approve plan', exact: true })).toBeDisabled()
    await expect(page.getByText(READ_ONLY, { exact: true })).toBeVisible()
    expect(countEvents(ALPHA_M1E3, 'plan.approved')).toBe(0)
  })

  test('F-S11 ask does not send', async ({ page }) => {
    const posts: string[] = []
    page.on('request', (req) => {
      if (req.method() !== 'POST') return
      const pathname = new URL(req.url()).pathname
      if (pathname.includes('/api/requirements')) posts.push(`${req.method()} ${pathname}`)
    })

    await gotoStudio(page, '/requirements/alpha%3AM1E1/overview')
    await page.getByRole('button', { name: 'Ask about this requirement', exact: true }).click()

    const dialog = page.locator('dialog[open]')
    await dialog.getByRole('textbox', { name: 'Question' }).fill('What changed?')
    await dialog.getByRole('button', { name: 'Ask', exact: true }).click()
    await expect(dialog.getByRole('alert')).toHaveText(ASK_UNAVAILABLE)
    expect(posts).toEqual([])
  })
})
