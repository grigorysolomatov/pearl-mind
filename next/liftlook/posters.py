"""Gallery posters: posters/NN.jpg from each version at 393x851 (DPR 1.5,
mid preset, frozen clock). One nice'd headless chromium:
  NUMS=1,2 nice -n 19 uv run --no-project --with playwright python posters.py"""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
D = Path(__file__).parent
BASE = os.getenv('URL', 'http://127.0.0.1:8297/design/liftlook')
looks = [m for m in json.loads((D / 'looks.json').read_text()) if m.get('file')]
want = os.getenv('NUMS')
if want: looks = [m for m in looks if m['n'] in {int(x) for x in want.split(',')}]
(D / 'posters').mkdir(exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/etc/profiles/per-user/euler/bin/chromium',
                           args=['--no-sandbox', '--mute-audio'])
    try:
        p = b.new_page(viewport={'width': 393, 'height': 851}, device_scale_factor=1.5)
        for m in looks:
            p.goto(f"{BASE}/{m['file']}?tile=1&p=mid&t=3")
            p.wait_for_function('window.lift', timeout=15000)
            p.wait_for_timeout(1500)
            p.screenshot(path=str(D / 'posters' / m['file'].replace('.html', '.jpg')),
                         quality=78)
            print(m['n'], flush=True)
    finally:
        b.close()
