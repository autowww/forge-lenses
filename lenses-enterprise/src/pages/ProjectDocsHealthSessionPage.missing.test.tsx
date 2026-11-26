import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { ProjectDocsHealthSessionPage } from './ProjectDocsHealthSessionPage'

vi.mock('../api/docsHealth', () => ({
  getProjectDocsHealth: vi.fn(() => Promise.resolve(null)),
  postProjectDocsHealth: vi.fn(() => Promise.resolve({ ok: false, error: 'session_not_found' })),
  postDocsHealthSessionReply: vi.fn(),
  postDocsHealthSessionResume: vi.fn(),
}))
vi.mock('../context/DocsHealthLiveContext', () => ({ useDocsHealthLive: () => null }))
vi.mock('../context/WorkspaceContext', () => ({ useWorkspace: () => ({ state: { children: [] } }) }))
vi.mock('../context/LensesCopilotPageScopeContext', () => ({
  useSetLensesCopilotPageScope: () => () => undefined,
}))
vi.mock('../hooks/useDocsHealthSessionStream', () => ({ useDocsHealthSessionStream: () => false }))
vi.mock('../components/docs-health/DocsHealthProjectContextBanner', () => ({
  DocsHealthProjectContextBanner: () => null,
}))
vi.mock('../components/docs-health/DocsHealthSessionPage', () => ({
  DocsHealthSessionPage: () => <p>session-console</p>,
}))
vi.mock('../components/projects', () => ({ ProjectLocalNav: () => null }))

describe('ProjectDocsHealthSessionPage with a session that does not exist', () => {
  it('shows the not-available panel instead of unmounting the application', async () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    render(
      <MemoryRouter initialEntries={['/projects/alpha/docs-health/session/s1']}>
        <Routes>
          <Route path="projects/:name/docs-health/session/:sessionId" element={<ProjectDocsHealthSessionPage />} />
        </Routes>
      </MemoryRouter>,
    )
    // First render has no error yet and shows the console; the failed load then switches to the panel.
    expect(await screen.findByText('Session not available')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Back to Docs health' })).toHaveAttribute(
      'href',
      '/projects/alpha/docs-health',
    )
    const hookErrors = errors.mock.calls.filter((call) => /hooks/i.test(String(call[0])))
    expect(hookErrors).toEqual([])
    errors.mockRestore()
  })
})
