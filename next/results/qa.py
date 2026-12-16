"""Result-screen mockups QA: one headless chromium (nice 19), each
version x outcome at 393x851 (DPR 2): console errors, window.res.check()
(overflowing text, tap targets < 48 px), a screenshot per outcome and a
clean poster (outcome 0, entrance settled) per version.

  uv run --no-project --with websockets python design/results/qa.py
  URL=... SHOTS=... VERSIONS=01,02 (defaults: local :8187, ./shots, all)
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


async def main():
    versions = json.loads((HERE / 'results.json').read_text())
    only = os.getenv('VERSIONS')
    versions = [v for v in versions if v.get('file')
                and (not only or v['file'][:2] in only.split(','))]
    port = 9371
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
            await tab.call('Emulation.setDeviceMetricsOverride', width=393,
                           height=851, deviceScaleFactor=2, mobile=True)
            for v in versions:
                nn = v['file'][:2]
                for o in range(3):
                    await load(tab, f'{BASE}/{v["file"]}?o={o}&t=40')
                    await asyncio.sleep(1.2)
                    issues = await tab.ev('window.res.check()')
                    await tab.shot(OUT / f'{nn}-o{o}.jpg')
                    report.append(dict(v=nn, o=o, errs=list(tab.errs),
                                       issues=issues))
                    print(nn, o, 'errs', len(tab.errs), 'issues', issues,
                          flush=True)
                await tab.call('Emulation.setDeviceMetricsOverride',
                               width=393, height=851, deviceScaleFactor=1,
                               mobile=True)
                await load(tab, f'{BASE}/{v["file"]}?o=0&clean=1&t=40')
                await asyncio.sleep(1.0)
                POSTERS.mkdir(exist_ok=True)
                await tab.shot(POSTERS / f'{nn}.jpg', 72)
                await tab.call('Emulation.setDeviceMetricsOverride',
                               width=393, height=851, deviceScaleFactor=2,
                               mobile=True)
    finally:
        p.terminate()
        p.wait()
    (OUT / 'report.json').write_text(json.dumps(report, indent=1))
    bad = [r for r in report if r['errs'] or r['issues']]
    print('BAD' if bad else 'ALL OK', len(report), 'runs')


asyncio.run(main())
