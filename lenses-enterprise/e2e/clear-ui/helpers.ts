import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { expect, test as base, type APIRequestContext, type Locator, type Page } from '@playwright/test'

/**
 * Shared helpers for the clear UI specs.
 *
 * Import `test` and `expect` from here, never from '@playwright/test', so every spec inherits:
 *   - a fixture Studio that is not listening is a failure, never a skip
 *   - no console errors and no 5xx responses
 *   - no horizontal page overflow
 *   - at most one h1
 * Dialog specs additionally call `expectFocusReturns`.
 */

export type ClearOptions = {
  /** Clear UI flag in localStorage before the app loads: 'on' sets '1', 'off' sets '0', 'unset' leaves it alone. */
  clearFlag: 'on' | 'off' | 'unset'
  /** Theme stored before the app first loads in a context; later loads keep whatever the app stored. */
  clearTheme: 'light' | 'dark'
}

type ClearFixtures = {
  /** Fails the test when the fixture Studio is not listening. */
  server: void
}

const allowedConsoleErrors = new WeakMap<Page, RegExp[]>()

/** Declare a console error this test expects (for example a deliberate 404 probe). Use sparingly and say why. */
export function allowConsoleError(page: Page, pattern: RegExp): void {
  allowedConsoleErrors.set(page, [...(allowedConsoleErrors.get(page) ?? []), pattern])
}

export const PORT = process.env.E2E_CLEAR_UI_PORT ?? '17561'
export const ORIGIN = `http://127.0.0.1:${PORT}`
const START_HINT =
  'Start it with: systemd-run --user --unit=fl-clear-ui-fixture --collect ' +
  '--working-directory="$REPO" "$REPO/lenses-enterprise/scripts/e2e-clear-ui-with-fixture.sh"'

export type FixtureInfo = { port: number; fleet_port: number; workspace: string }

/** Where the running fixture service put its workspace and its fake Fleet. Throws when the service is down. */
export function fixtureInfo(): FixtureInfo {
  const file =
    process.env.E2E_CLEAR_UI_INFO ?? path.join(process.env.XDG_RUNTIME_DIR ?? '/tmp', 'fl-clear-ui-fixture.json')
  try {
    return JSON.parse(readFileSync(file, 'utf8')) as FixtureInfo
  } catch {
    throw new Error(`Fixture info file not found at ${file}. ${START_HINT}`)
  }
}

/** A server that is not listening is a failure, never a skip. */
export async function requireServer(request: APIRequestContext): Promise<void> {
  let status = 0
  let detail = ''
  try {
    const res = await request.get(`${ORIGIN}/api/workspace-state`, { timeout: 5000 })
    status = res.status()
  } catch (err) {
    detail = err instanceof Error ? err.message.split('\n')[0] : String(err)
  }
  if (status !== 200) {
    throw new Error(`Fixture Studio is not listening on ${ORIGIN} (status ${status || 'none'} ${detail}). ${START_HINT}`)
  }
}

export const test = base.extend<ClearOptions & ClearFixtures>({
  clearFlag: ['on', { option: true }],
  clearTheme: ['light', { option: true }],

  server: [
    async ({ request }, use) => {
      await requireServer(request)
      await use()
    },
    { auto: true },
  ],

  context: async ({ context, clearFlag, clearTheme }, use) => {
    await context.addInitScript(
      ([flag, theme]) => {
        try {
          if (flag === 'on') window.localStorage.setItem('lenses_clear_ui', '1')
          if (flag === 'off') window.localStorage.setItem('lenses_clear_ui', '0')
          // Seed once per context: a theme the test toggles must survive a reload.
          if (window.localStorage.getItem('lenses_clear_theme') === null) {
            window.localStorage.setItem('lenses_clear_theme', theme)
          }
        } catch {
          /* storage unavailable on about:blank */
        }
      },
      [clearFlag, clearTheme] as const,
    )
    await use(context)
  },

  // The checks ride on `page`, so an API spec that never asks for a page never launches a browser.
  page: async ({ page }, use, testInfo) => {
    const consoleErrors: string[] = []
    const serverErrors: string[] = []
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`))
    page.on('response', (res) => {
      if (res.status() >= 500) serverErrors.push(`${res.status()} ${res.request().method()} ${res.url()}`)
    })

    await use(page)

    // Only judge a test that otherwise passed, so the first real failure stays the reported one.
    if (testInfo.status !== testInfo.expectedStatus) return
    const allowed = allowedConsoleErrors.get(page) ?? []
    const unexpected = consoleErrors.filter((text) => !allowed.some((re) => re.test(text)))
    expect(unexpected, 'console errors').toEqual([])
    expect(serverErrors, '5xx responses').toEqual([])
    if (!page.isClosed() && page.url().startsWith(ORIGIN)) {
      await expectNoHorizontalOverflow(page)
      await expectAtMostOneH1(page)
    }
  },
})

export { expect }

/** Navigate inside Studio (`/requirements` becomes `/studio/requirements`) and wait until the splash is gone. */
export async function gotoStudio(page: Page, route: string): Promise<void> {
  const target = route.startsWith('/studio') ? route : `/studio${route.startsWith('/') ? route : `/${route}`}`
  await page.goto(target, { waitUntil: 'domcontentloaded' })
  await page.waitForFunction(
    () => {
      const splash = document.querySelector('.le-splash')
      const text = document.body?.innerText ?? ''
      return splash instanceof HTMLElement && splash.hidden && text.trim().length > 0
    },
    undefined,
    { timeout: 20_000 },
  )
}

/** The page itself must not scroll sideways; wide content pans inside its own region. */
export async function expectNoHorizontalOverflow(page: Page): Promise<void> {
  const overflow = await page.evaluate(() => {
    const el = document.documentElement
    return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth }
  })
  expect(overflow.scrollWidth, 'horizontal page overflow').toBeLessThanOrEqual(overflow.clientWidth + 1)
}

export async function expectAtMostOneH1(page: Page): Promise<void> {
  expect(await page.locator('h1:visible').count(), 'visible h1 count').toBeLessThanOrEqual(1)
}

/** Open a dialog from `trigger`, close it with `close`, and require focus to be back on the trigger. */
export async function expectFocusReturns(page: Page, trigger: Locator, close: () => Promise<void>): Promise<void> {
  await trigger.focus()
  await trigger.press('Enter')
  await expect(page.locator('dialog[open]')).toBeVisible()
  await close()
  await expect(page.locator('dialog[open]')).toHaveCount(0)
  await expect(trigger).toBeFocused()
}

/**
 * People the fixture Studio has a session for (written when the service starts; they last eight hours).
 * They matter only while a spec has written an access policy with `setAccessPolicy`.
 */
export const FIXTURE_SESSIONS = { vera: 'fixture-session-vera', mel: 'fixture-session-mel' } as const
export type FixtureLogin = keyof typeof FIXTURE_SESSIONS

/** vera reads both repositories; mel is a member of alpha and cannot read beta. */
export const FIXTURE_POLICY = {
  version: 1,
  policy_enabled: true,
  bootstrap_completed: true,
  super_admins: ['root'],
  projects: {
    alpha: { members: { vera: { role: 'viewer' }, mel: { role: 'member' } } },
    beta: { members: { vera: { role: 'viewer' } } },
  },
}

export type ApiAnswer = { status: number; body: Record<string, unknown>; headers: Record<string, string> }

function sessionHeaders(as?: FixtureLogin): Record<string, string> {
  return as ? { Cookie: `lenses_session=${FIXTURE_SESSIONS[as]}` } : {}
}

function parseBody(text: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(text)
    return parsed !== null && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : { _raw: text.slice(0, 500) }
  } catch {
    return { _raw: text.slice(0, 500) }
  }
}

/** GET a JSON API path on the fixture Studio, optionally as a signed-in fixture person. */
export async function apiGet(
  request: APIRequestContext,
  apiPath: string,
  opts: { as?: FixtureLogin } = {},
): Promise<{ status: number; body: Record<string, unknown> }> {
  const res = await request.get(`${ORIGIN}${apiPath}`, { headers: sessionHeaders(opts.as) })
  return { status: res.status(), body: parseBody(await res.text()) }
}

/**
 * POST to the fixture Studio. `key` becomes the `Idempotency-Key` header (leave it out to send none).
 * `raw` sends that text as the body instead of JSON; `headers` are added last and win.
 * Response header names are lower-case.
 */
export async function apiPost(
  request: APIRequestContext,
  apiPath: string,
  data: unknown,
  opts: { key?: string; as?: FixtureLogin; raw?: string; headers?: Record<string, string> } = {},
): Promise<ApiAnswer> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...sessionHeaders(opts.as),
    ...(opts.key === undefined ? {} : { 'Idempotency-Key': opts.key }),
    ...(opts.headers ?? {}),
  }
  const res = await request.post(`${ORIGIN}${apiPath}`, {
    headers,
    data: opts.raw === undefined ? JSON.stringify(data) : opts.raw,
  })
  return { status: res.status(), body: parseBody(await res.text()), headers: res.headers() }
}

const SPEC_BACKUPS = '.spec-backup'

function localDir(): string {
  return path.join(fixtureInfo().workspace, '.lenses-local')
}

/** Path of one requirement's event ledger in the fixture workspace (it may not exist). */
export function ledgerFile(key: string): string {
  const [repo, epic] = key.split(':')
  return path.join(localDir(), 'requirements', repo, `${epic.toUpperCase()}.events.jsonl`)
}

/** The ledger's events, oldest first; empty when there is no ledger. */
export function ledgerEvents(key: string): Record<string, unknown>[] {
  const file = ledgerFile(key)
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf8')
    .split('\n')
    .filter((line) => line.trim() !== '')
    .map((line) => JSON.parse(line) as Record<string, unknown>)
}

/** True when the fixture workspace has a ledger or an idempotency store. */
export function requirementsStateExists(): boolean {
  return existsSync(path.join(localDir(), 'requirements')) || existsSync(path.join(localDir(), 'requirements-idempotency'))
}

/** Every stored idempotency answer, as text (to check that a key is not written to disk). */
export function idempotencyStoreText(): string {
  const root = path.join(localDir(), 'requirements-idempotency')
  if (!existsSync(root)) return ''
  const parts: string[] = []
  for (const shard of readdirSync(root)) {
    for (const name of readdirSync(path.join(root, shard))) {
      parts.push(name, readFileSync(path.join(root, shard, name), 'utf8'))
    }
  }
  return parts.join('\n')
}

/** Turn access enforcement on with a policy, or off with `null`. The Studio reads the file on each request. */
export function setAccessPolicy(policy: Record<string, unknown> | null): void {
  const file = path.join(localDir(), 'lenses-access.json')
  if (policy === null) {
    rmSync(file, { force: true })
    return
  }
  mkdirSync(localDir(), { recursive: true })
  writeFileSync(file, JSON.stringify(policy, null, 2))
}

/**
 * Change one file of the fixture workspace (path relative to the workspace). The original is kept on disk,
 * not in memory, because Playwright starts a new worker after a failed test; `resetRequirementsState` puts it back.
 */
export function editFixtureFile(relative: string, change: (text: string) => string): void {
  const file = path.join(fixtureInfo().workspace, relative)
  const backup = path.join(localDir(), SPEC_BACKUPS, encodeURIComponent(relative))
  const original = readFileSync(file, 'utf8')
  if (!existsSync(backup)) {
    mkdirSync(path.dirname(backup), { recursive: true })
    writeFileSync(backup, original)
  }
  writeFileSync(file, change(original))
}

/**
 * Put one fixture repository back to the commit the service built.
 * `UNCOMMITTED.txt` stays: it is the marker that makes `beta` dirty on purpose.
 */
function restoreBuiltRepo(name: string): void {
  const repo = path.join(fixtureInfo().workspace, name)
  execFileSync('git', ['-C', repo, 'checkout', '--', '.'], { stdio: 'ignore' })
  execFileSync('git', ['-C', repo, 'clean', '-fd', '-e', 'UNCOMMITTED.txt'], { stdio: 'ignore' })
}

/**
 * The run directory is not in git. The first reset of a workspace copies it aside, and every reset
 * puts that copy back, including a run request a link had stamped.
 */
function restoreEpicRuns(): void {
  const live = path.join(localDir(), 'epic-runs')
  const snap = path.join(
    '/tmp',
    `fl-clear-ui-runs-${createHash('sha1').update(fixtureInfo().workspace).digest('hex')}`,
  )
  if (!existsSync(snap)) cpSync(live, snap, { recursive: true })
  rmSync(live, { recursive: true, force: true })
  cpSync(snap, live, { recursive: true })
}

/**
 * Put the fixture workspace back as the service built it: edited files restored, repositories back at
 * their built commit, run directory restored, no ledgers, no stored idempotency answers, no access policy.
 * A spec that mutates calls this in `beforeEach` and in `afterAll`, so the specs that only read keep
 * seeing the oracle table.
 */
export function resetRequirementsState(): void {
  const backups = path.join(localDir(), SPEC_BACKUPS)
  if (existsSync(backups)) {
    for (const name of readdirSync(backups)) {
      writeFileSync(path.join(fixtureInfo().workspace, decodeURIComponent(name)), readFileSync(path.join(backups, name)))
    }
    rmSync(backups, { recursive: true, force: true })
  }
  for (const name of ['alpha', 'beta']) restoreBuiltRepo(name)
  restoreEpicRuns()
  for (const name of ['requirements', 'requirements-idempotency']) {
    rmSync(path.join(localDir(), name), { recursive: true, force: true })
  }
  setAccessPolicy(null)
}

/** Requirement key as one path segment. */
export function keySegment(key: string): string {
  return encodeURIComponent(key)
}
