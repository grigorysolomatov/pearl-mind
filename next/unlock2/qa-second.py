import asyncio, base64, json, os, subprocess, time, urllib.request
from pathlib import Path
import websockets
BASE = os.getenv('URL', 'http://127.0.0.1:8187/design/unlock2')
OUT = Path(os.getenv('SHOTS', str(Path(__file__).parent / 'shots')))
OUT.mkdir(exist_ok=True, parents=True)
class Tab:
    def __init__(self, ws):
        self.ws, self.i, self.errs = ws, 0, []
    async def call(self, method, **params):
        self.i += 1
        await self.ws.send(json.dumps(dict(id=self.i, method=method,
                                          params=params)))
        while True:
            r = json.loads(await self.ws.recv())
            if r.get('method') == 'Runtime.exceptionThrown':
                self.errs.append(r['params'])
            if r.get('method') == 'Log.entryAdded':
                if r['params']['entry']['level'] == 'error':
                    self.errs.append(r['params']['entry'])
            if r.get('method') == 'Runtime.consoleAPICalled':
                if r['params']['type'] == 'error':
                    self.errs.append(r['params'])
            if r.get('id') == self.i:
                assert 'error' not in r, r
                return r.get('result', {})
    async def ev(self, expression):
        r = await self.call('Runtime.evaluate', expression=expression,
                            returnByValue=True, awaitPromise=True)
        assert 'exceptionDetails' not in r, r
        return r.get('result', {}).get('value')
    async def shot(self, path):
        r = await self.call('Page.captureScreenshot', format='jpeg',
                            quality=75)
        path.write_bytes(base64.b64decode(r['data']))
async def main():
    p = subprocess.Popen(['nice', '-n', '19', 'chromium', '--headless=new',
        '--use-angle=vulkan', '--enable-features=Vulkan',
        '--ignore-gpu-blocklist', '--remote-debugging-port=9364',
        '--user-data-dir=' + str(OUT / 'profile'), 'about:blank'],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    results = []
    try:
        for _ in range(60):
            try:
                pages = json.load(urllib.request.urlopen(
                    'http://127.0.0.1:9364/json'))
                page = next(q for q in pages if q['type'] == 'page')
                break
            except Exception:
                time.sleep(.2)
        async with websockets.connect(page['webSocketDebuggerUrl'],
                                      max_size=2**27) as ws:
            t = Tab(ws)
            await t.call('Runtime.enable')
            await t.call('Log.enable')
            await t.call('Emulation.setDeviceMetricsOverride', width=393,
                         height=851, deviceScaleFactor=2.75, mobile=True)
            nums = [int(n) for n in os.getenv('NUMS',
                     '11,12,13,14,15,16,17,18,19,20').split(',')]
            for n in nums:
                t.errs = []
                await t.call('Page.navigate', url=f'{BASE}/{n:02}.html?t=0')
                await t.call('Page.bringToFront')
                await asyncio.sleep(.6)
                assert await t.ev('typeof cel?.inspect'), 'Missing stage'
                state = await t.ev('cel.inspect()')
                assert state['orphanLights'] == 0, (n, state)
                P = await t.ev('cel.beats()')
                assert 2.5 <= P['door']['t1'] - P['acc'] <= 4, (n, P)
                stages = [('first', P['idle0']), ('100ms', P['idle0']+.1),
                          ('closed', -.5), ('accepted', P['acc'] + .2)]
                for name in ['trace', 'glow', 'readout', 'rings', 'vanish',
                             'door']:
                    if name in P:
                        stages.append((name, (P[name]['t0']+P[name]['t1'])/2))
                stages += [('gone', P['door']['t0']), ('open', P['end'])]
                for name, at in stages:
                    await t.ev(f'cel.hold({at})')
                    state = await t.ev('cel.inspect()')
                    assert state['errs'] == [] and t.errs == [], (n, state, t.errs)
                    assert state['canvases'] == 1 and state['dpr'] <= 2
                    if name in ['first', '100ms']:
                        assert state['balls'] == 49, (n,name,state)
                        pixels = await t.ev('cel.pix()')
                        assert pixels == 49, (n,name,pixels)
                    if name in ['gone', 'open']:
                        assert state['balls'] == 0, (n, name, state)
                    await t.shot(OUT / f'{n:02}-{name}.jpg')
                results.append(dict(n=n, duration=P['door']['t1'],
                    accept_to_open=P['door']['t1']-P['acc'],
                    first_visible=49, at_100ms_visible=49,
                    stages=len(stages), errors=t.errs))
                (OUT / 'results.json').write_text(json.dumps(results, indent=2))
                print(results[-1], flush=True)
            await t.call('Page.navigate', url=BASE + '/?v=ag1')
            await asyncio.sleep(1)
            counts = await t.ev('({figures:document.querySelectorAll("figure").length,frames:document.querySelectorAll("iframe").length,coming:document.querySelectorAll(".soon").length})')
            assert counts == dict(figures=20,frames=1,coming=0), counts
            print('gallery', counts, flush=True)
            await t.shot(OUT / 'gallery.jpg')
    finally:
        p.terminate()
        p.wait(timeout=15)
if __name__ == '__main__':
    asyncio.run(main())