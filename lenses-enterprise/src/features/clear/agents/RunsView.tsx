import { useState } from 'react'
import type { UnlinkedRun } from '../api/processMap'
import { postRequirementAction } from '../api/requirementActions'
import { Button } from '../ui/Button'
import { Dialog } from '../ui/Dialog'

export type RunRequirement = {
  key: string
  title: string
}

function byKey(left: RunRequirement, right: RunRequirement): number {
  if (left.key < right.key) return -1
  if (left.key > right.key) return 1
  return 0
}

function optionLabel(item: RunRequirement): string {
  return item.title !== '' ? item.title : item.key
}

function shownRun(run: UnlinkedRun): string {
  return [run.run_slug, run.run_id, run.verdict, run.repo].filter((part) => part !== '').join(' ')
}

function linkSucceeded(status: number, body: unknown): boolean {
  return (
    status === 200 &&
    typeof body === 'object' &&
    body !== null &&
    !Array.isArray(body) &&
    (body as { ok?: unknown }).ok === true
  )
}

export function RunsView({
  runs,
  requirements,
  onLinked,
}: {
  runs: UnlinkedRun[]
  requirements: RunRequirement[]
  onLinked?: () => void
}) {
  const [linking, setLinking] = useState<UnlinkedRun | null>(null)
  const [selectedKey, setSelectedKey] = useState('')
  const sorted = [...requirements].sort(byKey)

  function openRun(run: UnlinkedRun) {
    setSelectedKey(sorted[0]?.key ?? '')
    setLinking(run)
  }

  function closeLink() {
    setLinking(null)
  }

  function confirmLink() {
    if (linking === null || selectedKey === '') return
    const key = selectedKey
    const runSlug = linking.run_slug
    void postRequirementAction(key, 'runs/link', { run_slug: runSlug }).then((result) => {
      if (!linkSucceeded(result.status, result.body)) return
      setLinking(null)
      onLinked?.()
    })
  }

  return (
    <section>
      <h2>Runs</h2>
      {runs.length === 0 ? (
        <p>No unlinked runs.</p>
      ) : (
        <ul>
          {runs.map((run) => (
            <li key={run.run_slug}>
              {shownRun(run)}{' '}
              <Button type="button" onClick={() => openRun(run)}>
                Link {run.run_slug}
              </Button>
            </li>
          ))}
        </ul>
      )}
      <Dialog
        open={linking !== null}
        onClose={closeLink}
        title="Link this run"
        description={linking === null ? undefined : `Link ${linking.run_slug} to a requirement.`}
        footer={
          <>
            <Button type="button" onClick={closeLink}>
              Cancel
            </Button>
            <Button type="button" variant="primary" disabled={requirements.length === 0} onClick={confirmLink}>
              Link run
            </Button>
          </>
        }
      >
        <label>
          <span>Requirement</span>
          <select value={selectedKey} onChange={(event) => setSelectedKey(event.target.value)}>
            {sorted.map((item) => (
              <option key={item.key} value={item.key}>
                {optionLabel(item)}
              </option>
            ))}
          </select>
        </label>
        {requirements.length === 0 ? <p>No requirement is available to link.</p> : null}
      </Dialog>
    </section>
  )
}
