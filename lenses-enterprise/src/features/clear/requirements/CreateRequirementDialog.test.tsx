import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/requirementActions', () => ({
  draftRequirement: vi.fn(),
  createRequirement: vi.fn(),
}))

import { createRequirement, draftRequirement } from '../api/requirementActions'
import { installDialogStandIn } from '../ui/testing/dialogStandIn'
import { CreateRequirementDialog } from './CreateRequirementDialog'

installDialogStandIn()

const draftMock = vi.mocked(draftRequirement)
const createMock = vi.mocked(createRequirement)

const repos = [
  { name: 'forge-mlx', wbs_rel: 'forge-mlx/docs/requirements/WBS.md', profile: 'epic', dirty: false },
]

function renderDialog(onCreated = vi.fn()) {
  render(<CreateRequirementDialog open repos={repos} onClose={vi.fn()} onCreated={onCreated} />)
  return onCreated
}

beforeEach(() => {
  draftMock.mockReset()
  createMock.mockReset()
})

describe('CreateRequirementDialog', () => {
  it('test_astra_fills_the_outcome_and_the_criteria', async () => {
    draftMock.mockResolvedValue({
      status: 200,
      body: {
        ok: true,
        outcome: 'A person can open the analytics page.',
        criteria: ['The page names the model.', 'The page shows the latest run.'],
      },
    })
    renderDialog()

    fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), {
      target: { value: 'Building Analytics Page' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Draft with Astra' }))

    expect(await screen.findByDisplayValue('A person can open the analytics page.')).toBeTruthy()
    expect(screen.getByDisplayValue('The page names the model.')).toBeTruthy()
    expect(screen.getByDisplayValue('The page shows the latest run.')).toBeTruthy()
    expect(draftMock).toHaveBeenCalledWith({ repo: 'forge-mlx', title: 'Building Analytics Page' })
    expect(createMock).not.toHaveBeenCalled()
  })

  it('test_a_failed_draft_leaves_the_fields_empty', async () => {
    draftMock.mockResolvedValue({
      status: 200,
      body: { ok: false, error: 'draft_not_returned', detail: 'The draft was not returned.' },
    })
    renderDialog()
    fireEvent.change(screen.getByRole('textbox', { name: 'Outcome' }), {
      target: { value: 'Already typed.' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), {
      target: { value: 'Building Analytics Page' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Draft with Astra' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('The draft was not returned.')
    expect(screen.getByRole('textbox', { name: 'Outcome' })).toHaveValue('')
    expect(createMock).not.toHaveBeenCalled()
  })

  it('test_create_posts_only_after_confirm', async () => {
    createMock.mockResolvedValue({ status: 200, body: { ok: true, key: 'forge-mlx:M9E6' } })
    const onCreated = renderDialog()

    fireEvent.change(screen.getByRole('textbox', { name: 'Title' }), {
      target: { value: 'Building Analytics Page' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'Outcome' }), {
      target: { value: 'A person can open the analytics page.' },
    })
    fireEvent.change(screen.getByRole('textbox', { name: 'Criterion 1' }), {
      target: { value: 'The page names the model.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create requirement' }))

    expect(createMock).not.toHaveBeenCalled()
    const confirm = screen.getByRole('dialog', { name: 'Create requirement' })
    expect(confirm).toHaveTextContent('This adds Building Analytics Page to forge-mlx.')

    fireEvent.click(within(confirm).getByRole('button', { name: 'Cancel' }))
    expect(createMock).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Create requirement' }))
    fireEvent.click(screen.getByRole('button', { name: 'Add the requirement' }))

    await waitFor(() => {
      expect(createMock).toHaveBeenCalledTimes(1)
    })
    expect(createMock.mock.calls[0]?.[0]).toEqual({
      repo: 'forge-mlx',
      title: 'Building Analytics Page',
      outcome: 'A person can open the analytics page.',
      criteria: ['The page names the model.'],
    })
    expect(onCreated).toHaveBeenCalledTimes(1)
  })
})
