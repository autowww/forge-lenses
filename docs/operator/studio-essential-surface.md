# Studio essential surface (operator)

Mercury and desktop Electron both load the same **`/studio/`** bundle. By default the operator sees the **agentic spine** only:

- **Home** — launcher links (Spec Flow, projects, environments, deploy, Fleet, agent runtime)
- **Work** — OpenSpec **Spec Flow** (`/plan?tab=spec-board`), Epic hub, Element links, workcell apply
- **Projects** — repo index, dashboard, branching, Forge run
- **Deploy** — environments, delivery pipeline, flow scripts

## Optional features

Everything else is **off until enabled** in **Settings → Studio features** (`/settings/features`). Choices persist in the browser as `lenses.surfaceFlags.v1` (per profile / per browser).

Server and build flags still apply as a ceiling:

| Kill switch | Effect |
|-------------|--------|
| `LENSES_EXPERIMENTAL_ENVIRONMENTS=0` | Environments API off |
| `LENSES_EXPERIMENTAL_DEPLOY_ORCHESTRATION=0` | Deploy orchestration API off |
| `VITE_EXPERIMENTAL_*=0` | Matching Studio build strips client paths |

Environments and deploy are **on by default** on server and client unless explicitly set to `0`.

## Ship to Mercury

After changing `lenses-enterprise`, rebuild the Studio bundle (`npm run build` in `lenses-enterprise`), refresh `lenses/static/studio`, rebuild the **`forge-lenses-user`** image, and roll tenant containers via Fleet when ready.