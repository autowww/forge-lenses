import { describe, expect, it } from 'vitest'
import { optionalEntries } from './optionalEntries'

describe('optionalEntries', () => {
  it('test_an_enabled_surface_keeps_its_catalog_path', () => {
    expect(optionalEntries(new Set(['ux_insights', 'foundry']))).toEqual([
      { id: 'foundry', label: 'Foundry', to: '/foundry' },
      { id: 'ux_insights', label: 'UX insights', to: '/settings/ux-insights' },
    ])
  })

  it('test_a_surface_without_a_path_is_omitted', () => {
    expect(optionalEntries(new Set(['knowledge_rail']))).toEqual([])
  })
})
