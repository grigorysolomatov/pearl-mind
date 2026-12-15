"""Real browser input smoke test. Run with uv --with playwright."""
import json
import math
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT = Path(os.environ.get('SHOTS', '/var/lib/euler/.hermes/kanban/boards/'
    'ball-twister/workspaces/t_48277314/shots'))
OUT.mkdir(parents=True, exist_ok=True)
URL = os.environ.get('URL', 'http://127.0.0.1:8187/design/neon-game/')

with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path='/etc/profiles/per-user/'
        'euler/bin/chromium', headless=True, args=['--no-sandbox',
        *(['--use-angle=vulkan', '--enable-features=Vulkan',
            '--ignore-gpu-blocklist'] if os.environ.get('GPU') else
           ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'])])
    page = browser.new_page(viewport={'width': 412, 'height': 860},
        device_scale_factor=1, has_touch=True, is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error'
        else None)
    page.goto(URL)
    page.bring_to_front()
    page.wait_for_function('window.nav && !nav.state().busy')

    def tap(sel):
        r = page.locator(sel).bounding_box()
        assert r, sel
        page.touchscreen.tap(r['x'] + r['width']/2, r['y'] + r['height']/2)
        page.wait_for_timeout(80)
        page.wait_for_function('!nav.state().busy')
        page.wait_for_timeout(50)

    def shot(name):
        page.screenshot(path=str(OUT / (name + '.png')))

    shot('menu')
    tap('[data-go="learn"]')
    assert page.locator('.lv').count() == 1
    tap('.lv')
    page.wait_for_function('window.neon && neon.state().level')
    st = page.evaluate('neon.state()')
    assert st['id'] == 'line'
    x, y, cell = st['geometry']['x'], st['geometry']['y'], st['geometry']['cell']
    page.touchscreen.tap(x+3*cell, y+3*cell)
    page.wait_for_timeout(300)
    shot('wheel')
    # Real held wheel drag: radius one cell, clockwise quarter.
    px, py = x+3*cell, y+3*cell
    page.mouse.move(px+cell, py)
    page.mouse.down()
    for i in range(1, 13):
        a = math.pi/2*i/12
        page.mouse.move(px+cell*math.cos(a), py+cell*math.sin(a))
        page.wait_for_timeout(35)
        if i == 6:
            shot('mid-move')
    page.wait_for_timeout(160)
    page.mouse.up()
    page.wait_for_timeout(600)
    assert page.evaluate('neon.state().solved')
    assert not page.locator('.wheel.on').count()
    page.wait_for_timeout(450)
    assert page.locator('.wheel').evaluate(
        "n=>new DOMMatrix(getComputedStyle(n).transform).a") == 0
    page.wait_for_timeout(800)
    assert page.evaluate('window.cel.running()')
    assert page.locator('#celebration').count() == 1
    shot('celebration')
    page.wait_for_function('!window.cel.running()', timeout=6000)
    tap('[data-action="submit"]')
    assert page.locator('section[data-screen="result"]').count() == 1
    assert not page.locator('.receipt').inner_text().find('\n0s ·') >= 0
    shot('result')
    tap('[data-action="next"]')
    assert page.evaluate('neon.state().id') != 'line'
    tap('[data-back]')
    assert page.locator('.lv').count() == 2
    tap('[data-back]')
    tap('[data-go="play"]')
    assert page.locator('.lv').count() == 3
    shot('play')
    tap('[data-back]')
    tap('[data-go="daily"]')
    tap('.lv')
    assert page.evaluate('neon.state().list') == 'daily'
    tap('[data-back]')
    tap('[data-back]')
    tap('[data-go="settings"]')
    tap('[data-toggle="sound"]')
    assert page.locator('[data-toggle="sound"]').get_attribute('aria-pressed') == 'false'
    timings = page.evaluate('window.neonTimings')
    page.reload()
    page.wait_for_function('window.nav && !nav.state().busy')
    tap('[data-go="learn"]')
    assert page.locator('.lv').count() == 2
    tap('[data-back]')
    tap('[data-go="settings"]')
    assert page.locator('[data-toggle="sound"]').get_attribute('aria-pressed') == 'false'
    assert not page.locator('[data-locked], .lock').count()
    assert not errors, errors
    report = {'errors': errors, 'timings': timings + page.evaluate('window.neonTimings'),
        'passed': True}
    (OUT / 'qa.json').write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))
    browser.close()