import { useId, useState, type FormEvent } from 'react'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'

const NO_OUTCOME = 'This requirement has no outcome yet.'
const NO_CRITERIA = 'This requirement has no acceptance criteria on its record.'
const ASK_UNAVAILABLE = 'Ask is not available for this requirement yet.'

const CRITERIA_HEADER = new Set(['## Acceptance criteria', 'Acceptance criteria:'])

function splitOutcome(outcome: string): { prose: string; criteria: string[] } {
  const lines = outcome.split('\n')
  const header = lines.findIndex((line) => CRITERIA_HEADER.has(line.trim()))
  if (header < 0) return { prose: outcome.trim(), criteria: [] }

  let index = header + 1
  while (index < lines.length && lines[index].trim() === '') index += 1

  const criteria: string[] = []
  while (index < lines.length) {
    const line = lines[index]
    if (line.trim() === '' || line.trimStart().startsWith('#')) break
    const item = line.trimStart()
    if (!item.startsWith('- ')) break
    criteria.push(item.slice(2).trim())
    index += 1
  }

  const prose = lines.slice(0, header).concat(lines.slice(index)).join('\n').trim()
  return { prose, criteria }
}

export function DefineSection({ outcome }: { outcome: string }) {
  const text = typeof outcome === 'string' ? outcome : ''
  const { prose, criteria } = splitOutcome(text)
  const questionId = useId()
  const [open, setOpen] = useState(false)
  const [question, setQuestion] = useState('')
  const [unavailable, setUnavailable] = useState(false)

  function closeAsk() {
    setOpen(false)
    setQuestion('')
    setUnavailable(false)
  }

  function submitQuestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setUnavailable(true)
  }

  return (
    <>
      <h3>Outcome</h3>
      <p>{prose === '' ? NO_OUTCOME : prose}</p>
      <h3>Done when</h3>
      {criteria.length === 0 ? (
        <p>{NO_CRITERIA}</p>
      ) : (
        <ul className="lc-criteria">
          {criteria.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      )}
      <Button type="button" onClick={() => setOpen(true)}>
        Ask about this requirement
      </Button>
      <Dialog open={open} onClose={closeAsk} title="Ask about this requirement">
        {unavailable ? (
          <p role="alert">{ASK_UNAVAILABLE}</p>
        ) : (
          <form onSubmit={submitQuestion}>
            <label htmlFor={questionId}>Question</label>
            <textarea
              id={questionId}
              required
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
            />
            <Button type="submit">Ask</Button>
          </form>
        )}
      </Dialog>
    </>
  )
}
