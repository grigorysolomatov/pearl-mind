"""Write NN.html for every shop.json entry with a file (NN.js + NN.css)."""
import json, pathlib
here = pathlib.Path(__file__).parent
for m in json.loads((here / 'shop.json').read_text()):
    if not m.get('file'):
        continue
    nn = f"{m['n']:02d}"
    (here / m['file']).write_text(f'''<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="icon" href="data:,">
<title>Shop {nn} \u00b7 {m['name']}</title>
<link rel="stylesheet" href="lib/kit.css?v=shop1">
<link rel="stylesheet" href="{nn}.css?v=shop1">
</head><body><main id="app"></main>
<script type="module" src="{nn}.js?v=shop1"></script>
</body></html>
''')
    print('wrote', m['file'])
