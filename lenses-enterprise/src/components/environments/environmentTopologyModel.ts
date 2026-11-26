/** Build topology graph models from Fleet environment + telemetry payloads. */

export type EnvironmentRow = {
  id: string
  app_id: string
  env_id: string
  state: string
  label?: string
  gateway_slug?: string
  template_id?: string
  ports?: Record<string, number>
  deployment?: { digest?: string; schema_head?: string; ok?: boolean }
}

export type TelemetryRow = {
  id: string
  env_id?: string
  label?: string
  state?: string
  containers_total?: number
  containers_running?: number
  services?: Array<{ name?: string | null; state?: string | null; health?: string | null }>
  gateway_slug?: string
  ports?: Record<string, number>
  template_id?: string
  compose_ok?: boolean
  compose_error?: string | null
  postgres?: {
    container?: string
    cpu_pct?: number
    mem_pct?: number
    pids?: number
    state?: string
  }
}

export type TemplateRow = {
  id: string
  app_id: string
  title: string
  app_service_name?: string
  postgres_service_name?: string
}

export type TopologyServiceNode = {
  id: string
  label: string
  kind: 'gateway' | 'app' | 'postgres' | 'service'
  state: string
  health?: string | null
  description: string
  port?: number
  metrics?: string
}

export type TopologyEnvironmentCard = {
  id: string
  appId: string
  envId: string
  title: string
  subtitle: string
  state: string
  running: number
  total: number
  gatewaySlug?: string
  services: TopologyServiceNode[]
}

const SERVICE_COPY: Record<string, string> = {
  gateway: 'Fleet gateway route — TLS termination and bearer injection for the app upstream.',
  app: 'Application container — Studio server, workers, and product APIs.',
  postgres: 'PostgreSQL — persistent state, migrations, and backups for this stack.',
  service: 'Compose service — inspect state and health from Fleet telemetry.',
}

function serviceState(raw: string | null | undefined): string {
  const s = String(raw || 'unknown').toLowerCase()
  if (!s) return 'unknown'
  return s
}

function serviceDescription(kind: TopologyServiceNode['kind'], name: string): string {
  if (kind === 'gateway') return SERVICE_COPY.gateway
  if (kind === 'app') return SERVICE_COPY.app
  if (kind === 'postgres') return SERVICE_COPY.postgres
  return `${SERVICE_COPY.service} (${name})`
}

function findService(
  services: TelemetryRow['services'],
  needle: string,
): { name?: string | null; state?: string | null; health?: string | null } | undefined {
  const n = needle.toLowerCase()
  return (services ?? []).find((s) => {
    const name = String(s.name || '').toLowerCase()
    return name === n || name.includes(n)
  })
}

export function buildEnvironmentCards(
  environments: EnvironmentRow[],
  telemetry: TelemetryRow[],
  templates: TemplateRow[],
): TopologyEnvironmentCard[] {
  const telById = new Map(telemetry.map((t) => [t.id, t]))
  const tplById = new Map(templates.map((t) => [t.id, t]))

  return environments.map((env) => {
    const tel = telById.get(env.id)
    const tpl = tplById.get(env.template_id || tel?.template_id || '')
    const appSvc = tpl?.app_service_name || 'market-app'
    const pgSvc = tpl?.postgres_service_name || 'postgres'
    const services = tel?.services ?? []
    const gatewaySlug = env.gateway_slug || tel?.gateway_slug
    const ports = env.ports || tel?.ports || {}

    const nodes: TopologyServiceNode[] = []
    if (gatewaySlug) {
      nodes.push({
        id: `${env.id}:gateway`,
        label: gatewaySlug,
        kind: 'gateway',
        state: env.state === 'ready' || env.state === 'running' ? 'running' : env.state,
        description: serviceDescription('gateway', gatewaySlug),
        port: ports.app,
      })
    }
    const appRow = findService(services, appSvc)
    nodes.push({
      id: `${env.id}:app`,
      label: appSvc,
      kind: 'app',
      state: serviceState(appRow?.state || env.state),
      health: appRow?.health,
      description: serviceDescription('app', appSvc),
      port: ports.app,
    })
    const pgRow = findService(services, pgSvc)
    const pgTel = tel?.postgres
    nodes.push({
      id: `${env.id}:postgres`,
      label: pgSvc,
      kind: 'postgres',
      state: serviceState(pgRow?.state || pgTel?.state || env.state),
      health: pgRow?.health,
      description: serviceDescription('postgres', pgSvc),
      port: ports.postgres,
      metrics:
        pgTel?.cpu_pct != null || pgTel?.mem_pct != null
          ? `CPU ${pgTel?.cpu_pct ?? '—'}% · mem ${pgTel?.mem_pct ?? '—'}%`
          : undefined,
    })
    for (const row of services) {
      const name = String(row.name || '').trim()
      if (!name) continue
      const lower = name.toLowerCase()
      if (lower.includes(appSvc) || lower.includes(pgSvc) || lower.includes('gateway')) continue
      nodes.push({
        id: `${env.id}:svc:${name}`,
        label: name,
        kind: 'service',
        state: serviceState(row.state),
        health: row.health,
        description: serviceDescription('service', name),
      })
    }

    const running = tel?.containers_running ?? nodes.filter((n) => n.state === 'running').length
    const total = tel?.containers_total ?? nodes.length
    const title = env.label || tel?.label || env.env_id
    const templateTitle = tpl?.title

    return {
      id: env.id,
      appId: env.app_id,
      envId: env.env_id,
      title,
      subtitle: templateTitle ? `${templateTitle} · ${env.app_id}` : env.app_id,
      state: tel?.state || env.state,
      running,
      total,
      gatewaySlug,
      services: nodes,
    }
  })
}

export type SavedPositions = Record<string, { x: number; y: number }>

export const POSITIONS_STORAGE_KEY = 'lenses.studio.envTopology.positions.v1'

export function loadSavedPositions(): SavedPositions {
  try {
    const raw = localStorage.getItem(POSITIONS_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as SavedPositions
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function savePositions(positions: SavedPositions): void {
  try {
    localStorage.setItem(POSITIONS_STORAGE_KEY, JSON.stringify(positions))
  } catch {
    /* ignore quota */
  }
}

export function defaultCardPosition(index: number): { x: number; y: number } {
  const col = index % 3
  const row = Math.floor(index / 3)
  return { x: 32 + col * 300, y: 32 + row * 220 }
}
