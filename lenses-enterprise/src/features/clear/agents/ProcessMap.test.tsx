import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ProcessMap } from './ProcessMap'
import { processOf } from '../api/processMap'

const QUEUE_ITEM = {
  key: 'alpha:M1E1',
  title: 'Capture the onboarding outcome',
  repo: 'alpha',
  epic_id: 'M1E1',
  retries: 0,
  failed: false,
  request_path: '/secret/result.json',
}

const KEPT_QUEUE_ITEM = {
  key: 'alpha:M1E1',
  title: 'Capture the onboarding outcome',
  repo: 'alpha',
  epic_id: 'M1E1',
  retries: 0,
  failed: false,
}

const ONBOARDING = {
  key: 'alpha:M1E1',
  title: 'Capture the onboarding outcome',
  repo: 'alpha',
  epic_id: 'M1E1',
  retries: 0,
  failed: false,
  request_path: '/secret/queue.json',
}

function onboardingModel(defineQueue: (typeof ONBOARDING)[], executeQueue: (typeof ONBOARDING)[]) {
  return {
    lanes: [{ id: 'people', label: 'People' }],
    nodes: [
      { id: 'define', label: 'Define outcome', lane: 'people', queue: defineQueue },
      { id: 'execute', label: 'Implement & run', lane: 'people', queue: executeQueue },
    ],
    edges: [{ from: 'define', to: 'execute', type: 'handoff' as const }],
  }
}

function queueRegion(): HTMLElement {
  return screen.getByRole('region', { name: 'Queue' })
}

function chooseTrace(label: string) {
  const select = screen.getByRole('combobox', { name: 'Trace' })
  if (!(select instanceof HTMLSelectElement)) throw new Error('expected Trace to be a select')
  const option = [...select.options].find((item) => item.text === label)
  if (!option) throw new Error(`no Trace option ${label}`)
  fireEvent.change(select, { target: { value: option.value } })
}

function laneItems(label: string): string[] {
  const heading = screen.getByRole('heading', { level: 3, name: label })
  const list = heading.nextElementSibling
  expect(list?.tagName).toBe('OL')
  return within(list as HTMLElement)
    .getAllByRole('listitem')
    .map((item) => item.textContent ?? '')
}

describe('ProcessMap', () => {
  it('test_process_of_keeps_lanes_nodes_and_queue_keys', () => {
    const model = processOf({
      lanes: [
        { id: 'people', label: 'People' },
        { id: 'agents', label: 'Agents' },
        { id: 'workcells', label: 'Workcells' },
      ],
      nodes: [
        {
          id: 'define',
          label: 'Define outcome',
          lane: 'people',
          queue: [QUEUE_ITEM],
        },
      ],
      edges: [],
      unlinked_runs: [{ request_path: '/secret/result.json' }],
    })

    expect(model).toEqual({
      lanes: [
        { id: 'people', label: 'People' },
        { id: 'agents', label: 'Agents' },
        { id: 'workcells', label: 'Workcells' },
      ],
      nodes: [
        {
          id: 'define',
          label: 'Define outcome',
          lane: 'people',
          queue: [KEPT_QUEUE_ITEM],
        },
      ],
      edges: [],
    })
    expect(model).not.toHaveProperty('unlinked_runs')
    expect(model.nodes[0]?.queue[0]).not.toHaveProperty('request_path')
  })

  it('test_process_of_drops_a_node_on_an_unknown_lane', () => {
    const model = processOf({
      lanes: [
        { id: 'people', label: 'People' },
        { id: 'agents', label: '' },
      ],
      nodes: [
        { id: 'define', label: 'Define outcome', lane: 'people', queue: [] },
        { id: 'rogue', label: 'Off map', lane: 'fleet', queue: [] },
      ],
    })

    expect(model.lanes).toEqual([{ id: 'people', label: 'People' }])
    expect(model.nodes.map((node) => node.id)).toEqual(['define'])
    expect(model.nodes.some((node) => node.lane === 'fleet')).toBe(false)
  })

  it('test_the_map_lists_each_lane_and_its_nodes', () => {
    render(
      <ProcessMap
        model={{
          lanes: [
            { id: 'people', label: 'People' },
            { id: 'agents', label: 'Agents' },
            { id: 'workcells', label: 'Workcells' },
          ],
          nodes: [
            {
              id: 'define',
              label: 'Define outcome',
              lane: 'people',
              queue: [QUEUE_ITEM],
            },
            { id: 'plan', label: 'Draft plan', lane: 'agents', queue: [] },
            { id: 'execute', label: 'Implement & run', lane: 'workcells', queue: [] },
          ],
          edges: [],
        }}
      />,
    )

    expect(screen.queryAllByRole('heading', { level: 1 })).toHaveLength(0)
    const titles = screen.getAllByRole('heading', { level: 2 })
    expect(titles).toHaveLength(1)
    expect(titles[0]).toHaveTextContent(/^Process$/)
    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'People',
      'Agents',
      'Workcells',
    ])
    expect(laneItems('People')).toEqual(['Define outcome Current'])
    expect(laneItems('Agents')).toEqual(['Draft plan Idle'])
    expect(laneItems('Workcells')).toEqual(['Implement & run Idle'])
    const text = document.body.textContent ?? ''
    expect(text).not.toContain('/secret')
    expect(text).not.toContain('request_path')
  })

  it('test_process_of_keeps_handoff_and_retry_edges', () => {
    const model = processOf({
      lanes: [{ id: 'people', label: 'People' }],
      nodes: [
        { id: 'define', label: 'Define', lane: 'people', queue: [] },
        { id: 'plan', label: 'Plan', lane: 'people', queue: [] },
        { id: 'verify', label: 'Verify', lane: 'people', queue: [] },
        { id: 'assign', label: 'Assign', lane: 'people', queue: [] },
      ],
      edges: [
        { from: 'define', to: 'plan', type: 'handoff', request_path: '/secret/edge.json' },
        { from: 'verify', to: 'assign', type: 'retry', label: 'Fix & retest' },
        { from: 'nope', to: 'plan', type: 'handoff' },
      ],
    })

    expect(model.edges).toEqual([
      { from: 'define', to: 'plan', type: 'handoff' },
      { from: 'verify', to: 'assign', type: 'retry', label: 'Fix & retest' },
    ])
    expect(model.edges?.[0]).not.toHaveProperty('request_path')
    expect(model.edges?.[0]).not.toHaveProperty('label')
    expect(model.edges?.[1]).toEqual({
      from: 'verify',
      to: 'assign',
      type: 'retry',
      label: 'Fix & retest',
    })
  })

  it('test_the_map_draws_the_retry_edge', () => {
    render(
      <ProcessMap
        model={{
          lanes: [{ id: 'people', label: 'People' }],
          nodes: [
            { id: 'define', label: 'Define', lane: 'people', queue: [] },
            { id: 'plan', label: 'Plan', lane: 'people', queue: [] },
            { id: 'verify', label: 'Verify', lane: 'people', queue: [] },
            { id: 'assign', label: 'Assign', lane: 'people', queue: [] },
          ],
          edges: [
            { from: 'define', to: 'plan', type: 'handoff' },
            { from: 'verify', to: 'assign', type: 'retry', label: 'Fix & retest' },
          ],
        }}
      />,
    )

    const svg = document.querySelector('svg[aria-label="Process edges"]')
    expect(svg).not.toBeNull()
    const lines = [...(svg?.querySelectorAll('line') ?? [])]
    const handoff = lines.find(
      (line) => line.getAttribute('data-from') === 'define' && line.getAttribute('data-to') === 'plan',
    )
    const retry = lines.find(
      (line) => line.getAttribute('data-from') === 'verify' && line.getAttribute('data-to') === 'assign',
    )
    expect(handoff).toBeTruthy()
    expect(handoff?.getAttribute('stroke-dasharray')).toBeNull()
    expect(retry?.getAttribute('stroke-dasharray')).toBe('4 4')
    const texts = [...(svg?.querySelectorAll('text') ?? [])]
    expect(texts).toHaveLength(1)
    expect(texts[0]?.textContent).toBe('Fix & retest')
    expect(document.body.textContent ?? '').not.toContain('/secret')
  })

  it('test_a_node_state_comes_from_its_queue', () => {
    render(
      <ProcessMap
        model={{
          lanes: [{ id: 'people', label: 'People' }],
          nodes: [
            {
              id: 'execute',
              label: 'Execute',
              lane: 'people',
              queue: [{ ...KEPT_QUEUE_ITEM, key: 'execute', failed: true }],
            },
            {
              id: 'assign',
              label: 'Assign',
              lane: 'people',
              queue: [{ ...KEPT_QUEUE_ITEM, key: 'assign', retries: 1, failed: false }],
            },
            {
              id: 'plan',
              label: 'Plan',
              lane: 'people',
              queue: [{ ...KEPT_QUEUE_ITEM, key: 'plan', retries: 0, failed: false }],
            },
            { id: 'define', label: 'Define', lane: 'people', queue: [] },
          ],
          edges: [],
        }}
      />,
    )

    expect(laneItems('People')).toEqual(['Execute Failed', 'Assign Retried', 'Plan Current', 'Define Idle'])
  })

  it('test_selecting_a_node_opens_its_queue', () => {
    render(<ProcessMap model={onboardingModel([ONBOARDING], [])} />)
    const define = screen.getByRole('button', { name: 'Define outcome' })
    expect(queueRegion()).toHaveTextContent(/^Select a step to see its queue\.$/)

    fireEvent.click(define)
    expect(queueRegion()).toHaveTextContent('Define outcome')
    expect(queueRegion()).toHaveTextContent('Capture the onboarding outcome alpha:M1E1')
    expect(queueRegion()).toHaveTextContent('Hands off to Implement & run.')
    expect(queueRegion()).not.toHaveTextContent('No requirements are at this step.')
    expect(define).toBePressed()
    const text = document.body.textContent ?? ''
    expect(text).not.toContain('/secret')
    expect(text).not.toContain('request_path')

    fireEvent.click(screen.getByRole('button', { name: 'Implement & run' }))
    expect(queueRegion()).toHaveTextContent('No requirements are at this step.')
    expect(queueRegion()).toHaveTextContent('This step has no handoff.')
    expect(queueRegion()).not.toHaveTextContent('Capture the onboarding outcome')
  })

  it('test_trace_follows_the_requirement', () => {
    const { rerender } = render(<ProcessMap model={onboardingModel([ONBOARDING], [])} />)
    chooseTrace('Capture the onboarding outcome')
    expect(queueRegion()).toHaveTextContent('Define outcome')
    expect(queueRegion()).toHaveTextContent('Capture the onboarding outcome alpha:M1E1')
    expect(screen.getByRole('button', { name: 'Define outcome' })).toBePressed()

    fireEvent.click(screen.getByRole('button', { name: 'Implement & run' }))
    expect(queueRegion()).toHaveTextContent('Define outcome')
    expect(queueRegion()).toHaveTextContent('Capture the onboarding outcome alpha:M1E1')

    rerender(<ProcessMap model={onboardingModel([], [ONBOARDING])} />)
    expect(queueRegion()).toHaveTextContent('Implement & run')
    expect(queueRegion()).toHaveTextContent('Capture the onboarding outcome alpha:M1E1')
    expect(queueRegion()).toHaveTextContent('This step has no handoff.')
    expect(screen.getByRole('button', { name: 'Implement & run' })).toBePressed()
    expect(screen.getByRole('button', { name: 'Define outcome' })).not.toBePressed()
  })

  it('test_a_missing_trace_is_not_on_the_map', () => {
    const { rerender } = render(<ProcessMap model={onboardingModel([ONBOARDING], [])} />)
    chooseTrace('Capture the onboarding outcome')
    rerender(<ProcessMap model={onboardingModel([], [])} />)
    expect(queueRegion()).toHaveTextContent(/^This requirement is not on the map\.$/)
    for (const button of screen.getAllByRole('button')) {
      expect(button).not.toBePressed()
    }
  })
})
