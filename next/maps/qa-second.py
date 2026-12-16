"""Vault-map QA: one nice'd headless chromium, 393x851 phone.
For each version: no console errors; early / late screenshots; a
mid-reveal screenshot after 'unlock next' (frozen 700 ms in); leak audit
(hotspot count == visible vault count, no digits-of-N or 'locked' text);
a real tap on a vault opens the level placeholder.
NUMS=1,2 limits versions; URL, SHOTS override."""
import asyncio, base64, json, os, subprocess, time, urllib.request, re
from pathlib import Path
from typing import Any
import websockets
BASE = os.getenv('URL', 'http://127.0.0.1:8187/design/maps')
OUT = Path(os.getenv('SHOTS', '/var/lib/euler/.hermes/cache/scratch/maps-qa'))
OUT.mkdir(exist_ok=True, parents=True)
BAD = re.compile(r'\b(locked|lock|of \d+|\d+\s*/\s*\d+|total|remaining)\b', re.I)

class Tab:
    def __init__(s, ws): s.ws, s.i, s.errs = ws, 0, []
    async def call(s, m, **p):
        s.i += 1; await s.ws.send(json.dumps(dict(id=s.i, method=m, params=p)))
        while True:
            r = json.loads(await s.ws.recv())
            if r.get('method') == 'Runtime.exceptionThrown': s.errs.append(r['params'])
            if r.get('method') == 'Log.entryAdded' and r['params']['entry']['level'] == 'error':
                s.errs.append(r['params']['entry'])
            if r.get('method') == 'Runtime.consoleAPICalled' and r['params']['type'] == 'error':
                s.errs.append(r['params'])
            if r.get('id') == s.i:
                assert 'error' not in r, r
                return r.get('result', {})
    async def ev(s, e):
        r = await s.call('Runtime.evaluate', expression=e, returnByValue=True, awaitPromise=True)
        assert 'exceptionDetails' not in r, r
        return r.get('result', {}).get('value')
    async def shot(s, path):
        r = await s.call('Page.captureScreenshot', format='jpeg', quality=72)
        path.write_bytes(base64.b64decode(r['data']))
    async def tap(s, x, y):
        for t in ('mousePressed', 'mouseReleased'):
            await s.call('Input.dispatchMouseEvent', type=t, x=x, y=y, button='left', clickCount=1)

async def run():
    import socket
    with socket.socket() as sock:
        sock.bind(('127.0.0.1', 0))
        port = sock.getsockname()[1]
    p = subprocess.Popen(['nice', '-n', '19', 'chromium', '--headless=new',
        '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist',
        f'--remote-debugging-port={port}', '--user-data-dir=' + str(OUT / 'profile'),
        'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    rep = []
    try:
        for _ in range(80):
            try:
                pages = json.load(urllib.request.urlopen(f'http://127.0.0.1:{port}/json'))
                page = next(q for q in pages if q['type'] == 'page'); break
            except Exception: time.sleep(.2)
        async with websockets.connect(page['webSocketDebuggerUrl'], max_size=2**27) as ws:
            t = Tab(ws)
            await t.call('Runtime.enable'); await t.call('Log.enable'); await t.call('Page.enable')
            await t.call('Emulation.setDeviceMetricsOverride', width=393, height=851,
                         deviceScaleFactor=2, mobile=True)
            nums = [int(n) for n in os.getenv('NUMS', '11,12,13,14,15,16,17,18,19,20').split(',')]
            for n in nums:
                res: dict[str, Any] = {'n': n}
                t.errs = []
                for preset in ('early', 'late'):
                    await t.call('Page.navigate', url=f'{BASE}/{n:02d}.html?p={preset}')
                    for _ in range(40):
                        await asyncio.sleep(.25)
                        if await t.ev('!!window.map'): break
                    await asyncio.sleep(1.2)
                    a = await t.ev('JSON.stringify(window.map && map.audit())')
                    a = json.loads(a) if a else None
                    assert a, f'{n}: no window.map'
                    res[preset] = {'visible': a['visible'], 'hot': a['hotspots']}
                    res[preset]['leak'] = BAD.findall(a['text'])
                    res[preset]['ok'] = a['visible'] == a['hotspots'] and not res[preset]['leak']
                    await t.shot(OUT / f'{n:02d}-{preset}.jpg')
                # mid reveal from mid preset
                await t.call('Page.navigate', url=f'{BASE}/{n:02d}.html?p=mid')
                await asyncio.sleep(2)
                before = await t.ev('map.audit().visible')
                fresh = await t.ev('map.unlockNext()')
                await asyncio.sleep(.05)
                await t.ev('map.freeze(750)')
                await asyncio.sleep(.5)
                await t.shot(OUT / f'{n:02d}-reveal.jpg')
                await t.ev('map.freeze(null)')
                await asyncio.sleep(2)
                after = await t.ev('JSON.stringify(map.audit())'); after = json.loads(after)
                res['reveal'] = {'before': before, 'fresh': len(fresh), 'after': after['visible'],
                                 'hot': after['hotspots']}
                await t.shot(OUT / f'{n:02d}-after.jpg')
                # real tap on a visible hotspot
                r = await t.ev('''(() => { const bs=[...document.querySelectorAll('[data-vault]')];
                  for (const b of bs) { const r=b.getBoundingClientRect();
                    const x=r.left+r.width/2, y=r.top+r.height/2;
                    if (y>170 && y<innerHeight-140 && x>10 && x<innerWidth-10 &&
                        document.elementFromPoint(x,y)===b) return [x,y,b.dataset.vault]; }
                  return null; })()''')
                res['tap'] = None
                if r:
                    await t.tap(r[0], r[1]); await asyncio.sleep(.8)
                    res['tap'] = await t.ev('!!document.querySelector(".ph") && map.inLevel')
                    await t.shot(OUT / f'{n:02d}-level.jpg')
                res['errs'] = [str(e)[:200] for e in t.errs]
                rep.append(res); print(json.dumps(res), flush=True)
                assert res['early']['ok'] and res['late']['ok'], res
                assert res['tap'] and not res['errs'], res
                assert after['visible'] == before + len(fresh), res
                assert after['hotspots'] == after['visible'], res
    finally:
        p.terminate(); p.wait()
    (OUT / 'report.json').write_text(json.dumps(rep, indent=1))
asyncio.run(run())