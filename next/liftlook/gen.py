#!/usr/bin/env python3
"""Writes NN.html shells for every entry in looks.json whose NN.js exists."""
import json
from pathlib import Path
D = Path(__file__).parent
T = '''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#000000">
<title>Ball Twister lift look {n:02d}: {name}</title>
<link rel="icon" href="data:,">
<link rel="preload" href="lib/fonts/tilt-neon-400.woff2" as="font" type="font/woff2" crossorigin>
<script type="importmap">{{"imports":{{
  "./lib/palette.js":"./lib/palette.js?v={v}"
}}}}</script>
</head><body>
<script type="module" src="{n:02d}.js?v={v}"></script>
</body></html>
'''
V = json.loads((D / 'version.json').read_text())['v'] if (D / 'version.json').exists() else 'll1'
for m in json.loads((D / 'looks.json').read_text()):
    if m.get('file') and (D / f"{m['n']:02d}.js").exists():
        (D / m['file']).write_text(T.format(n=m['n'], name=m['name'], v=V))
