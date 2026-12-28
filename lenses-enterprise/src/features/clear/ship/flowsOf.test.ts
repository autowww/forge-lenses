import { describe, expect, it } from 'vitest'
import { flowsOf } from './flowsOf'

describe('flowsOf', () => {
  it('test_flows_of_keeps_id_and_name', () => {
    const result = flowsOf({
      ok: true,
      flows: [
        { id: 'roll', name: 'Roll out', script: 'echo hi', path: '/secret/flow.json' },
        { name: '' },
      ],
    })

    expect(result).toEqual({
      kind: 'ready',
      flows: [{ id: 'roll', name: 'Roll out' }],
    })
    if (result?.kind === 'ready') {
      expect(result.flows[0]).not.toHaveProperty('script')
      expect(result.flows[0]).not.toHaveProperty('path')
    }
  })

  it('test_flows_of_reports_disabled_and_unconfigured', () => {
    expect(flowsOf({ ok: false, feature_disabled: true })).toEqual({ kind: 'disabled' })
    expect(flowsOf({ ok: false, error: 'fleet_not_configured' })).toEqual({ kind: 'unconfigured' })
    expect(flowsOf(null)).toBeNull()
  })
})
