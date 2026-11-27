import { describe, expect, it } from 'vitest'
import { rowsOf } from './repoList'

describe('rowsOf', () => {
  it('test_rows_of_counts_open_requirements_and_keeps_dirty', () => {
    const list = {
      repos: [
        { name: 'beta', dirty: true, wbs_rel: 'beta/docs/requirements/WBS.md' },
        { name: 'alpha', dirty: false },
      ],
      requirements: [
        { repo: 'alpha', state: 'shipped' },
        { repo: 'alpha', state: 'define' },
        { repo: 'beta', state: 'closed' },
        { repo: 'beta' },
      ],
    }

    const rows = rowsOf(list)

    expect(rows).toEqual([
      { name: 'alpha', dirty: false, open: 1 },
      { name: 'beta', dirty: true, open: 1 },
    ])
    const beta = rows.find((row) => row.name === 'beta')
    expect(beta).toBeDefined()
    expect(beta).not.toHaveProperty('wbs_rel')
  })

  it('test_rows_of_drops_a_repo_without_a_name', () => {
    const rows = rowsOf({
      repos: [{ name: '' }, { name: 'alpha', dirty: false }],
      requirements: [],
    })

    expect(rows.map((row) => row.name)).not.toContain('')
    expect(rowsOf({})).toEqual([])
  })
})
