"""Safehouse shop + hints: real taps/drags at 393x851, fresh progress.

win Play B1 -> coins in -> ride up to the shop -> deny + buy -> in a
level use a gadget on the path, then off the path (rewind offer).
Run: uv run --no-project --with playwright python qa-shop.py
URL selects local/live, SHOTS stores screenshots. One browser.
"""
import json
import math
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(os.environ.get('SHOTS', 'shots-shop'))
OUT.mkdir(parents=True, exist_ok=True)
URL = os.environ.get('URL', 'http://127.0.0.1:8187/design/neon-game/')
V = 'neon23'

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
            r = page.locator(sel).first.bounding_box()
            assert r, sel
            tap_xy(r['x'] + r['width'] / 2, r['y'] + r['height'] / 2)
            wait()

        def shot(name):
            page.screenshot(path=str(OUT / (name + '.png')))

        def wallet():
            return page.evaluate("JSON.parse(localStorage.getItem("
                "'bt-neon.wallet') || 'null')")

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

        def buy(it):
            tap(f'[data-buy="{it}"]')
            page.wait_for_function('shopScreen.sheetOpen()', timeout=3000)
            page.wait_for_function('''[...document.querySelectorAll(
              '.sheet-wrap, .sheet')].every(n => n.getAnimations()
              .every(a => a.playState !== 'running'))''', timeout=5000)
            page.wait_for_timeout(150)
            before = page.evaluate("localStorage.getItem('bt-neon.wallet')")
            n = page.locator('.sheet-wrap').count()
            tap('[data-confirm]')
            try:
                page.wait_for_function(
                    "b => localStorage.getItem('bt-neon.wallet') !== b",
                    arg=before, timeout=3000)
            except Exception:
                shot('fail-' + it)
                info = page.evaluate('''(() => { const c = document
                  .querySelector('[data-confirm]'); const r = c &&
                  c.getBoundingClientRect(); const e = r && document
                  .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
                  return [r && [r.x, r.y, r.width, r.height],
                    e && e.outerHTML.slice(0, 120),
                    localStorage.getItem('bt-neon.wallet')]; })()''')
                raise AssertionError(f'buy {it} did nothing; {n} {info}')
            page.wait_for_timeout(500)

        report = {}
        # 1. no gadgets yet: level shows none
        tap('[data-go="play"]'); page.wait_for_timeout(900)
        b = page.locator('[data-vault="play:0"]').bounding_box()
        tap_xy(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2)
        page.wait_for_function("window.neon && neon.state().level",
            timeout=8000)
        wait()
        assert page.locator('.gadgets [data-gadget]').count() == 0
        sol = page.evaluate(f"import('./tree.js?v={V}')"
            ".then(m=>m.CAMPAIGN[0].solution)")
        for r, c, d in sol:
            pivot(r, c); drag(d * math.pi / 2)
        page.wait_for_function("nav.state().screen==='result'", timeout=15000)
        wait(); page.wait_for_timeout(2600)
        earn = page.evaluate("document.querySelector('.earn')?.innerText")
        report['result_earn'] = earn
        report['wallet_after_win'] = wallet()
        assert wallet()['coins'] == 150, wallet()      # diamond first clear
        assert '+150' in earn and '150' in earn.replace('+150', ''), earn
        shot('01-result-coins')

        # 2. back to the lift, ride up to the shop by tapping its room
        tap('.screen [data-back]'); page.wait_for_timeout(900)
        page.evaluate('lift.ride(lift.LO)'); page.wait_for_timeout(2400)
        shot('02-lift-at-shop')
        tap('[data-shop]')
        page.wait_for_function("nav.state().screen==='shop'", timeout=8000)
        wait(); page.wait_for_timeout(600)
        txt = page.evaluate('nav.current().innerText')
        report['shop_text'] = txt
        assert 'Safehouse' in txt and 'urface' not in txt, txt
        assert page.locator('.shop img').count() == 0      # no header image
        shot('03-shop')

        # 3. deny: ghost costs 80 -> buy two decoders first (60), then 90
        tap('[data-buy="decoder"]')
        page.wait_for_function('shopScreen.sheetOpen()', timeout=3000)
        page.wait_for_timeout(400); shot('04-sheet')
        tap('[data-cancel]'); page.wait_for_timeout(500)
        buy('decoder'); buy('pick')
        w = wallet(); report['after_buys'] = w
        assert w['coins'] == 110 and w['inv'] == {'decoder': 1, 'pick': 1}, w
        buy('ghost')
        assert wallet()['coins'] == 30, wallet()
        buy('decoder')
        assert wallet()['coins'] == 0, wallet()
        tap('[data-buy="pick"]'); page.wait_for_timeout(500)
        report['deny_toast'] = page.evaluate(
            "document.querySelector('.shoptoast')?.innerText")
        assert report['deny_toast'] and 'Not enough' in report['deny_toast']
        assert page.locator('.sheet-wrap').count() == 0
        shot('05-shop-deny')

        # 4. back to the lift, open a 3+ move level (B2/B3) for hints
        # campaign (12-16): open the 3-move lead level by seeding a solve
        # of the 2-move one; floors count from G = campaign index 0
        page.evaluate("""localStorage.setItem('bt-neon.lv.sleepy-awake-3',
          JSON.stringify({best: 2, runs: [2]}))""")
        tap('.screen [data-back]'); page.wait_for_timeout(900)
        lv = page.evaluate(f"""import('./tree.js?v={V}').then(m => {{
          const C = m.CAMPAIGN, i = [1, 2].find(i => C[i].optimal >= 3);
          return {{ i, id: C[i].id, opt: C[i].optimal,
            sol: C[i].solution }}; }})""")
        report['hint_level'] = lv
        page.evaluate(f"lift.goTo({lv['i']})")
        page.wait_for_function("window.neon && neon.state().level",
            timeout=8000)
        wait(); page.wait_for_timeout(500)
        shot('06-level-gadgets')
        assert page.locator('[data-gadget="pick"]').count() == 1

        # on-path: Tumbler pick plays one move
        tap('[data-gadget="pick"]')
        page.wait_for_function('!neon.state().hinting', timeout=5000)
        page.wait_for_timeout(300)
        st = state(); report['after_pick'] = st['count']
        assert st['count'] == 1, st
        assert page.evaluate('neon.state()').get('hinting') is False
        assert wallet()['inv'].get('pick', 0) == 0
        assert page.locator('[data-gadget="pick"]').count() == 0

        # off-path: a real detour turn on a block far from the path
        detour = None
        for r, c in [(5, 5), (1, 1), (5, 1), (1, 5), (3, 3)]:
            pivot(r, c); drag(math.pi / 2)
            p = page.evaluate(
                "import('./game.js?v=neon23').then(m=>m.currentGame()"
                ".hintPlan().kind)")
            if p == 'off':
                detour = (r, c); break
        report['detour'] = detour
        assert detour, 'no off-path detour found'
        shot('07-offpath')
        hp = page.evaluate("import('./game.js?v=neon23').then(m=>{"
            "const p=m.currentGame().hintPlan();"
            "return {at:p.at,rewind:p.rewind,left:p.next.length}})")
        report['off_plan'] = hp
        tap('[data-gadget="decoder"]'); page.wait_for_timeout(500)
        assert page.locator('.hintask').count() == 1
        report['ask'] = page.evaluate(
            "document.querySelector('.hintask p').innerText")
        shot('08-rewind-offer')
        tap('[data-rewind]')
        page.wait_for_function('!neon.state().hinting', timeout=9000)
        page.wait_for_timeout(1500)
        st = state(); report['after_decoder'] = st['count']
        shot('09-after-decoder')
        exp = hp['at'] + min(3, hp['left'])
        solved = st['solved'] or page.evaluate(
            "nav.state().screen") == 'result'
        report['solved_after_decoder'] = solved
        assert solved or st['count'] == exp, (st['count'], exp)
        assert wallet()['inv'].get('decoder', 0) == 1, wallet()
        report['errors'] = errors
        print(json.dumps(report, indent=1))
        assert not errors, errors
        print('PASS')
    finally:
        browser.close()
