import { describe, expect, it } from 'vitest'
import { environmentsOf } from './environmentsOf'

describe('environmentsOf', () => {
  it('test_environments_of_keeps_id_and_status', () => {
    const result = environmentsOf({
      ok: true,
      environments: [
        { id: 'dev', status: 'running', host: 'https://example.invalid' },
        { env_id: 'stage' },
        { name: '' },
      ],
    })

    expect(result).toEqual({
      disabled: false,
      environments: [
        { id: 'dev', status: 'running' },
        { id: 'stage', status: '' },
      ],
    })
    expect(result?.environments[0]).not.toHaveProperty('host')
  })

  it('test_environments_of_reports_the_feature_off', () => {
    expect(environmentsOf({ ok: false, feature_disabled: true })).toEqual({
      disabled: true,
      environments: [],
    })
    expect(environmentsOf(null)).toBeNull()
  })
})
