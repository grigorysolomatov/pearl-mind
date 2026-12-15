"""Phone look regression: actual taps, drag, palette and backdrop checks."""
import json
import math
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

out = Path(os.environ['SHOTS'])
out.mkdir(parents=True, exist_ok=True)
url = os.environ.get('URL', 'http://127.0.0.1:8187/design/neon-game/')
with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path='/etc/profiles/per-user/euler/bin/chromium',
        args=['--no-sandbox', '--use-angle=vulkan',
              '--enable-features=Vulkan', '--ignore-gpu-blocklist'])
    page = browser.new_page(viewport={'width': 393, 'height': 851},
                            device_scale_factor=2.75, has_touch=True,
                            is_mobile=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text)
            if m.type == 'error' else None)
    page.goto(url)
    page.bring_to_front()
    page.wait_for_function('window.nav && !nav.state().busy')

    def tap(sel):
        box = page.locator(sel).bounding_box()
        page.touchscreen.tap(box['x'] + box['width']/2,
                             box['y'] + box['height']/2)
        page.wait_for_timeout(100)
        page.wait_for_function('!nav.state().busy')

    def sources(sel='.game-head .thumb'):
        return page.locator(sel).evaluate_all('(ns)=>ns.map(n=>n.src)')

    def shot(name):
        page.screenshot(path=str(out / (name + '.png')))

    tap('[data-go="learn"]')
    tap('.lv')
    first = sources()
    shot('line')
    assert page.evaluate('bg.ok && !bg.errs.length')
    motion = page.evaluate('bg.motion(600)')
    assert motion > 0, motion
    assert page.locator('#bg').evaluate(
        'n=>getComputedStyle(n).opacity') == '0.48'
    assert page.locator('.game-head path').get_attribute('stroke-width') == '3.2'
    state = page.evaluate('neon.state()')
    geo = state['geometry']
    cell = geo['cell']
    x, y = geo['x'] + 3*cell, geo['y'] + 3*cell
    page.touchscreen.tap(x, y)
    page.wait_for_timeout(500)
    page.mouse.move(x+cell, y)
    page.mouse.down()
    for i in range(1, 13):
        angle = math.pi/2*i/12
        page.mouse.move(x+cell*math.cos(angle), y+cell*math.sin(angle))
        page.wait_for_timeout(35)
    page.wait_for_timeout(160)
    page.mouse.up()
    page.wait_for_timeout(2200)
    assert page.evaluate('neon.state().solved')
    tap('[data-action="submit"]')
    assert sources('.receipt-body > .pair .thumb') == first
    shot('receipt')
    tap('[data-action="retry"]')
    assert sources() == first
    tap('[data-back]')
    tap('[data-back]')
    tap('[data-go="play"]')
    ids = ['line']
    for i in range(2):
        tap(f'.lv:nth-child({i+1})')
        ids.append(page.evaluate('neon.state().id'))
        shot('play-' + str(i+1))
        assert sources() != first
        tap('[data-back]')
    # All content shares palette-aware sprites, including cached thumbnails.
    palette_check = page.evaluate('''async () => {
      const {paletteFor} = await import('./palette.js?v=neon8');
      const {LEARN,PLAY,DAILY} = await import('./levels.js?v=neon8');
      const linear = x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4;
      const lum = c => c.map(v=>linear(1-Math.exp(-v*1.4*1.2)))
        .reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0);
      const rows = [...LEARN,...PLAY,...DAILY].map(l=>{
        const p=paletteFor(l.id);
        return {id:l.id,contrast:(lum(p.light)+.05)/(lum(p.dark)+.05),
          stable:JSON.stringify(p)===JSON.stringify(paletteFor(l.id))};
      });
      return {count:rows.length,minContrast:Math.min(...rows.map(r=>r.contrast)),
        stable:rows.every(r=>r.stable)};
    }''')
    assert palette_check['minContrast'] >= 3
    assert palette_check['stable']
    assert not errors, errors
    report = dict(ids=ids, errors=errors, palette=palette_check,
                  backgroundMotion=motion, realInputWin=True,
                  viewport=[393, 851, 2.75])
    (out/'look-qa.json').write_text(json.dumps(report, indent=2))
    print(json.dumps(report, indent=2))
    browser.close()
