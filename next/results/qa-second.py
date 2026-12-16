"""Second-set QA: actual outcome taps at phone and desktop sizes,
plus the complete gallery with exactly one active tile.

Run with uv --with websockets; URL and SHOTS override local defaults.
"""
import asyncio, base64, json, os, subprocess, time, urllib.request
from pathlib import Path
import websockets

HERE = Path(__file__).parent
BASE = os.getenv('URL', 'http://127.0.0.1:8187/design/results')
OUT = Path(os.getenv('SHOTS', str(HERE / 'shots')))
OUT.mkdir(exist_ok=True, parents=True)
POSTERS = HERE / 'posters'


class Tab:
    def __init__(self, ws):
        self.ws, self.i, self.errs = ws, 0, []

    async def call(self, method, **params):
        self.i += 1
        await self.ws.send(json.dumps(dict(id=self.i, method=method,
                                           params=params)))
        while True:
            r = json.loads(await self.ws.recv())
            m = r.get('method')
            if m == 'Runtime.exceptionThrown':
                self.errs.append(str(r['params'])[:300])
            if m == 'Log.entryAdded' and \
                    r['params']['entry']['level'] == 'error':
                self.errs.append(str(r['params']['entry'])[:300])
            if m == 'Runtime.consoleAPICalled' and \
                    r['params']['type'] == 'error':
                self.errs.append(str(r['params'])[:300])
            if r.get('id') == self.i:
                assert 'error' not in r, r
                return r.get('result', {})

    async def ev(self, expression):
        r = await self.call('Runtime.evaluate', expression=expression,
                            returnByValue=True, awaitPromise=True)
        assert 'exceptionDetails' not in r, r
        return r.get('result', {}).get('value')

    async def shot(self, path, quality=80):
        r = await self.call('Page.captureScreenshot', format='jpeg',
                            quality=quality)
        path.write_bytes(base64.b64decode(r['data']))


async def load(tab, url):
    tab.errs.clear()
    await tab.call('Page.navigate', url=url)
    for _ in range(100):
        await asyncio.sleep(.1)
        try:
            if await tab.ev('!!(window.res && window.res.ready)'):
                break
        except AssertionError:
            pass
    else:
        tab.errs.append('never ready: ' + url)


async def tap(tab, selector):
    pt = await tab.ev(f"(() => {{const r=document.querySelector({json.dumps(selector)}).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]}})()")
    for typ in ('mousePressed', 'mouseReleased'):
        await tab.call('Input.dispatchMouseEvent', type=typ, x=pt[0],
                       y=pt[1], button='left', clickCount=1)


async def main():
    # Allocate a CDP port so unrelated QA cannot capture this session.
    import socket
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    p = subprocess.Popen(['nice', '-n', '19', 'chromium', '--headless=new',
        '--use-angle=vulkan', '--enable-features=Vulkan',
        '--ignore-gpu-blocklist', f'--remote-debugging-port={port}',
        '--user-data-dir=' + str(OUT / 'profile'), 'about:blank'],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    report = []
    try:
        for _ in range(60):
            try:
                pages = json.load(urllib.request.urlopen(
                    f'http://127.0.0.1:{port}/json'))
                page = next(q for q in pages if q['type'] == 'page')
                break
            except Exception:
                time.sleep(.25)
        async with websockets.connect(page['webSocketDebuggerUrl'],
                                      max_size=2**26) as ws:
            tab = Tab(ws)
            for m in ('Runtime.enable', 'Log.enable', 'Page.enable'):
                await tab.call(m)
            for w, h in [(393, 851), (1280, 800)]:
                await tab.call('Emulation.setDeviceMetricsOverride',
                               width=w, height=h, deviceScaleFactor=1,
                               mobile=w < 500)
                for n in range(11, 21):
                    await load(tab, f'{BASE}/{n}.html')
                    await asyncio.sleep(.85)
                    assert not await tab.ev('res.check()')
                    assert not await tab.ev(
                        "document.querySelector('#app').innerText.includes('Best possible')")
                    for o in [1, 2, 0]:
                        await tap(tab, f'.outcomes button:nth-child({o+1})')
                        await asyncio.sleep(.85)
                        assert await tab.ev('res.outcome') == o
                        assert not await tab.ev('res.check()')
                    # Actual controls are deliberately inert gallery mockups.
                    assert await tab.ev("document.querySelectorAll('[data-action]').length") >= 4
                    assert not tab.errs, tab.errs
                    report.append(dict(version=n, width=w, toggles=True,
                                       errors=[], issues=[]))
                await tab.call('Page.navigate', url=BASE + '/')
                await asyncio.sleep(2)
                assert await tab.ev('galleryTiles().length') == 20
                for fraction in [0, .5, 1]:
                    await tab.ev(f'window.scrollTo(0,document.body.scrollHeight*{fraction})')
                    await asyncio.sleep(1)
                    assert await tab.ev('document.querySelectorAll("iframe").length') == 1
                    assert await tab.ev('galleryTiles().filter(t=>t.running).length') == 1
                assert await tab.ev('document.querySelectorAll(".stage.soon").length') == 0
                assert not tab.errs, tab.errs
                await tab.shot(OUT / f'gallery-{w}.jpg')
                print('PASS', w, 'ten layouts / real outcome taps / one live of twenty', flush=True)
    finally:
        p.terminate()
        p.wait()
    (OUT / 'extended-report.json').write_text(json.dumps(report, indent=2))
    print('ALL OK', len(report), 'layout/input cases')


asyncio.run(main())
