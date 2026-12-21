"""Palette-matched posters, one nice'd browser, closed on every exit.
Run from the repo with nice -n 19 uv run --no-project --with playwright.
PAL=13,14,08; NUMS optionally limits the numbered looks.
"""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

D = Path(__file__).parent
BASE = os.getenv('URL', 'http://127.0.0.1:8297/design/liftlook')
looks = json.loads((D / 'looks.json').read_text())
want = {int(x) for x in os.getenv('NUMS', ','.join(map(str, range(21))))
        .split(',')}
report = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path='/etc/profiles/per-user/euler/bin/chromium',
        args=['--no-sandbox', '--mute-audio'])
    try:
        p = browser.new_page(viewport={'width': 393, 'height': 851},
                             device_scale_factor=1.5)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('console', lambda m: errors.append(m.text)
             if m.type == 'error' else None)
        for pal in os.getenv('PAL', '13,14,08').split(','):
            out = D / 'posters' / pal
            out.mkdir(parents=True, exist_ok=True)
            for m in looks:
                if m['n'] not in want:
                    continue
                errors.clear()
                p.goto(f"{BASE}/{m['file']}?pal={pal}&tile=1&p=mid&t=3")
                p.wait_for_function('window.lift && window.demo')
                p.wait_for_timeout(1600)
                assert not errors, errors
                actual = p.evaluate('document.documentElement.dataset.palette')
                assert actual == ('current' if m['n'] == 0 else pal)
                p.screenshot(path=str(out / f"{m['n']:02d}.jpg"),
                             quality=82)
                report.append({'n': m['n'], 'pal': pal, 'errors': []})
                print(pal, m['n'], 'OK', flush=True)
    finally:
        browser.close()
(D / 'posters' / 'report.json').write_text(json.dumps(report, indent=2))
