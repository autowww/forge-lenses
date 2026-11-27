import type { DualWiki, RequirementRun } from '../api/requirementActions'

const ARRIVES = 'Evidence arrives with the run.'
const ONLY_PASS = 'Evidence can be approved only for a run that passed.'
const NO_COMMIT = 'The run did not report a commit, so its evidence cannot be bound.'
const CAN_RECORD = 'This run can be recorded as evidence.'
const DOCS_STALE = 'Documentation is stale.'
const DOCS_CURRENT = 'Documentation is current.'

function shown(value: string): string {
  return typeof value === 'string' && value !== '' ? value : '(none)'
}

function evidenceLine(run: RequirementRun): string {
  if (run.verdict !== 'pass') return ONLY_PASS
  if (run.commit === '') return NO_COMMIT
  return CAN_RECORD
}

export function ReviewSection({ run, wiki }: { run: RequirementRun | null; wiki?: DualWiki | null }) {
  const stale = wiki?.stale === true
  const sides = Array.isArray(wiki?.sides) ? wiki.sides : []

  return (
    <>
      <h3>Evidence</h3>
      <p>{run === null ? ARRIVES : evidenceLine(run)}</p>
      {run !== null ? (
        <>
          <p>Verdict {shown(run.verdict)}</p>
          <p>Gate {shown(run.gate)}</p>
          <p>Commit {shown(run.commit)}</p>
        </>
      ) : null}
      <h3>Documentation</h3>
      <p>{stale ? DOCS_STALE : DOCS_CURRENT}</p>
      {sides.map((side, index) => (
        <p key={`${side.handbook_shell}-${index}`}>
          {side.handbook_shell} is {side.fresh ? 'current' : 'stale'}.
        </p>
      ))}
    </>
  )
}
