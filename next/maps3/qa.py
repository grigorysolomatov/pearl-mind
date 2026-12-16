"""Elevator-map QA: one nice'd headless chromium (Playwright), 393x851.
Per version: no console errors; early / late shots; leak audit (hotspots
== visible vaults, no count/lock words, no floor label beyond the
frontier in the DOM); mid-ride shot (real tap on a vault, 600 ms in);
the tap reaches the level placeholder; Back returns; drag on the shaft
moves the car; mid-reveal shot after 'unlock next' (frozen 700 ms).
NUMS=1,2 limits versions; URL, SHOTS override."""
import json, os, re
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = os.getenv('URL', 'http://127.0.0.1:8187/design/maps3')
OUT = Path(os.getenv('SHOTS', '/var/lib/euler/.hermes/cache/scratch/maps3-qa'))
OUT.mkdir(parents=True, exist_ok=True)
BAD = re.compile(r'\b(locked|lock|of \d+|\d+\s*/\s*\d+|total|remaining)\b', re.I)
nums = [int(n) for n in os.getenv('NUMS', '1,2,3,4,5,6,7,8,9,10').split(',')]
rep = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/etc/profiles/per-user/euler/bin/chromium',
        args=['--no-sandbox', '--use-angle=vulkan', '--enable-features=Vulkan',
              '--ignore-gpu-blocklist', '--mute-audio'])
    p = b.new_page(viewport={'width': 393, 'height': 851}, device_scale_factor=2,
                   has_touch=True)
    errs = []
    p.on('pageerror', lambda e: errs.append(str(e)))
    p.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    def go(n, q):
        p.goto(f'{BASE}/{n:02d}.html?{q}')
        p.wait_for_function('window.map && window.lift', timeout=15000)
        p.wait_for_timeout(1300)
    try:
        for n in nums:
            errs.clear(); r = {'n': n}
            for pre in ('early', 'late'):
                go(n, f'p={pre}')
                a = p.evaluate('map.audit()')
                r[pre] = dict(vis=a['visible'], hot=a['hotspots'],
                              leak=BAD.findall(a['text']),
                              st=p.evaluate('lift.state()'))
                r[pre]['ok'] = a['visible'] == a['hotspots'] and not r[pre]['leak']
                p.screenshot(path=str(OUT / f'{n:02d}-{pre}.jpg'), quality=75)
            # real tap on the lowest-depth visible vault away from the car
            go(n, 'p=mid')
            hit = p.evaluate('''(() => { const bs=[...document.querySelectorAll('[data-vault]')];
              const out=[]; for (const b of bs) { const r=b.getBoundingClientRect();
                const x=r.left+r.width/2, y=r.top+r.height/2;
                if (y>190 && y<innerHeight-150 && document.elementFromPoint(x,y)===b)
                  out.push([x,y,b.dataset.vault]); }
              return out; })()''')
            k0 = p.evaluate('lift.pos()')
            r['tap'] = None
            if hit:
                h = hit[0]
                p.mouse.click(h[0], h[1]); p.wait_for_timeout(600)
                r['ride'] = p.evaluate('lift.state()')
                p.screenshot(path=str(OUT / f'{n:02d}-ride.jpg'), quality=75)
                p.wait_for_timeout(3600)
                r['tap'] = p.evaluate('!!document.querySelector(".ph") && map.inLevel')
                p.screenshot(path=str(OUT / f'{n:02d}-level.jpg'), quality=75)
                bk = p.locator('.ph .backbtn')
                if bk.count():
                    bb = bk.bounding_box()
                    p.mouse.click(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2)
                    p.wait_for_timeout(1200)
                r['back'] = p.evaluate('!document.querySelector(".ph")')
            # drag the car along the shaft
            car = p.evaluate('lift.carAt()'); before = p.evaluate('lift.pos()')
            p.mouse.move(car['x'], car['y']); p.mouse.down()
            for i in range(1, 11):
                p.mouse.move(car['x'], car['y'] - 12 * i); p.wait_for_timeout(16)
            p.mouse.up(); p.wait_for_timeout(900)
            r['drag'] = [round(before, 2), round(p.evaluate('lift.pos()'), 2)]
            # reveal
            go(n, 'p=mid')
            fresh = p.evaluate('map.unlockNext()')
            p.wait_for_timeout(60); p.evaluate('map.freeze(700)'); p.wait_for_timeout(900)
            p.screenshot(path=str(OUT / f'{n:02d}-reveal.jpg'), quality=75)
            p.evaluate('map.freeze(null)'); p.wait_for_timeout(2600)
            a = p.evaluate('map.audit()')
            r['reveal'] = dict(fresh=len(fresh), vis=a['visible'], hot=a['hotspots'],
                               st=p.evaluate('lift.state()'))
            p.screenshot(path=str(OUT / f'{n:02d}-after.jpg'), quality=75)
            r['errs'] = list(errs)
            rep.append(r); print(json.dumps(r), flush=True)
    finally:
        b.close()
(OUT / 'report.json').write_text(json.dumps(rep, indent=1))
