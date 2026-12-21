"""Extra checks beyond shoot.py: genuine touch input, preset buttons,
shop entry, exact frontier keys, phone/desktop fit, and gallery palettes.
One browser, closed in finally. Run with nice -n 19.
"""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = os.getenv('URL', 'http://127.0.0.1:8297/design/liftlook')
OUT = Path(os.environ.get('SHOTS', '/var/lib/euler/.hermes/cache/scratch/liftB'))
OUT.mkdir(parents=True, exist_ok=True)
NUMS = [int(n) for n in os.getenv('NUMS', '11,12,13,14,15,16,17,18,19,20').split(',')]
report = {'versions': [], 'gallery': []}
with sync_playwright() as pw:
    b = pw.chromium.launch(
        executable_path='/etc/profiles/per-user/euler/bin/chromium',
        args=['--no-sandbox', '--mute-audio'])
    try:
        p = b.new_page(viewport={'width': 393, 'height': 851},
                       device_scale_factor=2.75, has_touch=True)
        errors = []
        p.on('pageerror', lambda e: errors.append(str(e)))
        p.on('console', lambda m: errors.append(m.text)
             if m.type == 'error' else None)

        def tap(selector):
            box = p.locator(selector).bounding_box()
            assert box
            p.touchscreen.tap(box['x'] + box['width'] / 2,
                              box['y'] + box['height'] / 2)

        def settle():
            p.wait_for_function("window.lift && window.demo && !nav.state().busy")
            p.wait_for_timeout(1100)

        def audit():
            a = p.evaluate('''() => ({
              keys: lift.keys(), M: lift.state().M,
              buttons: [...document.querySelectorAll('[data-vault]')]
                .map(b => b.dataset.vault),
              open: demo.state().open,
              ground: document.querySelector('[data-vault="play:0"]')
                .getAttribute('aria-label'),
              width: document.documentElement.scrollWidth,
              canvas: [...document.querySelectorAll('.liftcanvas')]
                .map(c => ({dpr: c.width / c.clientWidth})),
              pal: document.documentElement.dataset.palette
            })''')
            assert a['keys'] == a['buttons']
            assert a['M'] == a['open'] == len(a['keys'])
            assert a['keys'] == [f'play:{i}' for i in range(a['open'])]
            assert a['ground'].startswith('G:') and 'Line' in a['ground']
            assert a['width'] == p.viewport_size['width']
            assert len(a['canvas']) == 1 and a['canvas'][0]['dpr'] <= 2
            return a

        for n in NUMS:
            errors.clear()
            p.set_viewport_size({'width': 393, 'height': 851})
            p.goto(f'{BASE}/{n:02d}.html?p=mid&pal=13')
            settle()
            r = {'n': n, 'presets': {}}
            for preset, count in [('early', 3), ('mid', 12), ('late', 27)]:
                tap(f'[data-p="{preset}"]')
                settle()
                a = audit()
                assert a['open'] == count, a
                r['presets'][preset] = a
            tap('[data-p="early"]')
            settle()
            old = audit()['open']
            tap('[data-unlock]')
            settle()
            assert audit()['open'] > old
            r['unlock'] = audit()['keys']
            # Ride to the shop with a shaft touch, then touch its real door.
            p.touchscreen.tap(34, 171)
            p.wait_for_function("lift.state().pos === -1 && lift.state().phase === 'idle'",
                                timeout=6000)
            p.screenshot(path=str(OUT / f'{n:02d}-shop.jpg'), quality=85)
            tap('[data-shop]')
            p.wait_for_function("nav.state().screen === 'shop' && !nav.state().busy",
                                timeout=6000)
            tap('.back')
            settle()
            assert p.evaluate('lift.pos()') == -1
            r['touch_shop_back'] = True
            # Real touch on G, rather than a JavaScript navigation hook.
            tap('[data-vault="play:0"]')
            p.wait_for_function("nav.state().screen === 'level' && !nav.state().busy",
                                timeout=6000)
            tap('.back')
            settle()
            assert p.evaluate('lift.pos()') == 0
            r['touch_ground_back'] = True
            for width, height in [(360, 740), (1280, 900)]:
                p.set_viewport_size({'width': width, 'height': height})
                tap('[data-p="mid"]')
                settle()
                audit()
                p.screenshot(path=str(OUT / f'{n:02d}-{width}.jpg'), quality=85)
            r['errors'] = list(errors)
            assert not errors, errors
            report['versions'].append(r)
            print(n, 'touch, presets, frontier, fit OK', flush=True)

        p.set_viewport_size({'width': 393, 'height': 851})
        for pal in ['13', '14', '08']:
            errors.clear()
            p.goto(BASE + f'/?pal={pal}')
            p.wait_for_function('window.galleryTiles && galleryTiles().length === 21')
            p.wait_for_timeout(1400)
            assert p.locator('.soon').count() == 0
            for idx in [0, 10, 20]:
                p.locator('figure').nth(idx).scroll_into_view_if_needed()
                p.wait_for_timeout(900)
                tiles = p.evaluate('galleryTiles()')
                assert sum(t['running'] for t in tiles) == 1
                assert p.locator('iframe').count() == 1
                assert f'pal={pal}' in p.locator('iframe').get_attribute('src')
            assert p.locator('figure .desc').count() == 21
            assert p.evaluate('document.documentElement.scrollWidth') == 393
            assert not errors, errors
            report['gallery'].append({'pal': pal, 'count': len(tiles),
                                       'live': 1, 'errors': list(errors)})
        p.locator('#pal').select_option('13')
        p.wait_for_function('window.galleryTiles && location.search.includes("pal=13")')
        assert p.locator('#pal').input_value() == '13'
        print('Gallery: 21 tiles, one live, all palette routes OK', flush=True)
    finally:
        b.close()
(OUT / 'report.json').write_text(json.dumps(report, indent=2))
