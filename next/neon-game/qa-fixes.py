"""Vertical passage, fixed controls and wooden-wheel regression checks."""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(os.environ['SHOTS'])
OUT.mkdir(parents=True, exist_ok=True)
URL = os.environ.get('URL', 'http://127.0.0.1:8187/design/neon-game/')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/etc/profiles/per-user/'
        'euler/bin/chromium', args=['--no-sandbox', '--use-angle=vulkan',
        '--enable-features=Vulkan', '--ignore-gpu-blocklist'])
    results = []
    for w, h, dpr in [(412, 860, 1), (393, 851, 2.75)]:
        page = browser.new_page(viewport={'width': w, 'height': h},
            device_scale_factor=dpr, has_touch=True, is_mobile=True)
        errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('console', lambda m: errors.append(m.text)
            if m.type == 'error' else None)
        page.goto(URL)
        page.bring_to_front()
        page.wait_for_function('window.nav && !nav.state().busy')
        page.evaluate('document.fonts.ready')

        def tap(sel, settle=True):
            r = page.locator(sel).bounding_box()
            page.touchscreen.tap(r['x']+r['width']/2,
                r['y']+r['height']/2)
            if settle:
                page.wait_for_timeout(80)
                page.wait_for_function('!nav.state().busy')

        initial = page.locator('.setbtn').bounding_box()
        assert abs(initial['x']+initial['width']/2-w/2) < .02
        rects = [initial]
        for dest in ['play', 'learn', 'settings']*3:
            tap('[data-go="'+dest+'"]')
            back = page.locator('.back').bounding_box()
            assert abs(back['x']+back['width']/2-w/2) < .02
            tap('[data-back]')
            r = page.locator('.setbtn').bounding_box()
            assert r == initial, (initial, r)
            rects.append(r)

        # Freeze genuine input-triggered WAAPI motion at a known time.
        for sel, direction, name in [('[data-go="learn"]', 1, 'in'),
                ('[data-back]', -1, 'back')]:
            tap(sel, False)
            page.evaluate('''() => {
              for (const a of document.getAnimations()) {
                a.pause(); a.currentTime = 180;
              }
            }''')
            poses = page.evaluate('''() => {
              const s = document.querySelector('.entering');
              return [...s.children].map(n => ({
                tag:n.className,
                y:new DOMMatrix(getComputedStyle(n).transform).m42,
                x:n.getBoundingClientRect().x,
                width:n.getBoundingClientRect().width,
              }));
            }''')
            moving = [p for p in poses if not set(p['tag'].split()) & {'back', 'setbtn'}]
            assert moving and all(p['y']*direction > 0 for p in moving), poses
            assert max(p['y'] for p in moving)-min(p['y'] for p in moving) < .01
            fixed = [p for p in poses if set(p['tag'].split()) & {'back', 'setbtn'}]
            assert all(p['y'] == 0 and abs(p['x']+p['width']/2-w/2)<.02
                for p in fixed)
            page.screenshot(path=str(OUT/f'passage-{name}-{w}.png'))
            page.evaluate('document.getAnimations().forEach(a=>a.play())')
            page.wait_for_function('!nav.state().busy')

        tap('[data-go="learn"]'); tap('.lv')
        st = page.evaluate('neon.state()'); g = st['geometry']
        page.touchscreen.tap(g['x']+3*g['cell'], g['y']+3*g['cell'])
        page.wait_for_timeout(40)
        growing = page.locator('.wheel').evaluate('''n =>
            new DOMMatrix(getComputedStyle(n).transform).a''')
        assert 0 < growing < 1, growing
        page.wait_for_timeout(520)
        assert page.locator('.turn-arrow').count() == 0
        assert page.locator('.wheel .outer').get_attribute('r') == '100'
        assert page.locator('.wheel svg').evaluate(
            "n=>getComputedStyle(n).strokeWidth") == '5px'
        page.screenshot(path=str(OUT/f'wheel-{w}.png'))
        assert not errors, errors
        results.append({'viewport':[w,h,dpr], 'rects':rects,
            'growScale':growing, 'errors':errors})
        page.close()
    (OUT/'fixes-qa.json').write_text(json.dumps(results, indent=2))
    print(json.dumps(results, indent=2))
    browser.close()
