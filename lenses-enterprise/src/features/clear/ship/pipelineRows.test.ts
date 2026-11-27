import { describe, expect, it } from 'vitest'
import { pipelineRows } from './pipelineRows'

describe('pipelineRows', () => {
  it('test_pipeline_rows_keep_release_requirements', () => {
    const rows = pipelineRows({
      requirements: [
        {
          key: 'alpha:M1E9',
          phase: 'release',
          title: 'Publish the audit',
          repo: 'alpha',
          wbs_rel: 'alpha/docs/requirements/WBS.md',
        },
        {
          key: 'alpha:M1E1',
          phase: 'plan',
        },
      ],
    })

    expect(rows).toEqual([{ key: 'alpha:M1E9', title: 'Publish the audit', repo: 'alpha' }])
    expect(rows[0]).not.toHaveProperty('wbs_rel')
  })

  it('test_pipeline_rows_of_an_empty_list', () => {
    expect(pipelineRows({})).toEqual([])
  })
})
