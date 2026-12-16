"""Assert second-set geometry, input, no-reveal and gallery invariants.
Run nice -n 19 uv run --no-project --with playwright python qa-second.py.
One Chromium process, closed even on failure. URL/SHOTS override paths.
"""
import json
import os
import re
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = os.getenv('URL', 'http://127.0.0.1:8187/design/maps3')
OUT = Path(os.getenv('SHOTS', '/var/lib/euler/.hermes/cache/scratch/maps3-second'))
OUT.mkdir(parents=True, exist_ok=True)
NUMS = list(map(int, os.getenv('NUMS', ','.join(map(str, range(11, 21)))).split(',')))
BAD = re.compile(r'\b(locked|remaining|total|of \d+|\d+\s*/\s*\d+)\b', re.I)
report = []
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path='/etc/profiles/per-user/euler/bin/chromium',
        args=['--no-sandbox', '--use-angle=vulkan',
              '--enable-features=Vulkan', '--ignore-gpu-blocklist',
              '--mute-audio'])
    page = browser.new_page(device_scale_factor=2, has_touch=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text)
            if m.type == 'error' else None)
    page.add_init_script('''window.audioStarts = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...args) {
        window.audioStarts++; return start.apply(this, args);
      };''')

    def audit():
        a = page.evaluate('''(() => ({
          keys: map.kit.visible().map(v => v.key).sort(),
          hits: [...document.querySelectorAll('[data-vault]')]
            .map(b => b.dataset.vault).sort(),
          state: lift.state(), variant: elevatorVariant(),
          text: map.audit().text
        }))()''')
        assert a['keys'] == a['hits'], a
        assert len(set(a['keys'])) == a['state']['M'], a
        assert not BAD.findall(a['text']), a
        assert a['variant']['dpr'] <= 2, a
        assert a['variant']['previewDirection'] == 'right', a
        return a

    def click(selector):
        box = page.locator(selector).bounding_box()
        assert box, selector
        page.mouse.click(box['x'] + box['width'] / 2,
                         box['y'] + box['height'] / 2)

    try:
        for width, height in [(360, 740), (1280, 800)]:
            page.set_viewport_size({'width': width, 'height': height})
            for n in NUMS:
                errors.clear()
                page.goto(f'{BASE}/{n:02}.html?p=early')
                page.wait_for_function('window.elevatorVariant && window.map')
                page.wait_for_timeout(400)
                a = audit()
                assert a['state']['pos'] == 0, a
                click('[data-p="late"]')
                page.wait_for_timeout(350)
                late = audit()
                assert len(late['keys']) > len(a['keys'])
                # Car-to-scroll gesture in the physical travel direction.
                car = page.evaluate('lift.carAt()')
                sign = -1 if a['variant']['dir'] == 'up' else 1
                page.mouse.move(car['x'], car['y'])
                page.mouse.down()
                page.mouse.move(car['x'], car['y'] + sign * 90, steps=10)
                page.mouse.up()
                page.wait_for_timeout(800)
                assert page.evaluate('lift.pos()') > 0
                click('[data-p="mid"]')
                page.wait_for_timeout(300)
                # Real tap reaches a floor after a ride and door opening.
                hit = page.evaluate('''(() => {
                  for (const b of document.querySelectorAll('[data-vault]')) {
                    const r = b.getBoundingClientRect();
                    const x = r.x + r.width / 2, y = r.y + r.height / 2;
                    if (y > 190 && y < innerHeight - 150 &&
                        document.elementFromPoint(x,y) === b)
                      return {x,y,key:b.dataset.vault};
                  }
                })()''')
                assert hit, (n, width)
                page.mouse.click(hit['x'], hit['y'])
                page.wait_for_timeout(550)
                ride = page.evaluate('lift.state()')
                assert ride['phase'] == 'ride', ride
                page.wait_for_timeout(3500)
                assert page.locator('.ph').get_attribute('data-level') == hit['key']
                assert page.evaluate('audioStarts') > 0
                click('.ph .backbtn')
                page.wait_for_timeout(1100)
                assert page.locator('.ph').count() == 0
                assert page.evaluate('lift.state().doors') == 0
                before = audit()
                click('.un')
                page.wait_for_timeout(3300)
                after = audit()
                assert len(after['keys']) > len(before['keys'])
                page.screenshot(path=str(OUT / f'{n:02}-{width}.jpg'), quality=80)
                # Settled posters show actual available vaults, not a reveal.
                if width == 360:
                    page.evaluate('lift.ride(3)')
                    page.wait_for_timeout(2800)
                    page.screenshot(path=str(OUT / f'{n:02}-poster.jpg'), quality=85)
                assert not errors, errors
                report.append({'n': n, 'width': width, 'keys_equal': True,
                               'tap': hit['key'], 'audio': page.evaluate('audioStarts'),
                               'before': len(before['keys']),
                               'after': len(after['keys']), 'errors': list(errors)})
                print(json.dumps(report[-1]), flush=True)
        if os.getenv('GALLERY', '1') == '1':
            errors.clear()
            page.set_viewport_size({'width': 1280, 'height': 900})
            page.goto(BASE + '/?v=second')
            page.wait_for_function('window.galleryTiles && galleryTiles().length === 20')
            page.wait_for_timeout(1800)
            for index in [0, 10, 19]:
                page.locator('figure').nth(index).scroll_into_view_if_needed()
                page.wait_for_timeout(650)
                state = page.evaluate('galleryTiles()')
                assert len(state) == 20
                assert sum(t['running'] for t in state) == 1
                assert page.locator('iframe').count() == 1
                assert page.locator('.soon').count() == 0
            page.screenshot(path=str(OUT / 'gallery.jpg'), quality=80)
            assert not errors, errors
            report.append({'gallery': 20, 'one_live': True, 'errors': list(errors)})
    finally:
        browser.close()
        (OUT / 'report.json').write_text(json.dumps(report, indent=2))
