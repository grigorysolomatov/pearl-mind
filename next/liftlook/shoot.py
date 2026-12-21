"""Lift-look shots + QA: one nice'd headless chromium (Playwright),
393x851 DPR 2. Per version: no console errors; shots for early / mid /
late; a real tap on a vault (mid-ride + doors shots), the placeholder
level, Back (doors close), a real shaft drag, the shop stop, and a
'+1' reveal frame. Writes SHOTS/NN-*.jpg and a report.json.
  NUMS=0,1 URL=http://127.0.0.1:8297/design/liftlook SHOTS=dir
  nice -n 19 uv run --no-project --with playwright python shoot.py
QUICK=1 only shoots mid (look iteration)."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = os.getenv('URL', 'http://127.0.0.1:8297/design/liftlook')
OUT = Path(os.getenv('SHOTS', '/var/lib/euler/.hermes/cache/scratch/liftlook'))
OUT.mkdir(parents=True, exist_ok=True)
nums = [int(n) for n in os.getenv('NUMS', '0').split(',')]
QUICK = os.getenv('QUICK') == '1'
rep = []
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path='/etc/profiles/per-user/euler/bin/chromium',
        args=['--no-sandbox', '--mute-audio'])
    try:
        p = b.new_page(viewport={'width': 393, 'height': 851},
                       device_scale_factor=2, has_touch=True)
        errs = []
        p.on('pageerror', lambda e: errs.append(str(e)))
        p.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
        def go(n, q):
            p.goto(f'{BASE}/{n:02d}.html?{q}')
            p.wait_for_function('window.lift && window.demo', timeout=15000)
            p.wait_for_timeout(1400)
        for n in nums:
            errs.clear(); r = {'n': n}
            for pre in (['mid'] if QUICK else ['early', 'mid', 'late']):
                go(n, f'p={pre}&clean=1')
                p.screenshot(path=str(OUT / f'{n:02d}-{pre}.jpg'), quality=80)
                r[pre] = p.evaluate('lift.state()')
            if not QUICK:
                go(n, 'p=mid&clean=1')
                st = p.evaluate('lift.state()')
                k = max(st['current'] - 2, 0)
                box = p.evaluate(f'''(() => {{ const b = document.querySelector(
                  '[data-vault="play:{k}"]').getBoundingClientRect();
                  return [b.left + b.width/2, b.top + b.height/2]; }})()''')
                # hold the level 1.2 s longer so the open doors can be shot
                p.evaluate('''(() => { const g = nav.go.bind(nav);
                  nav.go = (...a) => setTimeout(() => g(...a), 1200); })()''')
                p.mouse.click(box[0], box[1])
                p.wait_for_timeout(500)
                p.screenshot(path=str(OUT / f'{n:02d}-ride.jpg'), quality=80)
                p.wait_for_function("lift.state().doors > .95", timeout=6000,
                                    polling=16)
                p.screenshot(path=str(OUT / f'{n:02d}-doors.jpg'), quality=80)
                p.wait_for_function("nav.state().screen === 'level' && !nav.state().busy",
                                    timeout=6000)
                r['level'] = True
                bb = p.evaluate('''(() => { const b = document.querySelector('.back')
                  .getBoundingClientRect(); return [b.left+b.width/2, b.top+b.height/2]; })()''')
                p.mouse.click(bb[0], bb[1])
                p.wait_for_function("nav.state().screen === 'play' && !nav.state().busy",
                                    timeout=6000)
                p.wait_for_timeout(1200)
                r['back'] = p.evaluate('lift.state()')
                r['back_ok'] = abs(r['back']['pos'] - k) < .01
                # real drag on the shaft
                c = p.evaluate('lift.carAt()')
                p0 = p.evaluate('lift.pos()')
                p.mouse.move(c['x'], c['y']); p.mouse.down()
                for i in range(1, 9):
                    p.mouse.move(c['x'], c['y'] - 12 * i); p.wait_for_timeout(16)
                p.mouse.up(); p.wait_for_timeout(900)
                r['drag'] = [p0, p.evaluate('lift.pos()')]
                # the shop stop
                p.evaluate('lift.ride(lift.LO)'); p.wait_for_timeout(2900)
                p.screenshot(path=str(OUT / f'{n:02d}-shop.jpg'), quality=80)
                # reveal: +1 from mid, mid-way through the draw-in
                go(n, 'p=mid&clean=1'); p.evaluate('demo.unlockNext()')
                p.wait_for_timeout(700)
                p.screenshot(path=str(OUT / f'{n:02d}-reveal.jpg'), quality=80)
            r['errors'] = list(errs)
            r['ok'] = not errs and (QUICK or (r.get('level') and r['back_ok']
                                    and r['drag'][0] != r['drag'][1]))
            rep.append(r)
            print(n, 'OK' if r['ok'] else 'FAIL', errs[:3], flush=True)
    finally:
        b.close()
(OUT / 'report.json').write_text(json.dumps(rep, indent=1))
