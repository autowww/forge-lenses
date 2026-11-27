import type { RequirementRun } from '../api/requirementActions'
import { Button } from '../ui/Button'

const NOT_STARTED = 'The work has not started yet.'
const READ_ONLY = 'You have read-only access to this repository.'

function shown(value: string): string {
  return typeof value === 'string' && value !== '' ? value : '(none)'
}

function isHttpLink(value: string): boolean {
  if (typeof value !== 'string') return false
  if (!(value.startsWith('https://') || value.startsWith('http://'))) return false
  return !/\s/.test(value)
}

export function BuildSection({
  run,
  elementUrl,
  canMutate,
  posting,
  onHandoff,
}: {
  run: RequirementRun | null
  elementUrl: string
  canMutate: boolean
  posting: boolean
  onHandoff: (kind: 'prepared' | 'copied') => void
}) {
  if (run === null) {
    return <p>{NOT_STARTED}</p>
  }

  const url = typeof elementUrl === 'string' ? elementUrl : ''
  const locked = posting || canMutate === false

  return (
    <>
      <h3>Run</h3>
      <p>Run {shown(run.run_id)}</p>
      <p>Verdict {shown(run.verdict)}</p>
      <p>Gate {shown(run.gate)}</p>
      <p>Commit {shown(run.commit)}</p>
      <h3>Element</h3>
      {isHttpLink(url) ? (
        <a href={url} target="_blank" rel="noopener noreferrer">
          Open in Element
        </a>
      ) : null}
      <Button disabled={locked} onClick={() => onHandoff('prepared')}>
        Prepare reply
      </Button>
      <Button disabled={locked} onClick={() => onHandoff('copied')}>
        Copy reply
      </Button>
      {canMutate === false ? <p>{READ_ONLY}</p> : null}
    </>
  )
}
