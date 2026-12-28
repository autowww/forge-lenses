import { render } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { MarkdownBody } from './MarkdownBody'

const TEXT = ['# Top', '', '## Second', '', '### Third', '', '###### Sixth', '', 'Body text.'].join('\n')

function headingTags(container: HTMLElement): string[] {
  return [...container.querySelectorAll('h1, h2, h3, h4, h5, h6')].map(
    (heading) => `${heading.tagName.toLowerCase()}:${heading.textContent}`,
  )
}

function renderBody(topHeadingLevel?: 1 | 2 | 3 | 4 | 5 | 6) {
  return render(
    <MemoryRouter>
      <MarkdownBody text={TEXT} topHeadingLevel={topHeadingLevel} />
    </MemoryRouter>,
  )
}

describe('MarkdownBody headings', () => {
  it('renders headings at their own level by default', () => {
    const { container } = renderBody()
    expect(headingTags(container)).toEqual(['h1:Top', 'h2:Second', 'h3:Third', 'h6:Sixth'])
  })

  it('starts at the level it is given and shifts deeper headings with it', () => {
    const { container } = renderBody(4)
    expect(headingTags(container)).toEqual(['h4:Top', 'h5:Second', 'h6:Third', 'h6:Sixth'])
    expect(container.querySelector('h1')).toBeNull()
  })

  it('keeps the text of the body', () => {
    const { container } = renderBody(4)
    expect(container.textContent).toContain('Body text.')
  })
})
