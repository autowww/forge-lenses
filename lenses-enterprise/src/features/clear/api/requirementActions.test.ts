import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createRequirement, fetchRequirement, postRequirementAction } from './requirementActions'

const UNREADABLE = 'The server returned a requirement this version of Studio cannot read.'

const fetchMock = vi.fn()

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

function headerValue(init: RequestInit | undefined, name: string): string {
  return new Headers(init?.headers).get(name) ?? ''
}

const READABLE = {
  ok: true,
  key: 'alpha:M1E3',
  state: 'awaiting_plan_approval',
  phase: 'plan',
  column: 'charged',
  next_action: {
    id: 'plan.approve',
    label: 'Approve the plan',
    enabled: true,
    blocked_reason: '',
    section: 'plan',
  },
  requirement_revision: 'aa',
  plan_revision: 'bb',
  can_mutate: true,
  run: null,
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('requirement record client', () => {
  it('test_fetch_reads_one_record', async () => {
    fetchMock.mockResolvedValue(jsonResponse(READABLE))

    const record = await fetchRequirement('alpha:M1E3')

    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/requirements/alpha%3AM1E3')
    expect(record.key).toBe('alpha:M1E3')
  })

  it('test_an_unreadable_record_is_an_error', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: false }))

    await expect(fetchRequirement('alpha:M1E3')).rejects.toThrow(UNREADABLE)
  })

  it('test_an_action_sends_a_new_idempotency_key', async () => {
    fetchMock.mockImplementation(() => Promise.resolve(jsonResponse({ ok: true })))
    const payload = { requirement_revision: 'aa', plan_revision: 'bb' }

    await postRequirementAction('alpha:M1E3', 'plan/approve', payload)
    await postRequirementAction('alpha:M1E3', 'plan/approve', payload)

    expect(fetchMock).toHaveBeenCalledTimes(2)
    const keys: string[] = []
    for (const call of fetchMock.mock.calls) {
      const init = call[1] as RequestInit
      expect(call[0]).toBe('/api/requirements/alpha%3AM1E3/plan/approve')
      expect(init.method).toBe('POST')
      expect(init.credentials).toBe('include')
      expect(headerValue(init, 'Content-Type')).toBe('application/json')
      expect(headerValue(init, 'Accept')).toBe('application/json')
      expect(JSON.parse(String(init.body))).toEqual(payload)
      const key = headerValue(init, 'Idempotency-Key')
      expect(key).toMatch(/^[0-9a-f-]{36}$/)
      keys.push(key)
    }
    expect(keys[0]).not.toBe(keys[1])
  })

  it('test_create_posts_the_collection', async () => {
    fetchMock.mockResolvedValue(jsonResponse({ ok: true }))
    const payload = { repo: 'alpha', title: 'T', outcome: 'O', criteria: ['C'] }

    await createRequirement(payload)

    expect(fetchMock).toHaveBeenCalledTimes(1)
    const init = fetchMock.mock.calls[0]?.[1] as RequestInit
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/requirements')
    expect(init.method).toBe('POST')
    expect(init.credentials).toBe('include')
    expect(headerValue(init, 'Content-Type')).toBe('application/json')
    expect(headerValue(init, 'Accept')).toBe('application/json')
    expect(headerValue(init, 'Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/)
    expect(JSON.parse(String(init.body))).toEqual(payload)
  })
})
