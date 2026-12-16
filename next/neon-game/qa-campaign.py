"""Level zero (12-16): no Learn menu; old Learn + Play progress migrates.

Seeds the neon21-era storage (Learn and Play solves, wallet payouts, lift
'seen' keys over PLAY alone), loads the game and checks: main menu has no
Learn, medals stay on their floors, nothing re-reveals, a replay of a paid
level pays nothing new. Real taps at 393x851.
Run: uv run --no-project --with playwright python qa-campaign.py
URL selects local/live, SHOTS stores screenshots. One browser.
"""
import json
import math
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(os.environ.get('SHOTS', 'shots-campaign'))
OUT.mkdir(parents=True, exist_ok=True)
URL = os.environ.get('URL', 'http://127.0.0.1:8187/design/neon-game/')
V = 'neon22'

OLD = {
    'bt-neon.lv.line': {'best': 1, 'runs': [1]},
    'bt-neon.lv.sleepy-awake-3': {'best': 4, 'runs': [4]},
    'bt-neon.lv.no-yes': {'best': 3, 'runs': [3]},
    'bt-neon.wallet': {'coins': 230, 'inv': {},
                       'paid': {'line': 150, 'sleepy-awake-3': 50,
                                'no-yes': 30}},
    # neon21 keys: play:i over PLAY alone (no-yes = play:0)
    'bt-neon.liftseen': ['play:0', 'play:1', 'play:2', 'play:3'],
}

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
        page.evaluate('o => { localStorage.clear(); for (const [k, v] of '
            'Object.entries(o)) localStorage.setItem(k, JSON.stringify(v)); }',
            OLD)
        page.goto(URL)
        page.bring_to_front()
        page.wait_for_function('window.nav && !nav.state().busy')

        def wait():
            page.wait_for_timeout(80)
            page.wait_for_function('!nav.state().busy')

        def tap(sel):
            r = page.locator(sel).first.bounding_box()
            assert r, sel
            page.touchscreen.tap(r['x'] + r['width'] / 2,
                                 r['y'] + r['height'] / 2)
            wait()

        def shot(name):
            page.screenshot(path=str(OUT / (name + '.png')))

        report = {}
        page.wait_for_timeout(600)
        report['menu'] = page.evaluate(
            "[...nav.current().querySelectorAll('button')].map(b=>b.innerText)")
        assert 'Learn' not in report['menu'], report['menu']
        assert report['menu'][:2] == ['Play', 'Daily'], report['menu']
        shot('01-main-menu')

        tap('[data-go="play"]'); page.wait_for_timeout(900)
        a = page.evaluate('''() => ({ keys: lift.keys(), st: lift.state(),
          seen: JSON.parse(localStorage.getItem('bt-neon.liftseen')),
          labels: [...nav.current().querySelectorAll('[data-vault]')]
            .map(b => b.getAttribute('aria-label')) })''')
        report['lift'] = a
        ids = page.evaluate(f"""import('./tree.js?v={V}').then(m =>
          m.openLevels('play').map(l => l.id))""")
        report['open'] = ids
        # line, sleepy, t-l (opened by sleepy) + first Play row + no-yes's
        # stride child
        assert ids[:3] == ['line', 'sleepy-awake-3', 't-l'], ids
        assert 'no-yes' in ids, ids
        assert a['st']['revealing'] == [], a        # nothing re-reveals
        assert set(a['seen']) >= set(a['keys']), a
        assert a['labels'][0].startswith('G:'), a
        # the car parks at the first unsolved vault: t-l
        assert a['st']['pos'] == 2, a['st']
        shot('02-lift-migrated')
        page.evaluate('lift.ride(0)'); page.wait_for_timeout(2400)
        assert page.evaluate('lift.state().revealing') == []
        shot('03-lift-top-medals')

        # medals still read from the same per-id records
        med = page.evaluate(f"""import('./scores.js?v={V}').then(m =>
          ['line','sleepy-awake-3','no-yes'].map(id => m.bestOf(id)))""")
        report['bests'] = med
        assert med == [1, 4, 3], med

        # replay Line with the same diamond: no new coins
        before = page.evaluate("JSON.parse(localStorage.getItem("
                               "'bt-neon.wallet')).coins")
        page.evaluate('lift.goTo(0)')
        page.wait_for_function('window.neon && neon.state().level',
                               timeout=8000)
        wait(); page.wait_for_timeout(300)
        report['line_tip'] = page.evaluate(
            "document.querySelector('.guide').innerText")
        g = page.evaluate('neon.state().geometry')
        cell = g['cell']; x = g['x'] + 3 * cell; y = g['y'] + 3 * cell
        page.touchscreen.tap(x, y); page.wait_for_timeout(240)
        page.mouse.move(x + cell, y); page.mouse.down()
        for i in range(1, 21):
            t = math.pi / 2 * i / 20
            page.mouse.move(x + cell * math.cos(t), y + cell * math.sin(t))
            page.wait_for_timeout(40)
        page.wait_for_timeout(160); page.mouse.up()
        page.wait_for_function("nav.state().screen==='result'", timeout=15000)
        wait(); page.wait_for_timeout(1500)
        after = page.evaluate("JSON.parse(localStorage.getItem("
                              "'bt-neon.wallet')).coins")
        report['coins'] = [before, after]
        assert before == after == 230, (before, after)
        shot('04-replay-result')
        report['errors'] = errors
        print(json.dumps(report, indent=1))
        assert not errors, errors
        print('PASS')
    finally:
        browser.close()
