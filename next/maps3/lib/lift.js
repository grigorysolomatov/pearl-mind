// Elevator engine for maps3: every visible vault is one floor of a shaft
// on the right edge. The car is the scroll thumb: dragging it (or the
// map, or the wheel) rides the car, and the view follows like a scroll
// bar (the car's screen position = how far down the known floors you
// are). Release snaps to the nearest floor. Tapping a vault rides the
// car there (calm eased ride, floor readout, quiet servo + chime), the
// doors open, then the level placeholder opens (Vertical passage).
//
//   lift(kit, {
//     dir: 'down' | 'up'     down = basement floors B1, B2 ... under G;
//                            up = tower floors 1, 2 ... over G
//     FH: 150                floor pitch (CSS px)
//     SW: 56                 shaft width; PX: 76 preview thumb size
//     label(k, dir)          floor name (0 = ground 'G')
//     theme: { rail, car, cable, slab, frame: 'tube'|'dots', roomA,
//              labelRgb(node, k), roomRgb(node), clearedA }
//     ground(g, x)           draw the ground floor (lobby), x = ctx
//     room(g, x, f)          replace the default vault room; f = floor
//     extra(g, x, f)         draw over the default room
//     shaft(g, x) / car(g, x) / hud(g, x)  replace default parts
//     under(g, x) / over(g, x)            extras below / above everything
//   })
// x (ctx): { kit, t, c, w, h, cam, pos, M, floors, sx0, sx1, yOf(k),
//   doors 0..1, moving, front, dir, theme, label }
// f (floor): { k, node, y, rect, rv: {p, s}, here: car is at this floor }
//
// window.lift = { pos(), ride(k), state(), carAt(), floorY(k) } (QA).
import { drawPair, tube, seal, floor as darkFloor } from './plan.js?v=maps3a';
import { hum, chime, doors as hiss } from './sound.js?v=maps3a';

const css = (rgb, a = 1) => `rgba(${rgb.map((v) =>
  Math.round(255 * Math.min(1, v))).join()},${a})`;
export const PINK = [1, .3, .85], CYAN = [.35, .9, 1], AMBER = [1, .72, .25];
const smoother = (u) => u * u * u * (u * (u * 6 - 15) + 10);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const labelOf = (k, dir) => (k === 0 ? 'G' : dir === 'up' ? String(k)
  : 'B' + k);

export function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}
// Neon text with a soft glow drawn as two blurred-free passes ('lighter').
export function neonText(g, s, x, y, size, rgb, a = 1, align = 'center') {
  if (a <= 0) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  g.font = `${size}px 'Tilt Neon', sans-serif`; g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillStyle = css(rgb, .18 * a);
  for (const [dx, dy] of [[-1.5, 0], [1.5, 0], [0, -1.5], [0, 1.5]]) {
    g.fillText(s, x + dx, y + dy);
  }
  g.fillStyle = css(rgb, .95 * a); g.fillText(s, x, y);
  g.fillStyle = `rgba(255,255,255,${.35 * a})`; g.fillText(s, x, y);
  g.restore();
}

export function lift(kit, o = {}) {
  const dir = o.dir || 'down', sgn = dir === 'up' ? -1 : 1;
  const FH = o.FH || 150, SW = o.SW || 56, PX = o.PX || 76;
  const th = { rail: CYAN, car: PINK, cable: CYAN, slab: CYAN, frame: 'tube',
    roomA: .55, clearedA: .8, ...o.theme };
  const label = (k) => (o.label ? o.label(k, dir) : labelOf(k, dir));
  const host = document.createElement('div'); host.className = 'maphost';
  const layer = document.createElement('div'); layer.className = 'maplayer';
  host.append(layer); kit.root.prepend(host);
  const c = kit.canvas(host);
  host.style.touchAction = 'none';

  let V = [], M = 0, pos = 0, phase = 'idle', anim = null, doorU = 0;
  let prevFront = null, lastDrag = -1e9;
  const top = () => 182, bot = () => c.h - 128;
  const step = () => Math.min(FH, (bot() - top()) / Math.max(M, 1));
  const carScreen = (p) => (sgn > 0 ? top() + p * step() : bot() - p * step());
  const yOf = (k) => sgn * k * FH;
  const camY = (p) => yOf(p) - carScreen(p);
  const sx1 = () => c.w - 6, sx0 = () => c.w - 6 - SW;
  const roomRect = (k) => { const y = yOf(k);
    return [12, y - FH / 2 + 14, sx0() - 10, y + FH / 2 - 14]; };
  const front = () => yOf(M) + sgn * FH * .55;

  function relayout(ev) {
    c.fit();
    const was = M;
    V = kit.visible(); M = V.length;
    const hs = V.map((n, i) => { const [x0, y0, x1, y1] = roomRect(i + 1);
      return { node: n, x: (x0 + x1) / 2, y: (y0 + y1) / 2,
        hw: (x1 - x0) / 2, hh: (y1 - y0) / 2 }; });
    kit.hotspots(layer, hs);
    if (ev?.reason === 'unlock' && ev.revealed.length) {
      prevFront = yOf(was) + sgn * FH * .55;
      const k = V.findIndex((n) => n.key === ev.revealed[0]) + 1;
      ride(k, null);
    } else if (!ev || ev.reason !== 'unlock') {
      prevFront = null;
      const cur = V.findIndex((n) => n.current);
      pos = o.park === 'ground' ? 0 : (cur < 0 ? M : cur + 1);
      phase = 'idle'; anim = null; doorU = 0;
    }
    kit.invalidate();
  }
  kit.on(relayout);
  addEventListener('resize', () => relayout());

  // ---- motion ------------------------------------------------------
  function ride(k, then) {
    k = clamp(k, 0, M);
    const d = Math.abs(k - pos);
    const ms = d < .02 ? 0 : Math.min(2600, 650 + 480 * Math.sqrt(d));
    if (ms) hum(ms);
    phase = 'ride';
    anim = { from: pos, to: k, t0: performance.now(), ms, then, chime: d > .3 };
    kit.invalidate();
  }
  function snap() {
    const k = clamp(Math.round(pos), 0, M);
    phase = 'snap';
    anim = { from: pos, to: k, t0: performance.now(),
      ms: 260 + 200 * Math.abs(k - pos), then: null, chime: false };
  }
  function tick() {
    const now = performance.now();
    if (anim) {
      const u = anim.ms ? clamp((now - anim.t0) / anim.ms, 0, 1) : 1;
      pos = anim.from + (anim.to - anim.from) * smoother(u);
      if (u >= 1) {
        const a = anim; anim = null; pos = a.to; phase = 'idle';
        if (a.chime) chime(sgn < 0 ? a.to > a.from : a.to < a.from);
        if (a.then) a.then();
      }
    }
    if (phase === 'open') {
      doorU = clamp((now - doorT0) / 520, 0, 1);
    } else if (phase === 'close') {
      doorU = 1 - clamp((now - doorT0) / 420, 0, 1);
      if (doorU <= 0) phase = 'idle';
    }
  }
  let doorT0 = 0;
  function goTo(node) {
    if (phase === 'ride' || phase === 'open' || kit.inLevel()) return;
    const k = V.findIndex((n) => n.key === node.key) + 1;
    if (k < 1) return;
    ride(k, () => {
      phase = 'open'; doorT0 = performance.now(); hiss();
      setTimeout(async () => {
        const ph = await kit.enter(node);
        const back = ph?.querySelector('.backbtn');
        back?.addEventListener('click', () => {
          phase = 'close'; doorT0 = performance.now() + 250; kit.invalidate();
        });
      }, 560);
    });
  }
  kit.onTap = goTo;

  // ---- input: drag anywhere rides the car (shaft = scroll bar) -------
  let down = null;
  host.addEventListener('pointerdown', (e) => {
    if (phase === 'ride' || phase === 'open') return;
    const onShaft = e.clientX > sx0() - 14;
    down = { y: e.clientY, x: e.clientX, p: pos, moved: false, onShaft };
    anim = null; if (phase === 'snap') phase = 'idle';
  });
  addEventListener('pointermove', (e) => {
    if (!down) return;
    const dy = e.clientY - down.y;
    if (!down.moved && Math.hypot(dy, e.clientX - down.x) > 8) down.moved = true;
    if (!down.moved) return;
    phase = 'drag';
    if (down.onShaft) {
      // the car follows the finger along the screen track
      const s = step();
      pos = clamp(down.p + sgn * dy / s, 0, M);
    } else {
      const k = FH - step();
      if (k > 1) pos = clamp(down.p - sgn * dy / k, 0, M);
    }
    lastDrag = performance.now(); kit.invalidate();
  });
  const up = () => {
    if (!down) return;
    const d = down; down = null;
    if (d.moved) { lastDrag = performance.now(); snap(); }
    else if (d.onShaft) ride(Math.round(clamp((sgn > 0
      ? d.y - top() : bot() - d.y) / step(), 0, M)), null);
    kit.invalidate();
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  host.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (phase === 'ride' || phase === 'open') return;
    pos = clamp(pos + sgn * e.deltaY / FH, 0, M); phase = 'drag';
    clearTimeout(host._w); host._w = setTimeout(() => { snap(); }, 140);
    kit.invalidate();
  }, { passive: false });
  kit.dragged = () => performance.now() - lastDrag < 150;

  // ---- drawing -------------------------------------------------------
  function ctx(t) {
    const cy = camY(pos);
    const newest = V[M - 1];
    const rvN = newest ? kit.rv(newest.key) : { p: 1, s: 1 };
    let fr = front();
    if (prevFront != null && rvN.p < 1) fr = prevFront + (fr - prevFront) * rvN.p;
    return { kit, t, c, w: c.w, h: c.h, cam: { x: 0, y: cy }, pos, M,
      floors: V, sx0: sx0(), sx1: sx1(), yOf, doors: doorU,
      moving: phase === 'ride' || phase === 'drag' || phase === 'snap',
      front: fr, dir, sgn, theme: th, label, FH, PX, top: top(), bot: bot(),
      carY: yOf(pos), step: step() };
  }
  function draw(t) {
    tick();
    const x = ctx(t), g = c.g;
    layer.style.transform = `translate3d(0,${-x.cam.y}px,0)`;
    c.begin(); g.translate(0, -x.cam.y);
    o.under?.(g, x);
    const vis = (y) => y > x.cam.y - FH && y < x.cam.y + c.h + FH;
    (o.ground || drawGround)(g, x);
    for (let k = 1; k <= M; k++) {
      const y = yOf(k); if (!vis(y)) continue;
      const node = V[k - 1], rv = kit.rv(node.key);
      const f = { k, node, y, rect: roomRect(k), rv,
        here: Math.abs(pos - k) < .5 };
      (o.room || drawRoom)(g, x, f);
      o.extra?.(g, x, f);
    }
    (o.shaft || drawShaft)(g, x);
    (o.car || drawCar)(g, x);
    o.over?.(g, x);
    kit.voidBeyond(g, 'y', x.front, sgn, { x: 0, y: x.cam.y }, c, o.soft || 170);
    g.setTransform(c.dpr, 0, 0, c.dpr, 0, 0);
    (o.hud || drawHud)(g, x);
  }
  kit.loop(draw, () => !!anim || phase === 'open' || phase === 'close'
    || phase === 'drag' || !!down || !o.still);

  // ---- default parts -------------------------------------------------
  function drawGround(g, x) {
    const y = yOf(0), r = roomRect(0);
    tube(g, [[r[0], y + sgn * FH * .32], [x.sx1, y + sgn * FH * .32]],
      th.slab, .5, 1, 2);
    neonText(g, 'G', 34, y, 30, AMBER, .9);
    neonText(g, 'LOBBY', (r[0] + r[2]) / 2 + 14, y, 19, CYAN, .7);
  }
  function drawRoom(g, x, f) {
    const { rv, node } = f, [x0, y0, x1, y1] = f.rect;
    const s = rv.s, p = rv.p;
    if (s <= 0 && p <= 0) return;
    const col = th.roomRgb ? th.roomRgb(node, f.k) : node.palette.light;
    darkFloor(g, f.rect, .82 * Math.max(s, p * .6), 14);
    // frame: rounded rect tube with an opening toward the shaft
    const gap = 34, my = (y0 + y1) / 2;
    const pts = [[x1, my - gap / 2], [x1, y0 + 12], [x1 - 12, y0], [x0 + 12, y0],
      [x0, y0 + 12], [x0, y1 - 12], [x0 + 12, y1], [x1 - 12, y1], [x1, y1 - 12],
      [x1, my + gap / 2]];
    const a = (node.current ? .75 + .15 * Math.sin(x.t / 900) : th.roomA);
    if (th.frame === 'dots') {
      kit.dots(g, pts, { gap: 10, cell: 2.8, rgb: col, a, u: p });
    } else tube(g, pts, col, a, p, 2);
    // floor slab under the room into the shaft
    tube(g, [[x0 - 4, y1 + 10], [x.sx1, y1 + 10]], th.slab, .3 * p, 1, 1.6);
    const lab = (th.labelRgb ? th.labelRgb(node, f.k) : AMBER);
    neonText(g, x.label(f.k), x0 + 30, my - 12, 26, lab, s);
    seal(kit, g, node, x0 + 30, my + 26, 12, x.t, s);
    const px = x.PX, cx = (x0 + 60 + x1) / 2;
    drawPair(g, node, cx, my, { px, dir: 'h' },
      s * (node.current ? 1 : th.clearedA), .85 + .15 * s);
  }
  function drawShaft(g, x) {
    const y0 = yOf(0) - sgn * FH * .5, y1 = x.front;
    for (const xx of [x.sx0, x.sx1]) {
      tube(g, [[xx, y0], [xx, y1]], th.rail, .45, 1, 1.8);
    }
    // floor marks
    for (let k = 0; k <= M; k++) {
      const y = yOf(k);
      if ((y - y1) * sgn > 0) continue;
      kit.ball(g, x.sx0, y, 3, th.rail, .8); kit.ball(g, x.sx1, y, 3, th.rail, .8);
    }
  }
  function drawCar(g, x) {
    const cx = (x.sx0 + x.sx1) / 2, cy = x.carY, w = SW - 14, h = 62;
    if (th.cable !== false) {
      const ty = sgn > 0 ? yOf(0) - FH * .6 : cy + h / 2;
      const by = sgn > 0 ? cy - h / 2 : yOf(0) + FH * .6;
      kit.dots(g, [[cx, ty], [cx, by]], { gap: 7, cell: 1.6, rgb: th.cable,
        a: .45 });
    }
    g.save(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(0,0,0,.92)'; rr(g, cx - w / 2, cy - h / 2, w, h, 10);
    g.fill(); g.restore();
    // door leaves part from the middle
    const op = x.doors * (w / 2 - 5);
    for (const sd of [-1, 1]) {
      const ix = cx + sd * (op + 1.5);
      tube(g, [[ix, cy - h / 2 + 8], [ix, cy + h / 2 - 8]], th.car, .5, 1, 1.4);
    }
    if (x.doors > .05) {
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = css([1, .9, .7], .35 * x.doors);
      g.fillRect(cx - op, cy - h / 2 + 8, 2 * op, h - 16); g.restore();
    }
    const pts = [[cx - w / 2 + 10, cy - h / 2], [cx + w / 2 - 10, cy - h / 2],
      [cx + w / 2, cy - h / 2 + 10], [cx + w / 2, cy + h / 2 - 10],
      [cx + w / 2 - 10, cy + h / 2], [cx - w / 2 + 10, cy + h / 2],
      [cx - w / 2, cy + h / 2 - 10], [cx - w / 2, cy - h / 2 + 10],
      [cx - w / 2 + 10, cy - h / 2]];
    tube(g, pts, th.car, .95, 1, 2.4);
  }
  function drawHud(g, x) {
    // floor readout above the shaft: current floor + travel arrow
    const k = Math.round(x.pos), cx = (x.sx0 + x.sx1) / 2, y = 150;
    g.save(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(0,0,0,.85)'; rr(g, cx - 30, y - 18, 60, 36, 12); g.fill();
    g.restore();
    tube(g, [[cx - 30 + 12, y - 18], [cx + 30 - 12, y - 18]], AMBER, .5, 1, 1.4);
    neonText(g, x.label(k), cx, y + 1, 22, AMBER, 1);
    if (x.moving && anim) {
      const goingDeeper = anim.to > anim.from;
      const upArrow = (sgn > 0) !== goingDeeper;
      const ay = upArrow ? y - 27 : y + 27, d = upArrow ? -1 : 1;
      tube(g, [[cx - 6, ay - 3 * d], [cx, ay + 3 * d], [cx + 6, ay - 3 * d]],
        CYAN, .9, 1, 1.8);
    }
  }

  relayout();
  const api = { pos: () => pos, state: () => ({ phase, pos, M, doors: doorU,
    cam: camY(pos) }), ride: (k) => ride(k, null), floorY: yOf,
  carAt: () => ({ x: (sx0() + sx1()) / 2, y: carScreen(pos) }),
  goTo: (i) => goTo(V[i - 1]) };
  window.lift = api;
  return { api, c, host, layer, parts: { drawGround, drawRoom, drawShaft,
    drawCar, drawHud }, ctx };
}
