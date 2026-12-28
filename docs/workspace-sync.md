---
nav_title: Workspace sync
public_publish: true
audience: public
product_area: studio
tier: '201'
handbook_area: studio
learning_level: '201'
section: tutorials-201
status: shipped
description: Workspace Sync — YAML-driven git and deploy cleanup with progress and rollback.
page_type: tutorial
---

# Workspace Sync

Workspace Sync is the Lenses control plane for a gated git and deploy cleanup.

## What the operator sees

- Studio: `/studio/workspace-sync`
- Classic: `/workspace-sync`
- Progress, current step, log tail, fault summary, and rollback come from the run YAML.

## YAML catalogs

Product defaults live in `lenses/workspace_sync/catalog/`:

- `schema.yaml` — allowed kinds, runners, and required keys
- `procedures.yaml` — named steps, runners, checkpoints, and reverse procedures
- `campaigns.yaml` — ordered campaigns

Workspace overlay (gitignored):

- `<workspace>/lenses-workspace-sync.yaml`
- `<workspace>/.lenses-local/workspace-sync/overlay.yaml`
- `<workspace>/.lenses-local/workspace-sync/runs/<run_id>.yaml`

Studio and Classic do not hardcode deploy script names. They render catalog titles and run state from `/api/workspace-sync/*`.

## Safety

- Mutating POST routes use the same loopback policy as git actions.
- Dry-run is the default when a run starts.
- Secrets, `__pycache__`, and `.firebase/` caches are never staged.
- Rollback uses YAML reverse procedures. Pushed commits are reverted. Force-push is not allowed.
- Market Studio rollout YAML sets `forge_market_skip_backup` unless the overlay turns backup on.

## Invalid catalog

If YAML fails schema checks, the API returns `schema_invalid` and the UI refuses to run.
