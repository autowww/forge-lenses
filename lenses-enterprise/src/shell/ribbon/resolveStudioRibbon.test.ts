import { describe, expect, it } from 'vitest'
import { collectRibbonCommandIds, resolveStudioRibbon } from './resolveStudioRibbon'

describe('resolveStudioRibbon', () => {
  it('preserves planning scope on Work ribbon board and timeline links', () => {
    const search = '?repo=alpha&wbs_p=docs%2Frequirements%2FWBS.md'
    const model = resolveStudioRibbon('/plan', search, 'flow', false)
    expect(model.mode).toBe('work')

    const commands = model.groups.flatMap((g) => g.commands)
    const boards = commands.find((c) => c.id === 'work.openBoards')
    const timeline = commands.find((c) => c.id === 'work.openTimeline')

    expect(boards?.href).toContain('repo=alpha')
    expect(boards?.href).toContain('wbs_p=docs%2Frequirements%2FWBS.md')
    expect(timeline?.href).toContain('repo=alpha')
    expect(timeline?.href).toContain('wbs_p=docs%2Frequirements%2FWBS.md')
  })

  it('returns unique command ids across groups', () => {
    const model = resolveStudioRibbon('/plan', '', 'flow', false)
    const ids = collectRibbonCommandIds(model)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('includes pack icon glyphs on work ribbon commands', () => {
    const model = resolveStudioRibbon('/plan', '', 'flow', false)
    const commands = model.groups.flatMap((g) => g.commands)
    expect(commands.find((c) => c.id === 'work.openToday')?.icon).toBe('▣')
    expect(commands.find((c) => c.id === 'work.openBoards')?.icon).toBe('▦')
    expect(commands.find((c) => c.id === 'work.openMatrix')?.icon).toBe('▦')
  })
})
