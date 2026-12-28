import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sampleList } from '../requirements/testing/sampleList'

vi.mock('../../../api/http', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../api/http')>()
  return {
    ...actual,
    apiGetJson: vi.fn(),
  }
})

import { ApiError, apiGetJson } from '../../../api/http'
import { fetchRequirements, PHASE_IDS, requirementPath } from './requirements'

const UNREADABLE = 'The server returned a requirements list this version of Studio cannot read.'

const apiGetJsonMock = vi.mocked(apiGetJson)

beforeEach(() => {
  apiGetJsonMock.mockReset()
})

describe('fetchRequirements', () => {
  it('asks for /api/requirements and passes the signal', async () => {
    const controller = new AbortController()
    apiGetJsonMock.mockResolvedValue({ ok: true, ...sampleList() })

    await fetchRequirements(controller.signal)

    expect(apiGetJsonMock).toHaveBeenCalledWith('/api/requirements', { signal: controller.signal })
  })

  it("returns the server's phases, repos and requirements unchanged", async () => {
    apiGetJsonMock.mockResolvedValue({ ok: true, ...sampleList() })

    await expect(fetchRequirements()).resolves.toEqual(sampleList())
  })

  it('a missing errors list becomes empty', async () => {
    const list = sampleList()
    const body: Record<string, unknown> = { ok: true, ...list }
    delete body.errors
    apiGetJsonMock.mockResolvedValue(body)

    const result = await fetchRequirements()

    expect(result.errors).toEqual([])
    expect(result.requirements).toEqual(list.requirements)
    expect(result.phases).toEqual(list.phases)
    expect(result.repos).toEqual(list.repos)
  })

  it('can_mutate is true only for a literal true', async () => {
    async function withCanMutate(value: unknown) {
      const body: Record<string, unknown> = { ok: true, ...sampleList() }
      if (value === undefined) delete body.can_mutate
      else body.can_mutate = value
      apiGetJsonMock.mockResolvedValue(body)
      return fetchRequirements()
    }

    expect((await withCanMutate(true)).can_mutate).toBe(true)
    expect((await withCanMutate('yes')).can_mutate).toBe(false)
    expect((await withCanMutate(1)).can_mutate).toBe(false)
    expect((await withCanMutate(undefined)).can_mutate).toBe(false)
  })

  it('a body without ok true is rejected with the unreadable-list message', async () => {
    apiGetJsonMock.mockResolvedValue({ ...sampleList(), ok: false })
    await expect(fetchRequirements()).rejects.toThrow(UNREADABLE)

    apiGetJsonMock.mockResolvedValue({ ...sampleList() })
    await expect(fetchRequirements()).rejects.toThrow(UNREADABLE)
  })

  it('a body whose requirements is not an array is rejected', async () => {
    apiGetJsonMock.mockResolvedValue({
      ok: true,
      ...sampleList(),
      requirements: { key: 'alpha:M1E3' },
    })

    await expect(fetchRequirements()).rejects.toThrow(UNREADABLE)
  })

  it('an ApiError from the transport is passed through unchanged', async () => {
    const err = new ApiError('The list could not be loaded.', 503)
    apiGetJsonMock.mockRejectedValue(err)

    await expect(fetchRequirements()).rejects.toBe(err)
  })

  it('requirementPath encodes the key once and appends the section', () => {
    expect(requirementPath('alpha:M1E3')).toBe('/requirements/alpha%3AM1E3')
    expect(requirementPath('alpha:M1E3', 'plan')).toBe('/requirements/alpha%3AM1E3/plan')
    expect(requirementPath('alpha:M1E3', 'plan')).not.toContain('%253A')
  })
})

describe('sampleList', () => {
  it('the sample list has eleven requirements, each in one of its five phases, with unique keys', () => {
    const list = sampleList()
    const keys = list.requirements.map((requirement) => requirement.key)
    const phaseIds = new Set(list.phases.map((phase) => phase.id))

    expect(list.requirements).toHaveLength(11)
    expect(list.phases.map((phase) => phase.id)).toEqual([...PHASE_IDS])
    expect(new Set(keys).size).toBe(keys.length)
    expect(keys).toEqual([
      'alpha:M1E1',
      'alpha:M1E2',
      'alpha:M1E3',
      'alpha:M1E4',
      'alpha:M1E5',
      'alpha:M1E6',
      'alpha:M1E7',
      'alpha:M1E8',
      'beta:M1E1',
      'beta:M1E2',
      'beta:M1E3',
    ])
    for (const requirement of list.requirements) {
      expect(phaseIds.has(requirement.phase)).toBe(true)
    }
    expect(list).not.toBe(sampleList())
  })
})
