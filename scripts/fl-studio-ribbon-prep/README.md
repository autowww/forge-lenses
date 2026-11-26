# Forge Lenses Studio — ribbon navigation prep

Prepares full-height UI snapshots and ChatGPT design session assets for an Office-like ribbon refactor.

## Quick start

```bash
# From forge-lenses repo root (Lenses on :8080)
chmod +x scripts/fl-studio-ribbon-prep/run-capture-and-package.sh
./scripts/fl-studio-ribbon-prep/run-capture-and-package.sh
```

Output:

- `workbench/studio-ribbon-prep/forge-lenses-ribbon-prep-<timestamp>/` — unpacked package
- `workbench/studio-ribbon-prep/forge-lenses-ribbon-prep-<timestamp>.zip` — upload to ChatGPT
- `workbench/studio-ribbon-prep/latest` → symlink to latest package

## Package contents

| File | Purpose |
|------|---------|
| `snapshots/<slug>/full-height.png` | Full document height (scroll roots expanded) |
| `snapshots/<slug>/viewport.png` | 1440×900 viewport |
| `snapshots/<slug>/capture.json` | Metadata |
| `ribbon-navigation-analysis.md` | Baseline IA + target ribbon model |
| `chatgpt-ribbon-ux-session.md` | **Paste into ChatGPT** — session script |
| `main-screens.json` | 15 L3 screens |
| `navigationConfig.ts.snapshot` | Current nav source |

## Enable ribbon scaffold (dev)

```bash
cd lenses-enterprise
VITE_LENSES_RIBBON_NAV=1 npm run dev
# or in browser console: localStorage.setItem('lenses_ribbon_nav','1'); location.reload()
```

Scaffold: `src/components/StudioRibbon.tsx`, `src/nav/ribbonConfig.ts` (hidden unless flag on).

## Capture only

```bash
node scripts/fl-studio-ribbon-prep/capture-main-screens.mjs \
  --out workbench/studio-ribbon-prep/snapshots \
  --base http://127.0.0.1:8080/studio
```

Optional: `--only work-matrix,copilot` for partial re-capture.

Environment: `STUDIO_UX_MAX_CAPTURE_HEIGHT` (default 12000).
