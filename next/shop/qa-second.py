"""Shop QA: one nice'd headless chromium (fresh port), 393x851 DPR 2.
Per version: browse (after intro), coin-in (mid payout), buy sheet,
bought (after confirm), broke (deny toast); console errors; check().
Gallery: one live tile, no errors. NUMS=1,2 ; URL ; SHOTS."""
import asyncio, base64, json, os, socket, subprocess, time, urllib.request
from pathlib import Path
import websockets
BASE = os.getenv('URL', 'http://127.0.0.1:8187/design/shop')
OUT = Path(os.getenv('SHOTS', os.environ.get('HERMES_KANBAN_WORKSPACE', '.') + '/qa-second'))
OUT.mkdir(exist_ok=True, parents=True)

class Tab:
    def __init__(s, ws): s.ws, s.i, s.errs = ws, 0, []
    async def call(s, m, **p):
        s.i += 1; await s.ws.send(json.dumps(dict(id=s.i, method=m, params=p)))
        while True:
            r = json.loads(await s.ws.recv())
            mth = r.get('method')
            if mth == 'Runtime.exceptionThrown': s.errs.append(str(r['params'])[:300])
            if mth == 'Log.entryAdded' and r['params']['entry']['level'] == 'error':
                s.errs.append(str(r['params']['entry'])[:300])
            if mth == 'Runtime.consoleAPICalled' and r['params']['type'] == 'error':
                s.errs.append(str(r['params'])[:300])
            if r.get('id') == s.i:
                assert 'error' not in r, r
                return r.get('result', {})
    async def ev(s, e):
        r = await s.call('Runtime.evaluate', expression=e, returnByValue=True, awaitPromise=True)
        if 'exceptionDetails' in r: raise RuntimeError(str(r['exceptionDetails'])[:400])
        return r.get('result', {}).get('value')
    async def shot(s, name):
        r = await s.call('Page.captureScreenshot', format='jpeg', quality=72)
        (OUT / name).write_bytes(base64.b64decode(r['data']))
    async def tap(s, x, y):
        for t in ('mousePressed', 'mouseReleased'):
            await s.call('Input.dispatchMouseEvent', type=t, x=x, y=y, button='left', clickCount=1)
    async def tapsel(s, sel):
        r = await s.ev(f'''(()=>{{const n=[...document.querySelectorAll({json.dumps(sel)})]
          .find(n=>n.getClientRects().length); if(!n) return null;
          const r=n.getBoundingClientRect(); return [r.left+r.width/2, r.top+r.height/2]}})()''')
        if not r: return False
        await s.tap(*r); return True
    async def wait(s, expr, n=60):
        for _ in range(n):
            if await s.ev(expr): return True
            await asyncio.sleep(.2)
        return False

async def run():
    so = socket.socket(); so.bind(('127.0.0.1', 0)); port = so.getsockname()[1]; so.close()
    p = subprocess.Popen(['nice', '-n', '19', 'chromium', '--headless=new',
        '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist',
        '--autoplay-policy=no-user-gesture-required',
        f'--remote-debugging-port={port}', '--user-data-dir=' + str(OUT / 'profile'),
        'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    rep = []
    try:
        page = None
        for _ in range(80):
            try:
                pages = json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json'))
                page = next(q for q in pages if q['type'] == 'page'); break
            except Exception: time.sleep(.2)
        assert page, 'no browser'
        async with websockets.connect(page['webSocketDebuggerUrl'], max_size=2**27) as ws:
            t = Tab(ws)
            for d in ('Runtime', 'Log', 'Page'): await t.call(d + '.enable')
            await t.call('Emulation.setDeviceMetricsOverride', width=393, height=851,
                         deviceScaleFactor=2, mobile=True)
            nums = [int(n) for n in os.getenv('NUMS', '11,12,13,14,15,16,17,18,19,20').split(',')]
            if os.getenv('POSTERS'):
                for n in nums:
                    nn = f'{n:02d}'
                    await t.call('Page.navigate', url=f'{BASE}/{nn}.html?clean=1')
                    assert await t.wait('!!(window.shop && shop.ready)', 60)
                    await asyncio.sleep(1.6); await t.shot(f'poster-{nn}.jpg')
                    print(nn, t.errs, flush=True)
                return
            for n in nums:
                nn = f'{n:02d}'; t.errs = []; res = {'n': n}
                await t.call('Page.navigate', url=f'{BASE}/{nn}.html')
                ok = await t.wait('!!(window.shop && shop.ready)', 60)
                assert ok, f'{nn}: not ready {t.errs}'
                await asyncio.sleep(1.0)
                await t.shot(f'{nn}-browse.jpg')
                res['check'] = await t.ev('shop.check()')
                c0 = await t.ev('shop.state.coins')
                # coin-in via the demo bar's Gold button (real tap)
                await t.tapsel('.demo button:nth-of-type(2)')
                await asyncio.sleep(1.15); await t.shot(f'{nn}-coin.jpg')
                await t.wait('!shop.busy()', 40); await asyncio.sleep(.4)
                res['paid'] = await t.ev('shop.state.coins') - c0
                res['shown'] = await t.ev('document.querySelector("[data-wallet]").textContent')
                # buy decoder with real taps
                inv0 = await t.ev('shop.state.inv.decoder')
                okb = await t.tapsel('[data-buy="decoder"]')
                if not okb:   # versions that select first
                    await t.tapsel('[data-pick="decoder"]'); await asyncio.sleep(.5)
                    okb = await t.tapsel('[data-buy="decoder"]')
                await asyncio.sleep(.5); await t.shot(f'{nn}-sheet.jpg')
                res['sheetcheck'] = await t.ev('shop.check()')
                await t.tapsel('[data-confirm]'); await asyncio.sleep(1.3)
                await t.shot(f'{nn}-bought.jpg')
                res['bought'] = (await t.ev('shop.state.inv.decoder')) - inv0
                res['deducted'] = c0 + 400 - await t.ev('shop.state.coins')
                # broke
                await t.tapsel('.demo button:nth-of-type(4)'); await asyncio.sleep(.4)
                if not await t.tapsel('[data-buy="ghost"]'):
                    await t.tapsel('[data-pick="ghost"]'); await asyncio.sleep(.5)
                    await t.tapsel('[data-buy="ghost"]')
                await asyncio.sleep(.5); await t.shot(f'{nn}-broke.jpg')
                res['sheet_when_broke'] = await t.ev('!!document.querySelector(".sheet")')
                res['toast'] = await t.ev('document.querySelector(".toast")?.textContent')
                res['brokecheck'] = await t.ev('shop.check()')
                await t.tapsel('.map-entry')
                await asyncio.sleep(1.5)
                res['errs'] = list(t.errs)
                assert res['paid'] == 400 and res['bought'] == 1, res
                assert res['deducted'] == 250, res
                assert not res['sheet_when_broke'], res
                assert 'Not enough coins' in (res['toast'] or ''), res
                assert not any(res[x] for x in
                    ['check', 'sheetcheck', 'brokecheck', 'errs']), res
                rep.append(res); print(json.dumps(res), flush=True)
            # Desktop and smaller-phone layout, all options/tier choices.
            for width, height in [(1280, 900), (360, 740)]:
                await t.call('Emulation.setDeviceMetricsOverride', width=width,
                             height=height, deviceScaleFactor=1, mobile=False)
                for n in nums:
                    t.errs = []
                    await t.call('Page.navigate', url=f'{BASE}/{n:02d}.html')
                    assert await t.wait('window.shop?.ready')
                    await asyncio.sleep(.9)
                    checks = await t.ev('shop.check()')
                    assert not checks, (n, width, checks)
                    assert not t.errs, (n, width, t.errs)
                    await t.shot(f'{n}-{width}.jpg')
            if os.getenv('GALLERY', '1') == '1':
                t.errs = []
                await t.call('Page.navigate', url=f'{BASE}/index.html')
                await asyncio.sleep(4)
                g = await t.ev('JSON.stringify(window.galleryTiles && galleryTiles())')
                await t.shot('gallery.jpg')
                tiles = json.loads(g)
                assert len(tiles) == 20 and sum(x['running'] for x in tiles) == 1
                assert not t.errs, t.errs
                print(json.dumps({'gallery': tiles, 'errs': t.errs}), flush=True)
                (OUT / 'report.json').write_text(json.dumps({
                    'versions': rep, 'gallery': tiles,
                    'layouts': ['393x851 DPR2', '360x740', '1280x900']}, indent=2))
    finally:
        p.terminate()
        try: p.wait(5)
        except Exception: p.kill()
    return rep

asyncio.run(run())