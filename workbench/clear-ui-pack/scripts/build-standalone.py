#!/usr/bin/env python3
"""Create an offline, dependency-free HTML from the canonical prototype files."""
from pathlib import Path
root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
html = (dist / 'index.html').read_text()
html = html.replace('<link rel="stylesheet" href="styles.css">', '<style>\n' + (dist / 'styles.css').read_text() + '\n</style>')
html = html.replace('<link rel="stylesheet" href="flow-ui.css">', '<style>\n' + (dist / 'flow-ui.css').read_text() + '\n</style>')
for name in ['data.js', 'flow-ui.js', 'app.js']:
    js = (dist / name).read_text().replace('</script', '<\\/script')
    html = html.replace(f'<script src="{name}"></script>', '<script>\n' + js + '\n</script>')
out = root / 'lenses-clear-prototype.html'
out.write_text(html)
print(f'{out}: {out.stat().st_size} bytes')
