import { Link } from 'react-router-dom'
import { ApiError, deployConflictJobId } from '../../api/http'
import { StatePanel } from '../page'

type Props = {
  error: unknown
  environment?: string
}

export function RolloutConflictNotice({ error, environment }: Props) {
  if (!(error instanceof ApiError) || error.status !== 409) return null
  const jobId = deployConflictJobId(error)
  return (
    <StatePanel
      variant="unavailable"
      title="Rollout already in progress"
      description={
        <>
          {environment ? `Environment ${environment}: ` : ''}
          {error.message}
          {jobId ? (
            <>
              {' '}
              <Link to={`../rollouts/${encodeURIComponent(jobId)}`}>View active rollout</Link>
            </>
          ) : null}
        </>
      }
    />
  )
}
