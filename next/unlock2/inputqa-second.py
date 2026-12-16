from qa import (asyncio, json, subprocess, time, urllib, websockets,
                Tab, BASE, OUT)
async def test():
    p = subprocess.Popen(['nice', '-n', '19', 'chromium', '--headless=new',
        '--mute-audio', '--use-angle=vulkan', '--enable-features=Vulkan',
        '--ignore-gpu-blocklist', '--remote-debugging-port=9364',
        '--user-data-dir=' + str(OUT / 'profile'), 'about:blank'],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    records = []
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
            for width, height in [(412,860), (1280,800)]:
                await t.call('Emulation.setDeviceMetricsOverride',
                    width=width, height=height, deviceScaleFactor=1,
                    mobile=width < 500)
                for n in range(11,21):
                    t.errs = []
                    await t.call('Page.navigate',
                                 url=f'{BASE}/{n:02}.html?t=0')
                    await asyncio.sleep(.35)
                    await t.ev('cel.hold(cel.total())')
                    s = await t.ev('cel.inspect()')
                    assert s['errs'] == [] and t.errs == [], (n,s,t.errs)
                    assert s['balls'] == 0 and s['orphanLights'] == 0
                    records.append(dict(n=n,width=width,check='layout'))
                    if n in [11,15,18]:
                        await t.ev('cel.hold(0)')
                        await t.shot(OUT / f'{n}-{width}.jpg')
            await t.call('Emulation.setDeviceMetricsOverride', width=393,
                height=851, deviceScaleFactor=2.75, mobile=True)
            for n in range(11,21):
                t.errs=[]
                await t.call('Page.navigate', url=f'{BASE}/{n:02}.html')
                await t.call('Page.bringToFront')
                await asyncio.sleep(.4)
                box = await t.ev('(()=>{let r=document.querySelector("#replay").getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()')
                for typ in ['mousePressed','mouseReleased']:
                    await t.call('Input.dispatchMouseEvent', type=typ,
                        **box, button='left', clickCount=1)
                await asyncio.sleep(4.4)   # past accept in every version
                before = await t.ev('cel.time()')
                assert await t.ev('cel.running()'), (n,before)
                ready = await t.ev('import("./sfx.js").then(m=>m.audio.ready())')
                assert ready, (n,'audio unavailable after real pointer')
                for typ in ['mousePressed','mouseReleased']:
                    await t.call('Input.dispatchMouseEvent', type=typ,
                        x=196,y=350,button='left',clickCount=1)
                await asyncio.sleep(.1)
                assert not await t.ev('cel.running()'), n
                assert await t.ev('cel.time() >= cel.total()'), n
                await asyncio.sleep(.8)
                assert await t.ev('cel.time() < 0'), n
                assert t.errs == [] and await t.ev('cel.errs') == [], (n,t.errs)
                records.append(dict(n=n,check='real-pointer skip/replay/loop',
                                    audio=ready))
                print(records[-1],flush=True)
            await t.call('Page.navigate', url=BASE+'/')
            await asyncio.sleep(.8)
            for y in [0,1800,3400,5000,0]:
                await t.ev(f'scrollTo(0,{y})')
                await asyncio.sleep(.5)
                nf = await t.ev('document.querySelectorAll("iframe").length')
                # never more than one live tile; 'coming' tiles have none
                assert nf <= 1 and (y or nf == 1), (y, nf)
            records.append(dict(check='gallery-scroll one-live-tile'))
            (OUT/'input-results.json').write_text(json.dumps(records,indent=2))
            print('PASS',len(records),'checks',flush=True)
    finally:
        p.terminate(); p.wait(timeout=15)
asyncio.run(test())