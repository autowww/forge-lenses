import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fetchRequirements, requirementPath } from '../api/requirements'
import { installDialogStandIn } from '../ui/testing/dialogStandIn'
import { RepoDetailPage } from './RepoDetailPage'

installDialogStandIn()

const testDir = dirname(fileURLToPath(import.meta.url))

vi.mock('../api/requirements', async () => {
  const actual = await vi.importActual<typeof import('../api/requirements')>('../api/requirements')
  return {
    ...actual,
    fetchRequirements: vi.fn(),
  }
})

const fetchRequirementsMock = vi.mocked(fetchRequirements)

const DIRTY_SENTENCE = 'The repository has uncommitted changes.'
const CLEAN_SENTENCE = 'The working tree is clean.'
const DIALOG_DESCRIPTION = 'Review the working tree in the repository before starting another run.'

function renderAt(entry: string) {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <Routes>
        <Route path="/repos/:name" element={<RepoDetailPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

beforeEach(() => {
  fetchRequirementsMock.mockReset()
})

describe('RepoDetailPage', () => {
  it('test_a_dirty_repository_opens_its_dialog', async () => {
    fetchRequirementsMock.mockResolvedValue({
      repos: [{ name: 'beta', dirty: true, wbs_rel: 'beta/docs/requirements/WBS.md' }],
      requirements: [{ key: 'beta:M1E1', repo: 'beta', title: 'Note the gap', state: 'define' }],
    } as never)

    renderAt('/repos/beta')

    expect(await screen.findByRole('heading', { level: 1, name: 'beta' })).toBeTruthy()
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByText(DIRTY_SENTENCE)).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Repos' })).toHaveAttribute('href', '/repos')
    expect(screen.getByRole('heading', { level: 2, name: 'Requirements' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Note the gap' })).toHaveAttribute(
      'href',
      requirementPath('beta:M1E1'),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Review changes' }))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Uncommitted changes' })).toBeTruthy()
    expect(within(dialog).getByText(DIALOG_DESCRIPTION)).toBeTruthy()
    expect(dialog.textContent ?? '').not.toContain('WBS.md')
    expect(dialog.textContent ?? '').not.toContain('SavedViews')

    const footer = dialog.querySelector('.lc-dialog__footer')
    if (!(footer instanceof HTMLElement)) throw new Error('missing dialog footer')
    fireEvent.click(within(footer).getByRole('button', { name: 'Close' }))

    expect(screen.queryByRole('heading', { name: 'Uncommitted changes' })).toBeNull()
    expect(fetchRequirementsMock).toHaveBeenCalledTimes(1)
    const pageSource = readFileSync(join(testDir, 'RepoDetailPage.tsx'), 'utf8')
    expect(pageSource).not.toMatch(/postRequirementAction|apiPostJson|\bfetch\s*\(/)
  })

  it('test_a_clean_repository_has_no_review_button', async () => {
    fetchRequirementsMock.mockResolvedValue({
      repos: [{ name: 'alpha', dirty: false }],
      requirements: [],
    } as never)

    renderAt('/repos/alpha')

    expect(await screen.findByRole('heading', { level: 1, name: 'alpha' })).toBeTruthy()
    expect(screen.getByText(CLEAN_SENTENCE)).toBeTruthy()
    expect(screen.getByText('No requirements.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Review changes' })).toBeNull()
  })

  it('test_an_unknown_repository_is_not_found', async () => {
    fetchRequirementsMock.mockResolvedValue({
      repos: [{ name: 'alpha', dirty: false }],
      requirements: [],
    } as never)

    renderAt('/repos/gamma')

    expect(await screen.findByRole('heading', { level: 1, name: 'Repository not found' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Repos' })).toHaveAttribute('href', '/repos')
    expect(document.querySelector('dialog')).toBeNull()
  })

  it('test_the_repo_route_uses_this_page_when_the_flag_is_on', () => {
    const source = readFileSync(join(testDir, '../../../App.tsx'), 'utf8')
    expect(source).toMatch(
      /<Route\s+path="repos\/:name"\s+element=\{lensesClearUiEnabled\(\) \? <RepoDetailPage \/> : <ProjectDetailPage \/>\} \/>/,
    )
  })
})
