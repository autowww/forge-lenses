import { cleanup, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { releaseOf } from '../api/requirementActions'
import { installDialogStandIn } from '../ui/testing/dialogStandIn'
import { ReleaseSection } from './ReleaseSection'

installDialogStandIn()

describe('ReleaseSection', () => {
  it('test_a_release_has_not_been_requested', () => {
    render(<ReleaseSection release={null} />)

    expect(screen.getByText('A release has not been requested.')).toBeTruthy()
    expect(screen.queryByText(/Run /)).toBeNull()
  })

  it('test_a_requested_release_names_the_run', () => {
    render(<ReleaseSection release={{ state: 'requested', run_id: 'run-1', commit: 'abc' }} />)

    expect(screen.getByText('A release has been requested.')).toBeTruthy()
    expect(screen.getByText('Run run-1')).toBeTruthy()
    expect(screen.getByText('Commit abc')).toBeTruthy()
  })

  it('test_each_release_state_has_a_sentence', () => {
    const cases = [
      ['awaiting_reply', 'The release is waiting for a reply.'],
      ['queued', 'The release is queued.'],
      ['running', 'The release is running.'],
      ['verifying', 'The release is being verified.'],
      ['complete', 'The release is complete.'],
      ['failed', 'The release failed.'],
      ['rolled_back', 'The release was rolled back.'],
    ] as const

    for (const [state, sentence] of cases) {
      cleanup()
      render(<ReleaseSection release={{ state, run_id: 'run-1', commit: 'abc' }} />)
      expect(screen.getByText(sentence)).toBeTruthy()
    }
  })

  it('test_release_of_drops_anything_except_state_run_and_commit', () => {
    expect(
      releaseOf({
        state: 'requested',
        run_id: 'run-1',
        commit: 'abc',
        request_path: '/secret/result.json',
      }),
    ).toEqual({ state: 'requested', run_id: 'run-1', commit: 'abc' })
    expect(releaseOf({ state: 'Production', run_id: 'run-1', commit: 'abc' })).toBeNull()
    expect(releaseOf(null)).toBeNull()
  })
})
