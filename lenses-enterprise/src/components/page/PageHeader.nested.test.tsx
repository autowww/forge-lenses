import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { NestedPageContext } from './nestedPageContext'
import { PageHeader } from './PageHeader'

describe('PageHeader inside a host page', () => {
  it('is the h1 on its own', () => {
    render(
      <MemoryRouter>
        <PageHeader title="Environments" />
      </MemoryRouter>,
    )
    const heading = screen.getByRole('heading', { level: 1, name: 'Environments' })
    expect(heading).toHaveAttribute('id', 'le-page-title')
    expect(screen.getByRole('region', { name: 'Environments' })).toBeTruthy()
  })

  it('is a section heading with its own id when the host already has the title', () => {
    render(
      <MemoryRouter>
        <PageHeader title="Ship" />
        <NestedPageContext value={true}>
          <PageHeader title="Environments" />
        </NestedPageContext>
      </MemoryRouter>,
    )
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    const host = screen.getByRole('heading', { level: 1, name: 'Ship' })
    const embedded = screen.getByRole('heading', { level: 2, name: 'Environments' })
    expect(embedded.id).not.toBe('')
    expect(embedded.id).not.toBe(host.id)
    expect(document.querySelectorAll('#le-page-title')).toHaveLength(1)
    expect(screen.getByRole('region', { name: 'Environments' })).toBeTruthy()
  })

  it('keeps an explicit title id when nested', () => {
    render(
      <MemoryRouter>
        <NestedPageContext value={true}>
          <PageHeader title="Pipeline" titleId="pipeline-title" />
        </NestedPageContext>
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { level: 2, name: 'Pipeline' })).toHaveAttribute('id', 'pipeline-title')
  })
})
