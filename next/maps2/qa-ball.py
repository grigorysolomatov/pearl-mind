"""Thumbnail legibility + gallery check (one nice'd headless chromium,
393x851). For every version: the smallest preview size it draws (from the
pre-rendered pair canvases in lib/plan.js) and the measured core diameter
of one ball at that size (CSS px, target >= 6). Then the gallery: no
console errors and exactly one live tile. URL, NUMS override."""
import asyncio, json, os, socket, subprocess, time, urllib.request
import websockets
BASE = os.getenv('URL', 'http://127.0.0.1:8187/design/maps2')

async def main():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]
    s.close()
    prof = f'/var/lib/euler/.hermes/cache/scratch/maps2-ball-{port}'
    p = subprocess.Popen(['nice', '-n', '19', 'chromium', '--headless=new',
        f'--remote-debugging-port={port}', '--user-data-dir=' + prof,
        'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    out = {}
    try:
        page = None
        for _ in range(80):
            try:
                pages = json.load(urllib.request.urlopen(
                    f'http://127.0.0.1:{port}/json'))
                page = next(q for q in pages if q['type'] == 'page'); break
            except Exception: time.sleep(.2)
        assert page, 'chromium did not start'
        async with websockets.connect(page['webSocketDebuggerUrl'],
                                      max_size=2**26) as ws:
            i = 0; errs = []
            async def call(m, **kw):
                nonlocal i; i += 1
                await ws.send(json.dumps(dict(id=i, method=m, params=kw)))
                while True:
                    r = json.loads(await ws.recv())
                    if r.get('method') == 'Runtime.exceptionThrown':
                        errs.append(str(r['params'])[:200])
                    if (r.get('method') == 'Runtime.consoleAPICalled'
                            and r['params']['type'] == 'error'):
                        errs.append(str(r['params'])[:200])
                    if r.get('id') == i: return r.get('result', {})
            async def ev(e):
                r = await call('Runtime.evaluate', expression=e,
                               returnByValue=True, awaitPromise=True)
                assert 'exceptionDetails' not in r, r
                return r['result'].get('value')
            await call('Runtime.enable'); await call('Page.enable')
            await call('Emulation.setDeviceMetricsOverride', width=393,
                       height=851, deviceScaleFactor=2, mobile=True)
            nums = [int(n) for n in os.getenv('NUMS',
                    '1,2,3,4,5,6,7,8,9,10').split(',')]
            for n in nums:
                await call('Page.navigate', url=f'{BASE}/{n:02d}.html?p=late')
                for _ in range(40):
                    await asyncio.sleep(.25)
                    if await ev('!!window.map'): break
                await asyncio.sleep(1.5)
                r = await ev('''(async () => {
                  const P = await import(new URL('lib/plan.js?v=maps2a', location.href).href);
                  const node = map.kit.visible()[0];
                  const pxs = P.usedPx();
                  const min = Math.min(...pxs);
                  return { pxs, min, ball: P.measureBall(node, min),
                    formula: P.ballPx(min) };
                })()''')
                r['errs'] = list(errs); errs.clear()
                out[n] = r; print(n, json.dumps(r), flush=True)
            await call('Page.navigate', url=f'{BASE}/index.html')
            await asyncio.sleep(4)
            g = await ev('JSON.stringify(galleryTiles())')
            live = sum(1 for t in json.loads(g) if t['running'])
            out['gallery'] = {'live': live, 'errs': list(errs)}
            print('gallery', out['gallery'], flush=True)
    finally:
        p.terminate(); p.wait()
    print(json.dumps(out))

asyncio.run(main())
