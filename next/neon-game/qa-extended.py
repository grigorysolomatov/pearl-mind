"""Input, progress, resize and navigation regression checks."""
import json
import math
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

OUT=Path(os.environ.get('SHOTS','/var/lib/euler/.hermes/kanban/boards/'
    'ball-twister/workspaces/t_48277314/shots'))
URL=os.environ.get('URL','http://127.0.0.1:8187/design/neon-game/')
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path='/etc/profiles/per-user/'
        'euler/bin/chromium',args=['--no-sandbox','--use-angle=vulkan',
        '--enable-features=Vulkan','--ignore-gpu-blocklist'])
    page=browser.new_page(viewport={'width':412,'height':860},has_touch=True)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
    page.goto(URL);page.bring_to_front()
    page.wait_for_function('window.nav && !nav.state().busy')
    renderer=page.evaluate('''() => {
      const gl=bg.canvas.getContext('webgl2');
      return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')
        .UNMASKED_RENDERER_WEBGL);
    }''')
    def wait():
        page.wait_for_timeout(80)
        page.wait_for_function('!nav.state().busy')
    def tap(sel):
        r=page.locator(sel).bounding_box();assert r,sel
        page.touchscreen.tap(r['x']+r['width']/2,r['y']+r['height']/2)
        wait()
    def state(): return page.evaluate('neon.state()')
    def pivot(r,c):
        st=state();g=st['geometry']
        page.touchscreen.tap(g['x']+c*g['cell'],g['y']+r*g['cell'])
        page.wait_for_timeout(240)
    def settle():
        page.wait_for_function('!neon.state().animation')
    def drag(angle,delay=40,pause=160,cancel=False):
        st=state();p=st['pivot'];g=st['geometry'];cell=g['cell']
        x=g['x']+p['c']*cell;y=g['y']+p['r']*cell
        page.mouse.move(x+cell,y);page.mouse.down()
        steps=3 if delay==1 else 20
        for i in range(1,steps+1):
            a=angle*i/steps
            page.mouse.move(x+cell*math.cos(a),y+cell*math.sin(a))
            page.wait_for_timeout(delay)
        page.wait_for_timeout(pause);page.mouse.up();settle()
    tap('[data-go="play"]');tap('.lv:first-child')
    before=state()['board'];geometry=state()['geometry']
    pivot(2,3)
    for expected in [1,1,1,0]:
        tap('[data-action="cw"]');settle()
        assert state()['count']==expected,state()
    assert state()['board']==before
    drag(math.pi)
    assert state()['count']==1
    tap('[data-action="undo"]');settle()
    assert state()['board']==before
    assert state()['geometry']==geometry,'Actions must not shift the board'
    pivot(2,3);drag(math.pi/2)
    drag(-math.pi/2)
    assert state()['board']==before and state()['count']==0
    drag(2*math.pi)
    assert state()['board']==before and state()['count']==0
    # A short swipe keeps the established 450 ms completion duration.
    drag(math.pi/4,delay=1,pause=0)
    assert state()['count']==1
    tap('[data-action="undo"]');settle()
    assert state()['board']==before
    # Play's branch unlock is checked by applying the shipped solution
    # through the real pivot and arrow controls, not a solve debug hook.
    solution=page.evaluate("import('./levels.js').then(m=>m.PLAY[0].solution)")
    for r,c,d in solution:
        pivot(r,c)
        tap('[data-action="cw"]' if d>0 else '[data-action="ccw"]')
        settle()
    assert state()['solved'],state()
    page.wait_for_timeout(3600)
    tap('[data-action="submit"]');tap('[data-action="retry"]')
    assert state()['count']==0 and state()['board']==before
    page.keyboard.press('Escape');wait()
    assert page.locator('.lv').count()==4
    page.go_back();wait()
    assert page.evaluate('nav.state().screen')=='main'
    page.go_forward();wait()
    assert page.evaluate('nav.state().screen')=='play'
    tap('[data-back]');tap('[data-go="settings"]')
    tap('[data-toggle="god"]');tap('[data-back]');tap('[data-go="play"]')
    total=page.evaluate("import('./levels.js').then(m=>m.PLAY.length)")
    assert page.locator('.lv').count()==total
    assert not page.locator('[data-locked],.lock').count()
    tap('[data-back]');tap('[data-go="settings"]')
    tap('[data-action="reset"]');tap('[data-action="reset"]')
    tap('[data-back]');tap('[data-go="play"]')
    assert page.locator('.lv').count()==3
    tap('[data-back]')
    layouts=[]
    for w,h in [(360,640),(390,700),(412,860),(1280,800)]:
        page.set_viewport_size({'width':w,'height':h})
        page.wait_for_timeout(200)
        page.screenshot(path=str(OUT/f'menu-{w}.png'))
        tap('[data-go="learn"]')
        rects=page.evaluate('''() => {
          const a=document.querySelector('.title').getBoundingClientRect();
          const b=document.querySelector('.lv').getBoundingClientRect();
          return {headingBottom:a.bottom,pairTop:b.top};
        }''')
        assert rects['headingBottom']<rects['pairTop'],rects
        tap('.lv');pivot(3,3)
        page.screenshot(path=str(OUT/f'level-{w}.png'))
        rects=page.evaluate('''() => [...document.querySelectorAll(
          '.game-head,.board-wrap,.guide,.game-actions')].map(e=>{
          const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom};
        })''')
        assert all(r['top']>=0 and r['bottom']<=h for r in rects),rects
        assert all(rects[i]['bottom']<=rects[i+1]['top']+1
            for i in range(len(rects)-1)),rects
        layouts.append({'w':w,'h':h,'rects':rects})
        tap('[data-back]');tap('[data-back]')
    assert not errors,errors
    report={'passed':True,'renderer':renderer,'layouts':layouts,
        'errors':errors,'timings':page.evaluate('neonTimings')}
    (OUT/'extended-qa.json').write_text(json.dumps(report,indent=2))
    print(json.dumps(report,indent=2))
    browser.close()