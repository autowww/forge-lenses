import { describe, expect, it } from 'vitest'
import { buildEnvironmentCards } from './environmentTopologyModel'

describe('buildEnvironmentCards', () => {
  it('builds gateway, app, and postgres nodes from telemetry', () => {
    const cards = buildEnvironmentCards(
      [
        {
          id: 'forge-market-studio--dev',
          app_id: 'forge-market-studio',
          env_id: 'dev',
          state: 'ready',
          gateway_slug: 'market-studio-dev',
          template_id: 'forge_market_studio',
          ports: { app: 19793, postgres: 15433 },
        },
      ],
      [
        {
          id: 'forge-market-studio--dev',
          env_id: 'dev',
          containers_running: 2,
          containers_total: 2,
          services: [
            { name: 'market-app', state: 'running', health: 'healthy' },
            { name: 'postgres', state: 'running', health: null },
          ],
        },
      ],
      [{ id: 'forge_market_studio', app_id: 'forge-market-studio', title: 'Forge Market Studio' }],
    )
    expect(cards).toHaveLength(1)
    expect(cards[0].services.map((s) => s.kind)).toEqual(['gateway', 'app', 'postgres'])
    expect(cards[0].services[1].health).toBe('healthy')
  })
})
