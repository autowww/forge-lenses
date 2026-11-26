# ADR-020: Deploy orchestration pipeline (DEV/PROD, gates, migration)

## Status

Accepted — 2026-08-28

## Context

Forge Market Studio runs on Granite via Fleet app-gateways. Local thin-client Studio defaults to the production gateway, so development and rollout share one environment. Schema changes use a forward-only `migrate upgrade` with no plan, rehearsal, or rollback tier.

Lenses already has experimental CI/CD overlays (fixtures) and an orchestration graph with `environment`, `release`, `gate`, and `approval_request` entity kinds, but no execution path that ties them to Fleet rollouts.

## Decision

1. **Pipeline-as-code** — Each app ships `forge/delivery-pipeline.yaml` in its repo. Lenses discovers it during workspace scan and drives UI, gates, and promotion from that contract. Validated against `docs/schemas/delivery-pipeline.schema.json`.

2. **Split state of record** — Fleet reports live runtime truth (image digest, compose status, gateway health). Lenses stores releases, gate evidence, approvals, and migration plans in `.lenses-local/` (orchestration graph SQLite + JSON stores).

3. **Digest promotion** — DEV rollout builds and tags `forge-market-app:<git_sha12>`. PROD promotion redeploys the same digest (`FORGE_MARKET_SKIP_BUILD=1`) without rebuilding.

4. **Migration as prepared artifact** — Version-to-version plans are built from typed migration descriptors, rehearsed against a PROD-shaped restore, and executed as a tracked run (preflight → verified backup → expand → app swap → contract → postchecks). Rollback tiers are declared per release.

5. **Human promotion only** — PROD deploy requires explicit `confirm_human_approval` after all required gates pass. Server re-verifies gates and rehearsal freshness on submit.

6. **Feature flag** — `LENSES_EXPERIMENTAL_DEPLOY_ORCHESTRATION` defaults off until operators enable it.

## Consequences

- forge-fleet gains parameterized compose stacks and `GET /v1/admin/app-deployments/{id}`.
- forge-market gains migration descriptors, plan builder, rehearsal harness, and `/health` build identity fields.
- forge-lenses gains `lenses/deploy_orchestrator/` and Studio `/deploy` page with SVG pipeline diagram.
- Fleet bearer token remains all-powerful; approval gate lives in Lenses (documented limitation).

## References

- `forge-market/forge/delivery-pipeline.yaml`
- `docs/schemas/delivery-pipeline.schema.json`
- ADR-004 (orchestration graph), ADR-007 (CI/CD control tower)
