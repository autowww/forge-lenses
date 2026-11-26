# Delivery Pipeline (DEV/PROD)

Forge Lenses can orchestrate environment promotion for apps that ship `forge/delivery-pipeline.yaml`.

## First consumer: Forge Market Studio

| Environment | Gateway slug | Loopback port |
|-------------|--------------|---------------|
| DEV | `market-studio-dev` | 19793 |
| PROD | `market-studio` | 19792 |

Local Market Studio defaults to the **DEV** gateway (`FORGE_MARKET_REMOTE_API`).

## Enable

```bash
export LENSES_EXPERIMENTAL_DEPLOY_ORCHESTRATION=1
export VITE_EXPERIMENTAL_DEPLOY_ORCHESTRATION=1
```

Open Studio → **Publish** → **Delivery pipeline** (`/studio/deploy`).

## Workflow

1. **Deploy to DEV** — builds `forge-market-app:<git_sha12>`, runs on Granite DEV stack.
2. **Gates** — health, schema head, digest binding, rehearsal, pytest, manual review.
3. **Promote to PROD** — human click; server re-verifies gates; Fleet redeploys the **same digest** without rebuild.
4. **Migration** — version-to-version plan rehearsed on PROD-shaped data before promotion.

## Contract

Pipeline definition: `forge-market/forge/delivery-pipeline.yaml`  
JSON Schema: `docs/schemas/delivery-pipeline.schema.json`  
ADR: `docs/adr-020-deploy-orchestration-pipeline.md`
