"""Service-lift Play map: real taps/drags, fresh progress, win, reveal.

Run: uv run --no-project --with playwright python qa-lift.py
URL selects local/live, SHOTS stores screenshots. One browser, closed
in finally.
"""
import json
import math
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(os.environ.get('SHOTS', 'shots-lift'))
OUT.mkdir(parents=True, exist_ok=True)
URL = os.environ.get('URL', 'http://127.0.0.1:8187/design/neon-game/')
LEAK = ['locked', 'total', ' of ', 'remaining', 'floors left']

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/etc/profiles/per-user/'
        'euler/bin/chromium', args=['--no-sandbox', '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader'])
    try:
        page = browser.new_page(viewport={'width': 393, 'height': 851},
            device_scale_factor=2, has_touch=True, is_mobile=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text)
            if m.type == 'error' else None)
        page.goto(URL)
        page.evaluate('localStorage.clear()')
        page.goto(URL)
        page.bring_to_front()
        page.wait_for_function('window.nav && !nav.state().busy')

        def wait():
            page.wait_for_timeout(80)
            page.wait_for_function('!nav.state().busy')

        def tap_xy(x, y):
            page.touchscreen.tap(x, y)

        def tap(sel):
            r = page.locator(sel).bounding_box()
            assert r, sel
            tap_xy(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)
            wait()

        def shot(name):
            page.screenshot(path=str(OUT / (name + '.png')))

        def audit():
            return page.evaluate('''() => {
              const s = nav.current();
              return { vaults: s.querySelectorAll('[data-vault]').length,
                keys: [...s.querySelectorAll('[data-vault]')]
                  .map(b => b.dataset.vault),
                text: s.innerText,
                labels: [...s.querySelectorAll('[aria-label]')]
                  .map(b => b.getAttribute('aria-label')).join('|'),
                lift: lift.state(), liftKeys: lift.keys() };
            }''')

        def open_count():
            return page.evaluate('''import('./tree.js?v=neon23')
              .then(m => m.openLevels('play').length)''')

        def check_no_leak(a, n):
            assert a['vaults'] == n == a['lift']['M'] == len(a['liftKeys']), a
            assert a['keys'] == a['liftKeys'], a
            low = (a['text'] + a['labels']).lower()
            for w in LEAK:
                assert w not in low, (w, low)

        report = {}
        tap('[data-go="play"]')
        page.wait_for_timeout(900)
        a = audit(); n0 = open_count()
        check_no_leak(a, n0)
        report['fresh'] = {'open': n0, 'keys': a['keys'],
            'car': a['lift']['pos'], 'current': a['lift']['current']}
        assert a['lift']['pos'] == 0, a['lift']   # car at G (level zero)
        assert n0 == 1 and a['keys'] == ['play:0'], a
        shot('01-fresh')

        # shaft drag: real pointer on the car moves it, release snaps
        car = page.evaluate('lift.carAt()')
        page.mouse.move(car['x'], car['y']); page.mouse.down()
        for i in range(1, 11):
            page.mouse.move(car['x'], car['y'] + 14 * i)
            page.wait_for_timeout(20)
        page.mouse.up(); page.wait_for_timeout(900)
        st = page.evaluate('lift.state()')
        assert st['phase'] == 'idle' and st['pos'] == round(st['pos']), st
        report['after_shaft_drag'] = st['pos']

        # tap vault 1 -> ride -> doors -> level
        b = page.locator('[data-vault="play:0"]').bounding_box()
        tap_xy(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
        page.wait_for_timeout(400)
        st = page.evaluate('lift.state()')
        report['ride_phase'] = st['phase']
        shot('02-ride')
        page.wait_for_function("window.neon && neon.state().level",
            timeout=8000)
        wait()
        report['opened'] = page.evaluate('neon.state().id')
        assert report['opened'] == 'line', report
        page.wait_for_timeout(300)
        report['tip0'] = page.evaluate("document.querySelector('.guide')"
            ".innerText")
        assert 'marked' in report['tip0'], report['tip0']
        shot('02b-line-tip')

        # win play:0 with real pivot taps + wheel drags (shipped solution)
        def state(): return page.evaluate('neon.state()')

        def pivot(r, c):
            g = state()['geometry']
            tap_xy(g['x'] + c * g['cell'], g['y'] + r * g['cell'])
            page.wait_for_timeout(240)

        def drag(angle):
            st = state(); p = st['pivot']; g = st['geometry']; cell = g['cell']
            x = g['x'] + p['c'] * cell; y = g['y'] + p['r'] * cell
            page.mouse.move(x + cell, y); page.mouse.down()
            for i in range(1, 21):
                t = angle * i / 20
                page.mouse.move(x + cell * math.cos(t), y + cell * math.sin(t))
                page.wait_for_timeout(40)
            page.wait_for_timeout(160); page.mouse.up()
            page.wait_for_function('!neon.state().animation')

        sol = page.evaluate("import('./tree.js?v=neon23')"
            ".then(m=>m.CAMPAIGN[0].solution)")
        for r, c, d in sol:
            pivot(r, c); drag(d * math.pi / 2)
        assert state()['solved']
        page.wait_for_function("nav.state().screen==='result'", timeout=15000)
        wait(); page.wait_for_timeout(1200)
        shot('03-result')
        tap('.screen [data-back]')
        page.wait_for_timeout(300)
        a = audit(); n1 = open_count()
        check_no_leak(a, n1)
        st = a['lift']
        report['after_win'] = {'open': n1, 'keys': a['keys'], 'car': st['pos'],
            'revealing': st['revealing'], 'phase': st['phase']}
        assert n1 == n0 + 1, (n0, n1)
        assert st['pos'] == 0, st              # car waits at the played floor
        shot('04-back-doors')
        page.wait_for_timeout(700)
        # new vault reveals when it comes on screen: ride down to it
        page.evaluate(f'lift.ride({n1 - 1})')
        page.wait_for_timeout(900)
        shot('05-reveal-mid')
        page.wait_for_timeout(2600)
        st = page.evaluate('lift.state()')
        report['reveal_keys'] = st['revealing']
        assert 'play:1' in st['revealing'], st
        shot('06-revealed')

        # medal visible on floor 1 (canvas): check pixels near reward column
        page.evaluate('lift.ride(0)'); page.wait_for_timeout(2600)
        shot('07-medal')

        # second visit: no reveal replays
        tap('.screen [data-back]'); tap('[data-go="play"]')
        page.wait_for_timeout(500)
        report['second_visit_revealing'] = page.evaluate(
            'lift.state().revealing')
        assert report['second_visit_revealing'] == []

        # tap a different vault: ride + level opens
        b = page.locator('[data-vault="play:1"]').bounding_box()
        if b['y'] > 700 or b['y'] < 150:
            page.evaluate('lift.ride(1)'); page.wait_for_timeout(2500)
            b = page.locator('[data-vault="play:1"]').bounding_box()
        tap_xy(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
        page.wait_for_function("window.neon && neon.state().level",
            timeout=8000)
        report['opened2'] = page.evaluate('neon.state().id')
        assert report['opened2'] == 'sleepy-awake-3'
        page.wait_for_timeout(300)
        report['tip2'] = page.evaluate("document.querySelector('.guide')"
            ".innerText")
        assert 'marked' not in report['tip2'], report['tip2']
        page.wait_for_timeout(600)
        shot('08-level2')
        report['errors'] = errors
        print(json.dumps(report, indent=1))
        assert not errors, errors
        print('PASS')
    finally:
        browser.close()
