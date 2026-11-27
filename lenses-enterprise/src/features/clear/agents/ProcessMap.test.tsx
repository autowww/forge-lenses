import { render, screen, within } from '@testing-library/react'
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
    })
    expect(model).not.toHaveProperty('edges')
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
    expect(laneItems('People')).toEqual(['Define outcome'])
    expect(laneItems('Agents')).toEqual(['Draft plan'])
    expect(laneItems('Workcells')).toEqual(['Implement & run'])
    const text = document.body.textContent ?? ''
    expect(text).not.toContain('/secret')
    expect(text).not.toContain('request_path')
  })
})
