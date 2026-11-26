# Fleet environments (Lenses Studio)

Provision DEV/PROD compose stacks on the Fleet host from **Publish → Environments**.

## Enable

| Layer | Variable |
|-------|----------|
| Lenses server | `LENSES_EXPERIMENTAL_ENVIRONMENTS=1` |
| Studio UI build | `VITE_EXPERIMENTAL_ENVIRONMENTS=1` |

Rebuild `lenses-enterprise` after changing the Vite flag.

## API proxy

Lenses proxies `/api/environments*` to Fleet (`GET /v1/environments`, templates, provision, log). POST actions require loopback or `LENSES_ALLOW_ACTIONS`.

## Wizard

**Create environment** steps: template → name → seed (`clean` or `replicate`) → review → provision with live log polling.

## Spec Flow — Propose DEV

From **Verify** on the Epic hub, **Propose DEV** uses the **deploy orchestrator** (`POST /api/epic-spec-board/propose-dev` → `POST /api/deploy/promote` with `confirm_human_approval`). Requires **`LENSES_EXPERIMENTAL_DEPLOY_ORCHESTRATION=1`** on the Lenses host (and matching Vite flag for Delivery UI). **Archive** on the Spec Flow board does **not** provision or promote — Released remains Assay + Fleet promote.
