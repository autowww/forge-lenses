import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchRequirements } from '../api/requirements'
import { ReposPage } from './ReposPage'

const testDir = dirname(fileURLToPath(import.meta.url))

vi.mock('../api/requirements', () => ({
  fetchRequirements: vi.fn(),
}))

const fetchRequirementsMock = vi.mocked(fetchRequirements)

const DIRTY_SENTENCE = 'The repository has uncommitted changes.'

const betaAndAlpha = {
  repos: [
    { name: 'beta', dirty: true, wbs_rel: 'beta/docs/requirements/WBS.md', profile: 'default' },
    { name: 'alpha', dirty: false, wbs_rel: 'alpha/docs/requirements/WBS.md', profile: 'default' },
  ],
  requirements: [],
}

function renderPage() {
  return render(
    <MemoryRouter>
      <ReposPage />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  fetchRequirementsMock.mockReset()
})

describe('ReposPage', () => {
  it('test_a_dirty_repository_is_flagged', async () => {
    fetchRequirementsMock.mockResolvedValue(betaAndAlpha as never)

    renderPage()

    const beta = await screen.findByRole('link', { name: 'beta' })
    expect(beta).toHaveAttribute('href', '/repos/beta')
    expect(screen.getAllByText(DIRTY_SENTENCE)).toHaveLength(1)

    const alpha = screen.getByRole('link', { name: 'alpha' })
    expect(alpha.closest('li')?.textContent ?? '').not.toContain(DIRTY_SENTENCE)
    expect(screen.getAllByText('Open 0')).toHaveLength(2)
    expect(document.body.textContent ?? '').not.toContain('WBS.md')
  })

  it('test_a_clean_repository_is_not_flagged', async () => {
    fetchRequirementsMock.mockResolvedValue({
      repos: [{ name: 'alpha', dirty: false }],
      requirements: [],
    } as never)

    renderPage()

    await screen.findByRole('link', { name: 'alpha' })
    expect(screen.queryByText(DIRTY_SENTENCE)).toBeNull()
  })

  it('test_the_page_says_when_the_list_is_loading', () => {
    fetchRequirementsMock.mockReturnValue(new Promise(() => {}) as never)

    renderPage()

    expect(screen.getByText('Loading repositories')).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
  })

  it('test_the_page_says_when_the_list_fails', async () => {
    fetchRequirementsMock.mockRejectedValue(new Error('offline'))

    renderPage()

    expect(await screen.findByText('The repositories could not be loaded.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy()
  })

  it('test_the_repos_route_uses_this_page_when_the_flag_is_on', () => {
    const source = readFileSync(join(testDir, '../../../App.tsx'), 'utf-8')
    expect(source).toMatch(
      /<Route\s+path="repos"\s+element=\{lensesClearUiEnabled\(\) \? <ReposPage \/> : <ProjectsPage \/>\} \/>/,
    )
  })
})
