import type { RequirementRelease } from '../api/requirementActions'

const NOT_REQUESTED = 'A release has not been requested.'

const STATE_SENTENCE: Record<RequirementRelease['state'], string> = {
  requested: 'A release has been requested.',
  awaiting_reply: 'The release is waiting for a reply.',
  queued: 'The release is queued.',
  running: 'The release is running.',
  verifying: 'The release is being verified.',
  complete: 'The release is complete.',
  failed: 'The release failed.',
  rolled_back: 'The release was rolled back.',
}

function shown(value: string): string {
  return typeof value === 'string' && value !== '' ? value : '(none)'
}

export function ReleaseSection({ release }: { release?: RequirementRelease | null }) {
  return (
    <>
      <h3>Release</h3>
      {release == null ? (
        <p>{NOT_REQUESTED}</p>
      ) : (
        <>
          <p>{STATE_SENTENCE[release.state]}</p>
          <p>Run {shown(release.run_id)}</p>
          <p>Commit {shown(release.commit)}</p>
        </>
      )}
    </>
  )
}
