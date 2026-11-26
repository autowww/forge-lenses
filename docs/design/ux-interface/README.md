# Lenses Studio interface

Machine description of Forge Lenses Studio. Kitchen Sink owns the format ([ks.interface/1](https://github.com/autowww/forgesdlc-kitchensink/blob/master/docs/design/ux-interface/README.md)). These files do not generate the React app.

| File | Revision |
|------|----------|
| [lenses-studio.as-is.json](lenses-studio.as-is.json) | Routes and jobs as registered in `lenses-enterprise` today. The default rail is Home, Work, Projects, Deploy. |
| [lenses-studio.to-be.json](lenses-studio.to-be.json) | Requirements, Agents, Repos, and Ship. One move for every as-is screen. |

Both files carry `theme`. Modes are `light` and `dark`. The palettes are the Studio canvas and type: light text `#0b1220` on `#f8fafc`, dark text `#f8fafc` on `#070b12`.

Check from a Kitchen Sink checkout:

```bash
node tools/ux-interface/bin/check-interface.mjs \
  --as-is /path/to/forge-lenses/docs/design/ux-interface/lenses-studio.as-is.json \
  --to-be /path/to/forge-lenses/docs/design/ux-interface/lenses-studio.to-be.json
```

Studio code under `lenses-enterprise/src` is not produced from these files.
