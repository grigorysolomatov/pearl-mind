// Neon presentation of the existing 7x7 twist rules.
import * as E from './engine.js?v=neon22';
import { decodeTurn } from './vendor/board.js?v=neon22';
import { el, pair, action, back, paintBall } from './visuals.js?v=neon22';
import { sfx, settings } from './sfx.js?v=neon22';
// UNLOCK (12-16): Access granted 01 'Typed, four wedges' (unlock2/01).
// An ENTER key under the board lights up when the picture is right;
// pressing it runs trace -> dark balls first -> ACCESS GRANTED typed in
// the lock -> four wedges part -> result. (12-15 celebrations3/04 ran on
// its own at the solve, then Submit; the fireworks.js file is kept.)
import { startCelebration, stopCelebration, mountDoor, armSound }
  from './celebrate.js?v=neon22';

import { paletteFor } from './palette.js?v=neon22';
// SHOP (12-16): gadgets bought in the shop play stored optimal moves.
import { ITEMS, owned, use } from './economy.js?v=neon22';
import { plan, movesFor } from './hints.js?v=neon22';
import { icon } from './shop.js?v=neon22';

const TIPS = new Set(['line']);
const Q = Math.PI / 2, PLAY_MS = 450, SETTLE_MS = 260;
const ease = u => u < .5 ? 4*u*u*u : 1 - (-2*u+2)**3/2;
let activeGame = null;
export const currentGame = () => activeGame;

export function buildLevel(level, list, index) {
  const run = E.createRun(level);
  const palette = paletteFor(level.id);
  const section = el('section', 'screen game');
  section.dataset.screen = 'level';
  const header = el('header', 'game-head');
  header.append(el('h2', 'logo', 'Ball Twister'), pair(level, 64));
  const counter = el('p', 'moves', ''); header.append(counter);
  const wrap = el('div', 'board-wrap');
  const cv = el('canvas', 'board');
  cv.setAttribute('aria-label', 'Twist board. Tap an inner ball, then drag '
    + 'the wheel to turn.');
  cv.setAttribute('role', 'img');
  const wheel = el('div', 'wheel');
  // Wooden wheel geometry: 100 units per cell, no arrow triangles.
  wheel.innerHTML = '<svg viewBox="-120 -120 240 240" '
    + 'aria-hidden="true"><circle class="outer" r="100"/>'
    + '<circle class="rim" r="30"/></svg>';
  const tip = el('p', 'guide', 'Tap a ball to choose a block');
  const actions = el('div', 'game-actions');
  // REDO (12-16): Undo and Redo side by side, mirrored arrows, equal
  // widths so the pair stays centred; a side with nothing to do is dim.
  const ARC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 '
    + '14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg>';
  const undo = action('', 'undo'), redo = action('', 'redo');
  undo.innerHTML = ARC + '<span>Undo</span>';
  redo.innerHTML = '<span>Redo</span>' + ARC;
  undo.setAttribute('aria-label', 'Undo'); redo.setAttribute('aria-label', 'Redo');
  const history = el('div', 'history'); history.append(undo, redo);
  history.hidden = true;
  // No ENTER key (12-16): the door opens by itself once the picture is
  // right. The hidden key keeps the action layout and the enter() path.
  const submit = action('ENTER', 'submit', 'action enter');
  submit.setAttribute('aria-label', 'Enter: open the door');
  let opening = false;
  const watch = action('Watch solution', 'watch'); watch.hidden = !settings.get('god');
  const restart = action('Restart', 'restart'); restart.hidden = true;
  const gadgets = el('div', 'gadgets'); gadgets.hidden = true;
  let gadgetKey = '', hinting = false, ask = null;
  actions.append(submit, history, gadgets, watch, restart, back()); // ENTER first: fixed spot
  wrap.append(cv, wheel);
  section.append(header, wrap, tip, actions);
  const g = cv.getContext('2d');
  // DOOR_AT_START (12-15): the locked door stands round the board from
  // the moment the level opens; solving opens it (celebrate.js).
  const door = mountDoor({ section, geo: () => globalGeometry(), header,
    palette });
  let geometry = { cell: 0, x: 0, y: 0 }, pivot = null;
  let anim = null, drag = null, raf = 0, started = 0, solveAt = 0;
  // LEVEL_ZERO (12-16): only level zero (Line) shows the tap/drag tips.
  let guideIndex = 0, guided = TIPS.has(level.id), disposed = false;
  let watching = false, watchTimer = 0; let shadeKey = '';
  const game = { run, list, index, section, level,
    elapsed: () => started ? ((solveAt || performance.now()) - started) / 1000 : 0,
    state: () => ({ level: true, id: level.id, list,
      board: [...run.board], moves: E.stepsOf(run.moves),
      count: run.moves.length, solved: !anim && E.solved(run),
      pivot, animation: anim && { held: anim.held, t0: anim.t0,
        duration: anim.duration, now: performance.now() },
      disposed, hinting, asking: !!ask,
      angle: anim?.angle || 0, geometry: globalGeometry() }),
    hintPlan: () => plan(run),
    dispose() { disposed = true; cancelAnimationFrame(raf);
      clearTimeout(watchTimer); resize.disconnect(); stopCelebration(); showBoard(true);
      if (activeGame === game) activeGame = null; },
  };
  activeGame?.dispose(); activeGame = game;
  function showBoard(on) {
    cv.style.visibility = wheel.style.visibility = on ? '' : 'hidden';
  }
  function globalGeometry() {
    const b = cv.getBoundingClientRect();
    return { x: b.x + geometry.x, y: b.y + geometry.y,
      cell: geometry.cell };
  }
  function update() {
    const done = !anim && E.solved(run);
    counter.textContent = run.moves.length ? `${run.moves.length} move`
      + (run.moves.length === 1 ? '' : 's') : '';
    history.hidden = !(run.moves.length || run.redo.length) || watching
      || opening;
    for (const [b, on] of [[undo, run.moves.length], [redo, run.redo.length]]) {
      b.classList.toggle('off', !on); b.setAttribute('aria-disabled', String(!on));
    }
    submit.hidden = true;
    submit.classList.toggle('lit', done);
    submit.setAttribute('aria-disabled', String(!done));
    restart.hidden = !run.moves.length || watching || opening;
    watch.hidden = !settings.get('god') || watching;
    // the door's text shade follows the actions shown under the board
    syncGadgets(done);
    const shown = [history, submit, gadgets, watch, restart]
      .map(n => n.hidden).join();
    if (shown !== shadeKey) { shadeKey = shown; door.paint(); }
    section.classList.toggle('solved', done);
    if (done) {
      if (!solveAt) {
        solveAt = performance.now();
        // 'got it' chord, then the lock opens itself after a short beat
        if (settings.get('sound')) armSound(); else sfx.confirm();
        if (!watching) setTimeout(autoOpen, 380);
      }
      pivot = null; // WHEEL_CLOSE_SOLVE: shrink into the solved picture.
      tip.textContent = opening ? '' : 'Picture complete';
    } else {
      solveAt = 0;
      const step = guided && level.solution[guideIndex];
      tip.textContent = watching ? 'Watching · tap Back to leave'
        : step ? (pivot ? 'Drag the wheel ' + (step[2] > 0
          ? 'clockwise' : 'counterclockwise') : 'Tap the marked ball')
        : pivot ? 'Drag the wheel to turn' : 'Tap a ball to choose a block';
    }
    wheel.classList.toggle('on', !!pivot);
  }
  // one button per gadget the player owns; hidden when none or solved
  function syncGadgets(done) {
    const have = ITEMS.filter(it => owned(it.id) > 0);
    const key = have.map(it => it.id + owned(it.id)).join();
    if (key !== gadgetKey) {
      gadgetKey = key;
      gadgets.replaceChildren(...have.map(it => {
        const b = el('button', 'item gadget');
        b.dataset.gadget = it.id;
        b.style.setProperty('--c', it.color);
        b.style.setProperty('--rgb', it.rgb);
        b.setAttribute('aria-label', `Use ${it.name} (${owned(it.id)} left)`);
        b.append(icon(it.id, 30), el('span', 'nm', it.name),
          el('span', 'n', '\u00d7' + owned(it.id)));
        return b;
      }));
    }
    gadgets.hidden = !have.length || done || watching || opening || hinting;
  }
  // play a list of encoded turns (or 'undo' markers) one after another
  function playQueue(queue, onDone) {
    hinting = true; guided = false; pivot = null; update();
    const nextStep = () => {
      if (disposed) return;
      if (anim || drag) { setTimeout(nextStep, 60); return; }
      const t = queue.shift();
      if (t === undefined) { hinting = false; update(); onDone?.(); return; }
      if (t === 'undo') {
        const u = decodeTurn(run.moves.at(-1));
        beginTurn(u.r, u.c, u.q === 3 ? 1 : -u.q, 0, PLAY_MS, 'undo');
      } else {
        const m = decodeTurn(t);
        beginTurn(m.r, m.c, m.q === 3 ? -1 : m.q);
      }
      setTimeout(nextStep, PLAY_MS + 90);
    };
    nextStep();
  }
  function closeAsk() { ask?.remove(); ask = null; }
  function useGadget(id) {
    const it = ITEMS.find(i => i.id === id);
    if (!it || hinting || anim || drag || watching || opening || ask) return;
    const p = plan(run);
    if (p.kind === 'done' || !owned(id)) return;
    const moves = movesFor(it, p.next);
    if (p.kind === 'on') {
      if (!use(id)) return;
      sfx.confirm(); playQueue([...moves]);
      return;
    }
    // off the stored path: offer the rewind first, then the move(s)
    ask = el('div', 'hintask');
    ask.style.setProperty('--rgb', it.rgb);
    const n = p.rewind;
    ask.append(el('p', '', `This picture is off the known route. Rewind `
      + `${n} move${n === 1 ? '' : 's'} to the last sure spot, then use `
      + `the ${it.name}?`));
    const acts = el('div', 'acts');
    const yes = el('button', 'btn primary', 'Rewind + use');
    yes.dataset.rewind = '';
    const no = el('button', 'btn plain', 'Not now'); no.dataset.cancel = '';
    acts.append(yes, no); ask.append(acts); section.append(ask);
    ask.animate([{ opacity: 0, transform: 'translate(-50%, 16px)' },
      { opacity: 1, transform: 'translate(-50%, 0)' }],
    { duration: 240, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'both' });
    yes.addEventListener('click', () => {
      closeAsk();
      if (!use(id)) return;
      sfx.back();
      playQueue([...Array(n).fill('undo'), ...moves]);
    });
    no.addEventListener('click', () => { closeAsk(); sfx.back(); });
  }
  gadgets.addEventListener('click', e => {
    const b = e.target.closest('[data-gadget]');
    if (b) useGadget(b.dataset.gadget);
  });
  function select(r, c) {
    if (r < 1 || c < 1 || r > 5 || c > 5) { pivot = null; update(); return; }
    const step = guided && level.solution[guideIndex];
    if (step && (step[0] !== r || step[1] !== c)) return;
    if (pivot) {
      const ghost = wheel.cloneNode(true); ghost.classList.add('ghost');
      wrap.append(ghost); void ghost.getBoundingClientRect();
      ghost.classList.remove('on');
      setTimeout(() => ghost.remove(), 600);
    }
    pivot = { r, c };
    const { cell, x, y } = geometry;
    wheel.classList.remove('on'); wheel.style.transition = 'none';
    wheel.style.left = `${x+c*cell}px`; wheel.style.top = `${y+r*cell}px`;
    wheel.style.width = wheel.style.height = `${2.4*cell}px`;
    void wheel.offsetWidth; wheel.style.transition = '';
    sfx.tap(); update();
  }
  function guideTurn(r,c,q) {
    if (!guided) return;
    const wanted = level.solution.slice(guideIndex, guideIndex + Math.abs(q));
    if (wanted.length && wanted.every(s => s[0]===r && s[1]===c
      && s[2]===Math.sign(q))) guideIndex += Math.abs(q);
    else guided = false;
  }
  function beginTurn(r, c, q, from = 0, duration = PLAY_MS, mode = '') {
    if (disposed) return;
    anim = null; drag = null;
    const before = run.board.slice();
    if (mode === 'undo') E.undo(run);
    else if (mode === 'redo') E.redo(run);
    else {
      if (!started) started = performance.now();
      const changed = E.turn(run, r, c, q);
      if (q % 4) { if (changed) sfx.tap(); else sfx.deny(); }
      guideTurn(r,c,q);
    }
    anim = { r, c, before, from, to: q*Q, angle: from,
      t0: performance.now(), duration: settings.get('motion') ? duration : 80 };
    update();
  }
  undo.addEventListener('click', () => {
    if (!run.moves.length || watching || opening || hinting) return;
    const t = decodeTurn(run.moves.at(-1));
    guided = false; pivot = null; sfx.back();
    beginTurn(t.r,t.c,t.q === 3 ? 1 : -t.q,0,PLAY_MS,'undo');
  });
  redo.addEventListener('click', () => {
    if (!run.redo.length || watching || opening || hinting) return;
    const t = decodeTurn(run.redo.at(-1));
    guided = false; pivot = null; sfx.tap();
    beginTurn(t.r,t.c,t.q === 3 ? -1 : t.q,0,PLAY_MS,'redo');
  });
  restart.addEventListener('click', () => {
    window.nav.replace('level', `${list}:${index}`);
  });
  function autoOpen() {
    if (opening || disposed || watching || !E.solved(run)) return;
    if (anim || drag) { setTimeout(autoOpen, 120); return; }
    enter();
  }
  function enter() {
    if (anim || drag || !E.solved(run) || watching || opening || disposed) {
      if (!opening) sfx.deny();
      return;
    }
    opening = true; pivot = null; update();
    const send = () => { if (disposed) return;
      section.dispatchEvent(new CustomEvent('neon-submit',
        { bubbles: true, detail: game })); };
    const lit = new Set(); run.board.forEach((v, i) => v && lit.add(i));
    if (settings.get('motion')
      && new URLSearchParams(location.search).get('cel') !== 'off'
      && startCelebration({ geo: globalGeometry, header, level, palette, lit,
        sound: settings.get('sound'), haptics: settings.get('haptics'),
        fade: [tip, actions, counter], onEnd: send })) {
      // the show draws the door and the lock's balls itself
      showBoard(false); door.show(false);
    } else send();
  }
  submit.addEventListener('click', enter);
  watch.addEventListener('click', () => {
    run.board = E.picture(level.start); run.moves = []; run.redo = [];
    pivot = null;
    guided = false; watching = true; let i = 0;
    function next() {
      if (disposed) return;
      const step = level.solution[i++];
      if (!step) { watching = false; run.moves = [];
        window.nav.replace('level', `${list}:${index}`); return; }
      beginTurn(...step); update();
      watchTimer = setTimeout(next, PLAY_MS + 160);
    }
    next();
  });
  const xy = e => {
    const b = cv.getBoundingClientRect();
    return [e.clientX-b.x, e.clientY-b.y];
  };
  cv.addEventListener('pointerdown', e => {
    if (watching || section.inert || opening || hinting) return;
    closeAsk();
    if (!started) started = performance.now();
    anim = null; update();
    const [x,y] = xy(e), p = pivot;
    const px = p && geometry.x+p.c*geometry.cell;
    const py = p && geometry.y+p.r*geometry.cell;
    const dist = p ? Math.hypot(x-px,y-py) : Infinity;
    drag = { x,y,px,py,p, t0: performance.now(), a0: Math.atan2(y-py,x-px),
      held: false, angle: 0, onWheel: dist < 1.7*geometry.cell
        && dist > .25*geometry.cell, hist: [] };
    cv.setPointerCapture(e.pointerId);
  });
  cv.addEventListener('pointermove', e => {
    if (!drag || !drag.onWheel) return;
    const d = drag, [x,y] = xy(e);
    if (!d.held && Math.hypot(x-d.x,y-d.y) < 14) return;
    d.held = true;
    let angle = Math.atan2(y-d.py,x-d.px)-d.a0;
    while (angle-d.angle > Math.PI) angle -= Math.PI*2;
    while (angle-d.angle < -Math.PI) angle += Math.PI*2;
    d.angle = angle;
    const now = performance.now(); d.hist.push([now,angle]);
    while (d.hist.length > 2 && now-d.hist[0][0] > 90) d.hist.shift();
    anim = { ...d.p, before: run.board, angle, held: true };
    update();
  });
  function release(e, cancel = false) {
    if (!drag) return;
    const d = drag; drag = null;
    if (d.held) {
      const [t0,a0] = d.hist[0] || [0,d.angle];
      const [t1,a1] = d.hist.at(-1) || [0,d.angle];
      const now = performance.now();
      let w = t1>t0 && now-t1<120 ? (a1-a0)/(t1-t0)*1000 : 0;
      const quick = now-d.t0<280 && Math.abs(d.angle)>.05;
      if (quick && !w) w = Math.sign(d.angle)*10;
      const flick = Math.abs(w)>5 || quick;
      let q = Math.round(d.angle/Q);
      if (flick) q = (w>0 ? Math.ceil(d.angle/Q-.05)
        : Math.floor(d.angle/Q+.05)) || Math.sign(w);
      if (cancel) q = 0;
      beginTurn(d.p.r,d.p.c,q,d.angle,flick ? PLAY_MS : SETTLE_MS);
    } else if (!cancel) {
      const [x,y] = xy(e);
      if (Math.hypot(x-d.x,y-d.y)<14) {
        select(Math.round((y-geometry.y)/geometry.cell),
          Math.round((x-geometry.x)/geometry.cell));
      }
    }
  }
  cv.addEventListener('pointerup', e => release(e));
  cv.addEventListener('pointercancel', e => release(e,true));
  function draw(now) {
    if (disposed) return;
    raf = requestAnimationFrame(draw);
    if (!cv.isConnected || document.hidden) return;
    if (anim && !anim.held) {
      const u = Math.min(1,(now-anim.t0)/anim.duration);
      anim.angle = anim.from + (anim.to-anim.from)*ease(u);
      if (u === 1) { anim = null; update(); }
    }
    const { cell,x,y } = geometry;
    door.follow();   // repaint the still door if the board moved in it
    g.clearRect(0,0,cv.clientWidth,cv.clientHeight);
    const board = anim ? anim.before : run.board;
    for (let r=0;r<7;r++) for (let c=0;c<7;c++) {
      let bx=x+c*cell, by=y+r*cell;
      if (anim && Math.abs(r-anim.r)<=1 && Math.abs(c-anim.c)<=1) {
        const a=anim.angle, dx=(c-anim.c)*cell, dy=(r-anim.r)*cell;
        bx=x+anim.c*cell+dx*Math.cos(a)-dy*Math.sin(a);
        by=y+anim.r*cell+dx*Math.sin(a)+dy*Math.cos(a);
      }
      paintBall(g,bx,by,cell,!!board[r*7+c],palette);
    }
    const step = guided && !pivot && level.solution[guideIndex];
    if (step && !anim && !E.solved(run)) {
      g.save(); g.strokeStyle='#dcfdff'; g.lineWidth=1.4;
      g.beginPath(); g.arc(x+step[1]*cell,y+step[0]*cell,.36*cell,0,7);
      g.stroke(); g.restore();
    }
    if (solveAt && now-solveAt<1400 && settings.get('motion')) {
      const glow=Math.sin(Math.PI*(now-solveAt)/1400);
      g.save(); g.globalAlpha=glow*.35;
      for (let r=0;r<7;r++) for(let c=0;c<7;c++) if(run.board[r*7+c]) {
        paintBall(g,x+c*cell,y+r*cell,cell*(1+glow*.5),true,palette);
      }
      g.restore();
    }
  }
  const resize = new ResizeObserver(() => {
    const size = wrap.clientWidth, dpr = Math.min(2,devicePixelRatio||1);
    cv.width=cv.height=Math.round(size*dpr);
    g.setTransform(dpr,0,0,dpr,0,0);
    geometry={ cell:size/7.8, x:size/2-3*size/7.8,
      y:size/2-3*size/7.8 };
    if (pivot) select(pivot.r,pivot.c);
    door.paint();
  });
  resize.observe(wrap); update(); raf=requestAnimationFrame(draw);
  return section;
}
window.neon = { state: () => activeGame?.state() || { level:false } };