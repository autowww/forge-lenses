# Studio command and route namespace

## Route ids (`sr.*`)

Stable route identity lives in [`studioRouteRegistry.ts`](../../lenses-enterprise/src/nav/studioRouteRegistry.ts) as `SR.*` constants (e.g. `sr.home.overview`, `sr.plan.default`, `sr.publish.environments`).

PDCA ingest maps each path to `srId`, pack route id, integration pattern, and ribbon mode in [`route-map.json`](route-map.json). Production ribbon code must consume this map (or `nav/studioRouteIdentity.ts` generated from it) — **do not** reuse pack route ids (`home.overview`, `work.plan`) as runtime route keys.

`/environments` is listed as `sr.publish.environments` in the ingest map; add the matching `SR` row in registry leaf **A01**.

## Command ids (verbs)

Ribbon and palette commands use **verb** namespaces, not `sr.*`:

| Prefix | Examples |
|--------|----------|
| `work.*` | `work.openPlan`, `work.openToday`, `work.openBoards`, `work.openTimeline`, `work.openMatrix`, `work.openWbs`, `work.openSpecBoard` |
| `projects.*` | `projects.setActive`, `projects.openDashboard`, `projects.openDocsHealth` |
| `publish.*` | `publish.openSites`, `publish.openDelivery`, `publish.openEnvironments` |
| `global.*` | `global.search`, `global.openCopilot`, `global.rescanWorkspace` |
| `fleet.*` | `fleet.probeSelected`, `fleet.openSettings` |

Commands declare scope: `global`, `section`, `route`, `selection`, `view`, `assist`. Work-scoped navigation must use [`mergePlanningScopeIntoTo`](../../lenses-enterprise/src/lib/planningClusterScope.ts) on Work pathnames only.

## Telemetry (`studio_*`)

Extend [`studioTelemetry.ts`](../../lenses-enterprise/src/telemetry/studioTelemetry.ts). Allowed event shapes:

| Event | Payload (no secrets) |
|-------|----------------------|
| `studio_route_opened` | `routeId` (`sr.*`), `entrySurface` (section, ribbon, palette, deep-link) |
| `studio_command_invoked` | `commandId` (verb), `surface` (ribbon, overflow, palette, page-header) |
| `studio_ribbon_collapsed` | `expanded: boolean`, `routeId` |
| `studio_aux_surface_opened` | `type` (copilot, details, evidence), `routeId` |

Never log prompts, tokens, credentials, or full workspace paths in telemetry.
