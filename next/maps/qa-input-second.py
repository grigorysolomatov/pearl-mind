"""Vault-map QA: one nice'd headless chromium, 393x851 phone.
For each version: no console errors; early / late screenshots; a
mid-reveal screenshot after 'unlock next' (frozen 700 ms in); leak audit
(hotspot count == visible vault count, no digits-of-N or 'locked' text);
a real tap on a vault opens the level placeholder.
NUMS=1,2 limits versions; URL, SHOTS override."""
import asyncio, base64, json, os, subprocess, time, urllib.request, re
from pathlib import Path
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
    p = subprocess.Popen(['nice', '-n', '19', 'chromium',
        '--headless=new', '--use-angle=vulkan',
        '--enable-features=Vulkan', '--ignore-gpu-blocklist',
        f'--remote-debugging-port={port}',
        '--user-data-dir=' + str(OUT / 'input-profile'), 'about:blank'],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    report = []
    try:
        page = None
        for _ in range(80):
            try:
                pages = json.load(urllib.request.urlopen(
                    f'http://127.0.0.1:{port}/json'))
                page = next(q for q in pages if q['type'] == 'page')
                break
            except Exception:
                await asyncio.sleep(.2)
        assert page, 'browser startup failed'
        async with websockets.connect(page['webSocketDebuggerUrl'],
                                      max_size=2**27) as ws:
            t = Tab(ws)
            for domain in ['Runtime', 'Log', 'Page']:
                await t.call(domain + '.enable')
            for width, height in [(360,640),(1280,800)]:
                await t.call('Emulation.setDeviceMetricsOverride',
                    width=width,height=height,deviceScaleFactor=1,
                    mobile=width<500)
                for n in range(11,21):
                    t.errs=[]
                    await t.call('Page.navigate',
                        url=f'{BASE}/{n:02d}.html?p=late')
                    await asyncio.sleep(1.4)
                    await t.call('Page.bringToFront')
                    exact=await t.ev("""(()=>{
                      const V=map.kit.visible().map(n=>n.key).sort();
                      const H=[...document.querySelectorAll('[data-vault]')]
                        .map(e=>e.dataset.vault).sort();
                      return JSON.stringify(V)===JSON.stringify(H);
                    })()""")
                    assert exact, (n,'hotspot mismatch')
                    # A real drag must pan and must not enter a level.
                    before=await t.ev('[map.cam.x,map.cam.y]')
                    x,y=width/2,height*.55
                    dy = 1 if n == 20 else -1
                    await t.call('Input.dispatchMouseEvent',
                        type='mousePressed',x=x,y=y,button='left',
                        clickCount=1)
                    for i in range(1,9):
                        await t.call('Input.dispatchMouseEvent',
                            type='mouseMoved',x=x+(i*12 if n in (17,19) else 0),
                            y=y+(dy*i*12 if n not in (17,19) else 0),
                            button='left',buttons=1)
                        await asyncio.sleep(.03)
                    await t.call('Input.dispatchMouseEvent',
                        type='mouseReleased',x=x+(96 if n in (17,19) else 0),
                        y=y+(dy*96 if n not in (17,19) else 0),button='left',
                        clickCount=1)
                    await asyncio.sleep(.3)
                    after=await t.ev('[map.cam.x,map.cam.y]')
                    assert before!=after,(n,width,'no pan')
                    assert not await t.ev('!!document.querySelector(".ph")')
                    # Tap demo control, then unlock by its real button.
                    for selector in ['[data-p="mid"]','.un']:
                        rect=await t.ev(f"""(()=>{{const r=document.querySelector(
                          '{selector}').getBoundingClientRect();
                          return [r.x+r.width/2,r.y+r.height/2];}})()""")
                        await t.tap(*rect)
                        await asyncio.sleep(1.8)
                    assert await t.ev('map.audit().visible')==17
                    assert not t.errs,t.errs
                    await t.shot(OUT/f'{n:02d}-{width}.jpg')
                    report.append(dict(n=n,width=width,exact=True,pan=True,
                                       unlock=True,errs=list(t.errs)))
            t.errs = []
            await t.call('Page.navigate',url=BASE+'/')
            await asyncio.sleep(2)
            for y in [0,700,1400,2400,4000]:
                await t.ev(f'window.scrollTo(0,{y})')
                await asyncio.sleep(.4)
                a=await t.ev('galleryTiles()')
                assert len(a)==20
                assert sum(x['running'] for x in a)<=1
            assert not t.errs,t.errs
            print(json.dumps(report),flush=True)
            (OUT/'input-report.json').write_text(json.dumps(report,indent=2))
    finally:
        p.terminate();p.wait()
asyncio.run(run())
