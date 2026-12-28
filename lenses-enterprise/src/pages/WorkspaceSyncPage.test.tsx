import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { WorkspaceSyncPage } from './WorkspaceSyncPage'

vi.mock('../api/http', () => ({
  apiGetJson: vi.fn(async (path: string) => {
    if (path.startsWith('/api/workspace-sync/scan')) {
      return { summary: { repo_count: 2, dirty_count: 1, ahead_count: 0, behind_count: 0 } }
    }
    return {}
  }),
  apiPostJson: vi.fn(),
}))

describe('WorkspaceSyncPage', () => {
  it('shows scan counts and a dry-run action without naming deploy scripts', async () => {
    render(<WorkspaceSyncPage />)
    expect(await screen.findByText(/Repos 2/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Start dry-run' })).toBeTruthy()
    expect(screen.queryByText(/deploy-websites/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Rollback' })).toBeDisabled()
  })
})
