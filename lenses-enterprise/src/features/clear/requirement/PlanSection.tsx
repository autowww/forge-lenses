const NO_PLAN = 'No plan yet.'
const NOT_READY = 'The plan is not ready to approve yet.'
const NO_TEXT = 'This requirement has no plan text on its record.'
const CHECKS_PASSED = 'The plan checks passed.'
const CHECKS_FAILED = 'The plan checks did not pass.'

function plainText(value: string): string {
  return typeof value === 'string' ? value : ''
}

function revisionText(value: string): string {
  return typeof value === 'string' && value !== '' ? value : '(none)'
}

export function PlanSection({
  state,
  spec,
  validateOk,
  validateSummary,
  requirementRevision,
  planRevision,
}: {
  state: string
  spec: string
  validateOk: boolean
  validateSummary: string
  requirementRevision: string
  planRevision: string
}) {
  const text = plainText(spec)
  const summary = plainText(validateSummary)
  const empty =
    state === 'draft' ? NO_PLAN : state === 'planning' ? NOT_READY : NO_TEXT

  return (
    <>
      {text === '' ? (
        <p>{empty}</p>
      ) : (
        <>
          <h3>What the plan covers</h3>
          <p>{text}</p>
        </>
      )}
      <h3>Plan check</h3>
      <p>{validateOk === true ? CHECKS_PASSED : CHECKS_FAILED}</p>
      {summary !== '' ? <p>{summary}</p> : null}
      <h3>This approval binds</h3>
      <p>Requirement {revisionText(requirementRevision)}</p>
      <p>Plan {revisionText(planRevision)}</p>
    </>
  )
}
