// Shared stage for the unlock celebrations, round 3 (12-15).
// Order: 1) constellation (a neon line traces the solved picture),
// 2) the lock (the board's square rings turn and click open), 3) the
// door opens (the board is the door's lock). Timeline t = seconds since
// the solve; every version is a config of these three phases plus one
// door from doors.js.
//
//   import { play } from './stage.js';
//   play({ name, trace: { t0, step, order: 'bfs' | 'pen', hold },
//          hand: 'fade' | 'ride' | 'rewind' | 'key',
//          lock: { mode: 'circle' | 'notch' | 'seq', dur, gap },
//          door: { fn, dur, behind: 'grid' | 'light' | 'corridor',
//                  carry: false, gap },
//          sound: { chime, click, door(s) }, haptic: true });
//
// Performance rules (his phone lagged on rounds 2 and doors): one 2D
// canvas, dpr capped at 2 (1.25 in gallery tiles), every glow is a
// cached sprite or an offscreen canvas made once per layout (disc
// sprites, the aligned grid, the header shade, the board backing, the
// light behind the door), no shadowBlur, no per-frame gradients or
// canvases, no CSS filters. Per-frame state lives in typed arrays.
//
// Modes (URL): ?tile=1 loops silently (gallery), ?t=<s> freezes,
// ?bench=1 records frame times (window.perf()). Default: full page,
// plays once after ~1.2 s, tap = skip to the end, Replay, mute.
// Test hooks: window.cel = { replay, skip, time, running, total, errs }.

import { audio, PENTA } from './sfx.js';
import { LEVEL } from './level.js';

const QS = new URLSearchParams(location.search);
const TILE = QS.has('tile');
const FREEZE = QS.has('t') ? +QS.get('t') : null;
const BENCH = QS.has('bench');
const IDLE_TILE = 1.2, IDLE_PAGE = 1.2, HOLD = 1.4, FADE = .35;

// ---- colours: the level's own pair (neon-game palette, 'two-three')
export const LIT = [0.725, 1.2, 0.55];
export const DARK = [0.164, 0.018, 0.228];
export const EDGE = [0.36, 0.72, 1];
export const ACC = [0.75, 0.4, 1];
export const PINK = [1, 0.35, 0.82];
export const WHITE = [1, 1, 1];
export function hue(h) {
  const f = (n) => {
    let k = Math.min(1, Math.max(0, Math.abs(((h + n) % 1 + 1) % 1 * 6 - 3)
      - 1));
    return k * k * (3 - 2 * k);
  };
  return [f(0), f(2 / 3), f(1 / 3)];
}
export const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
export const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
export const ease = {
  out: (u) => 1 - (1 - clamp(u)) ** 3,
  in: (u) => clamp(u) ** 3,
  inOut: (u) => { u = clamp(u);
    return u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; },
  sine: (u) => .5 - .5 * Math.cos(Math.PI * clamp(u)),
  bell: (u) => (u <= 0 || u >= 1) ? 0 : Math.sin(Math.PI * u),
};
export const seg = (u, a, b, f = ease.inOut) => f((u - a) / (b - a));

// ---- cached sprites (made once; never per frame)
const SP = 160;
function makeSprite(c, core, glow, fall) {
  const cv = document.createElement('canvas'); cv.width = cv.height = SP;
  const g = cv.getContext('2d'), im = g.createImageData(SP, SP);
  const h = (SP - 1) / 2;
  for (let y = 0; y < SP; y++) for (let x = 0; x < SP; x++) {
    const d = Math.hypot(x - h, y - h) / SP * 2.9;
    const u = clamp((1.45 - d) / .55);
    const aa = clamp((.32 - d) / .02);
    const e = (aa * core + .55 * glow * Math.exp(-Math.max(d - .31, 0)
      * fall)) * u * u * (3 - 2 * u);
    const j = (y * SP + x) * 4;
    const v0 = 1 - Math.exp(-c[0] * e * 1.2), v1 = 1 - Math.exp(-c[1] * e
      * 1.2), v2 = 1 - Math.exp(-c[2] * e * 1.2);
    const a = Math.max(v0, v1, v2, 1e-4);
    im.data[j] = 255 * v0 / a; im.data[j + 1] = 255 * v1 / a;
    im.data[j + 2] = 255 * v2 / a; im.data[j + 3] = 255 * a;
  }
  g.putImageData(im, 0, 0); return cv;
}
const sprites = new Map();
function sprite(col, kind = 'disc') {
  const key = col.map((v) => Math.round(v * 40)).join(',') + kind;
  let s = sprites.get(key);
  if (!s) {
    s = kind === 'halo' ? makeSprite(col, 0, 1.6, 3.2)
      : makeSprite(col, .85, 1, 6);
    sprites.set(key, s);
  }
  return s;
}

// ---- DOM
document.documentElement.style.background = '#000';
const css = document.createElement('style');
css.textContent = `
@font-face { font-family: 'Tilt Neon'; src: url('fonts/tilt-neon-400.woff2')
  format('woff2'); font-weight: 400; font-display: block; }
html, body { margin: 0; height: 100%; overflow: hidden; background: #000; }
body { color: #fff; font-family: 'Tilt Neon', sans-serif;
  -webkit-font-smoothing: antialiased; user-select: none;
  -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
#fx { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 1;
  display: block; }
#lv { position: fixed; inset: 0; z-index: 2; display: flex;
  flex-direction: column; align-items: center; justify-content: center;
  padding: 14px 0 0; box-sizing: border-box; pointer-events: none; }
#lv .logo { color: #ffe6fb; font-size: clamp(28px, 8vw, 42px);
  font-weight: 400; line-height: 1.1; margin: 0 0 14px;
  text-shadow: 0 0 2px #fff, 0 0 8px #ff4fd877; }
#lv .pair { display: flex; align-items: center; gap: 16px; }
#lv .pair img { width: 64px; height: 64px; border-radius: 9px; }
#lv .pair svg { width: 40px; color: #dcfdff; }
#lv .moves { color: #7c99a5; font-size: 16px; margin: 9px 0 0;
  height: 20px; }
#board { width: min(96vw, 48dvh, 480px); height: min(96vw, 48dvh, 480px);
  margin: 8px 0 0; flex-shrink: 0; }
#lv .cap { height: 202px; flex-shrink: 0; }
#ui { position: fixed; left: 0; right: 0; bottom: max(18px,
  env(safe-area-inset-bottom)); z-index: 5; display: flex;
  justify-content: center; align-items: center; gap: 26px; }
#ui button, #ui a { font: inherit; background: none; border: 0;
  color: #dcfdff; font-size: 22px; padding: 8px 12px; cursor: pointer;
  text-decoration: none; text-shadow: 0 0 7px #2fe6ff44; }
#ui .small { font-size: 16px; color: #9dabb9; text-shadow: none; }
@media (max-height: 720px) {
  #lv .logo { font-size: 27px; margin-bottom: 6px; }
  #lv .pair img { width: 48px; height: 48px; }
  #board { width: min(94vw, 46dvh, 480px); height: min(94vw, 46dvh, 480px); }
  #lv .cap { height: 150px; }
}`;
document.head.append(css);

function thumbURL(pts) {
  const px = 128, cv = document.createElement('canvas');
  cv.width = cv.height = px;
  const g = cv.getContext('2d'), cell = px / 7.5, off = (px - 6 * cell) / 2;
  const set = new Set(pts.map(([r, c]) => (r + 3) * 7 + c + 3));
  g.fillStyle = '#000'; g.fillRect(0, 0, px, px);
  g.globalCompositeOperation = 'lighter';
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    g.drawImage(sprite(set.has(r * 7 + c) ? LIT : DARK), off + c * cell
      - 1.45 * cell, off + r * cell - 1.45 * cell, 2.9 * cell, 2.9 * cell);
  }
  return cv.toDataURL();
}

const fx = document.createElement('canvas'); fx.id = 'fx';
const lv = document.createElement('div'); lv.id = 'lv';
lv.innerHTML = `<div class="top" style="display:flex;flex-direction:column;
  align-items:center"><h2 class="logo">Ball Twister</h2>
  <span class="pair"><img alt=""><svg viewBox="0 0 40 16"
  aria-hidden="true"><path d="M2 8H35M28 2L36 8L28 14" fill="none"
  stroke="currentColor" stroke-width="3.2" stroke-linecap="round"
  stroke-linejoin="round"/></svg><img alt=""></span>
  <p class="moves">${LEVEL.optimal} moves</p></div><div id="board"></div>
  <div class="cap"></div>`;
const [imA, imB] = lv.querySelectorAll('.pair img');
imA.src = thumbURL(LEVEL.start); imB.src = thumbURL(LEVEL.target);
const boardEl = lv.querySelector('#board');
const topEl = lv.querySelector('.top');
const ui = document.createElement('div'); ui.id = 'ui';
const mount = () => {
  document.body.append(fx, lv);
  if (!TILE && FREEZE === null) document.body.append(ui);
};
if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);

// ---- the kit (same drawing API as design/doors, cached styles)
const g = fx.getContext('2d', { alpha: false });
const lit = new Set(LEVEL.target.map(([r, c]) => (r + 3) * 7 + c + 3));
const styles = new WeakMap();
function sty(col) {
  let s = styles.get(col);
  if (!s) {
    const q = (v) => Math.round(255 * clamp(v));
    s = { base: `rgb(${q(col[0])},${q(col[1])},${q(col[2])})`,
      core: `rgb(${q(col[0] * .75 + .25)},${q(col[1] * .75 + .25)},${
        q(col[2] * .75 + .25)})` };
    styles.set(col, s);
  }
  return s;
}
const k = {
  W: 0, H: 0, dpr: 1, cell: 0, bx: 0, by: 0, cx: 0, cy: 0, size: 0,
  balls: [], pic: [], hdr: 0, T: 0,
  // board carry (a door that takes the lock with it sets these)
  cdx: 0, cdy: 0, csy: 1, ca: 1,
  LIT, DARK, EDGE, ACC, PINK, hue, mix, clamp, ease, seg,
  disc(x, y, cell, col, a = 1, kind) {
    if (a <= 0.003 || cell <= 0.2) return;
    g.globalAlpha = a > 1 ? 1 : a;
    g.drawImage(sprite(col, kind), x - 1.45 * cell, y - 1.45 * cell,
      2.9 * cell, 2.9 * cell);
    g.globalAlpha = 1;
  },
  stroke(path, col = EDGE, a = .35, w = 1.4) {
    if (a <= .003) return;
    const s = sty(col);
    g.save(); g.globalCompositeOperation = 'lighter';
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); path(g);
    g.globalAlpha = clamp(a * .16); g.strokeStyle = s.base;
    g.lineWidth = w * 4.5; g.stroke();
    g.globalAlpha = clamp(a); g.strokeStyle = s.core; g.lineWidth = w;
    g.stroke(); g.restore();
  },
  line(x1, y1, x2, y2, col, a, w) {
    if (a <= .003) return;
    const s = sty(col);
    g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2);
    g.globalAlpha = clamp(a * .16); g.strokeStyle = s.base;
    g.lineWidth = w * 4.5; g.stroke();
    g.globalAlpha = clamp(a); g.strokeStyle = s.core; g.lineWidth = w;
    g.stroke(); g.restore();
  },
  fill(path, a = 1) {
    g.save(); g.globalCompositeOperation = 'source-over';
    g.globalAlpha = clamp(a); g.beginPath(); path(g);
    g.fillStyle = '#010103'; g.fill(); g.restore();
  },
  outsideBoard(fn, m = .55, dx = 0, dy = 0) {
    const s = k.size / 2 + (m - .4) * k.cell;
    g.save(); g.beginPath(); g.rect(-9, -9, k.W + 18, k.H + 18);
    g.roundRect(k.cx - s + dx, k.cy - s + dy, 2 * s, 2 * s, k.cell * .5);
    g.clip('evenodd'); fn(); g.restore();
  },
  half(m = .55) { return k.size / 2 + (m - .4) * k.cell; },
  leaf(pts, dx, dy, fn) {
    g.save(); g.translate(dx, dy); g.beginPath();
    for (let i = 0; i < pts.length; i++) i ? g.lineTo(pts[i][0], pts[i][1])
      : g.moveTo(pts[i][0], pts[i][1]);
    g.closePath(); g.clip();
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#010103';
    g.fill(); if (fn) fn(); g.restore();
  },
  housing(a = .3, m = .55, col = EDGE, dx = 0, dy = 0, w = 1.4) {
    const s = k.half(m), r = k.cell * .45;
    k.fill((p) => p.roundRect(k.cx - s + dx, k.cy - s + dy, 2 * s, 2 * s, r));
    k.stroke((p) => p.roundRect(k.cx - s + dx, k.cy - s + dy, 2 * s, 2 * s,
      r), col, a, w);
  },
};
k.g = g;

// ---- offscreen layers, made once per layout
const off = { grid: null, gridAll: null, light: null, shade: null,
  back: null };
function layer(fn) {
  const c = document.createElement('canvas');
  c.width = fx.width; c.height = fx.height;
  const x = c.getContext('2d'); x.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
  fn(x); return c;
}
// what the alignment test reads: lattice geometry + the grid's centres
const probe = { g: null, lat: [], board: [] };
window.alignProbe = probe;
function buildLayers() {
  const { W, H, cell, cx, cy } = k;
  const n = Math.ceil(Math.max(W, H) / cell / 2) + 2;
  probe.g = { p: cell, cx, cy }; probe.lat = [];
  const gridOn = (x, all) => {
    x.globalCompositeOperation = 'lighter';
    for (let r = -n; r <= n; r++) for (let c = -n; c <= n; c++) {
      if (!all && Math.abs(r) <= 3 && Math.abs(c) <= 3) continue;
      const top = clamp((cy + r * cell - k.hdr) / (1.5 * cell));
      if (top <= 0) continue;
      const px = cx + c * cell, py = cy + r * cell;
      if (px < -cell || px > W + cell || py < -cell || py > H + cell)
        continue;
      const fade = clamp(1.25 - Math.hypot(r, c) / (n * 1.1));
      const col = hue((c - r) * .03 + .66).map((v) => v * .6);
      x.globalAlpha = .3 * top * (.55 + .45 * fade);
      x.drawImage(sprite(col), px - 1.45 * cell, py - 1.45 * cell,
        2.9 * cell, 2.9 * cell);
      if (!all) probe.lat.push([px, py]);
    }
  };
  off.grid = layer((x) => gridOn(x, false));
  off.gridAll = layer((x) => gridOn(x, true));
  off.light = layer((x) => {
    x.globalCompositeOperation = 'lighter';
    const R = Math.hypot(W, H) * .62;
    for (const [rr, col, a] of [[R, [82, 107, 191], .14],
      [R * .5, [153, 178, 255], .08]]) {
      const gr = x.createRadialGradient(cx, cy, 0, cx, cy, rr);
      gr.addColorStop(0, `rgba(${col},${a})`);
      gr.addColorStop(1, `rgba(${col},0)`);
      x.fillStyle = gr; x.fillRect(cx - rr, cy - rr, 2 * rr, 2 * rr);
    }
  });
  off.shade = layer((x) => {
    const r = topEl.getBoundingClientRect();
    const tx = r.left + r.width / 2, ty = r.top + r.height / 2;
    const rx = Math.max(r.width * .75, W * .36), ry = r.height * .85;
    x.translate(tx, ty); x.scale(1, ry / rx);
    const gr = x.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, 'rgba(0,0,0,.97)');
    gr.addColorStop(.6, 'rgba(0,0,0,.9)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(-rx, -rx, 2 * rx, 2 * rx);
  });
  off.back = layer((x) => {
    // feathered black square under the board (blur done once, here)
    const s = k.size / 2 - .1 * cell, bl = .45 * cell;
    x.fillStyle = '#000'; x.shadowColor = '#000';
    x.shadowBlur = bl * k.dpr; x.shadowOffsetX = 1e4 * k.dpr;
    x.beginPath();
    x.roundRect(cx - s - 1e4, cy - s, 2 * s, 2 * s, cell * .6);
    x.fill(); x.fill();
  });
}
function blit(c, a = 1, op = 'source-over') {
  if (!c || a <= .003) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = op; g.globalAlpha = clamp(a);
  g.drawImage(c, 0, 0); g.restore();
}

function layout() {
  k.dpr = Math.min(devicePixelRatio || 1, TILE ? 1.25 : 2);
  k.W = innerWidth; k.H = innerHeight;
  fx.width = Math.round(k.W * k.dpr); fx.height = Math.round(k.H * k.dpr);
  const r = boardEl.getBoundingClientRect();
  k.cell = r.width / 7.8; k.size = 7 * k.cell;
  k.cx = r.left + r.width / 2; k.cy = r.top + r.height / 2;
  k.bx = k.cx - 3 * k.cell; k.by = k.cy - 3 * k.cell;
  k.hdr = topEl.getBoundingClientRect().bottom - k.cell * .2;
  k.balls = []; k.pic = [];
  for (let rr = 0; rr < 7; rr++) for (let c = 0; c < 7; c++) {
    const b = { r: rr, c, i: rr * 7 + c, lit: lit.has(rr * 7 + c),
      x: k.bx + c * k.cell, y: k.by + rr * k.cell,
      ring: Math.max(Math.abs(rr - 3), Math.abs(c - 3)) };
    k.balls.push(b); if (b.lit) k.pic.push(b);
  }
  // prewarm every sprite a run can ask for (no first-use hitch)
  for (const c of [LIT, DARK, PINK, ACC]) { sprite(c); sprite(c, 'halo'); }
  buildLayers();
  if (cfg) plan();
}

// ---- the constellation: order of the picture balls
// 'bfs': breadth-first from the top-left picture ball (branches grow
// together); 'pen': depth-first, one stroke at a time like a pen.
let C = null;
function plan() {
  const P = k.pic, at = new Map(), es = [];
  const start = P.reduce((a, b) => (b.i < a.i ? b : a));
  const adj = (a, b) => Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c))
    === 1;
  let n = 0; at.set(start.i, 0);
  if (cfg.trace.order === 'pen') {
    const visit = (a) => {
      // prefer orthogonal neighbours so the stroke follows the shape
      const nb = P.filter((b) => !at.has(b.i) && adj(a, b)).sort((p, q) =>
        (Math.abs(p.r - a.r) + Math.abs(p.c - a.c)) - (Math.abs(q.r - a.r)
        + Math.abs(q.c - a.c)));
      for (const b of nb) { if (at.has(b.i)) continue;
        at.set(b.i, ++n); es.push([a, b, n]); visit(b); }
    };
    visit(start);
  } else {
    const q = [start];
    while (q.length) { const a = q.shift();
      for (const b of P) { if (at.has(b.i) || !adj(a, b)) continue;
        at.set(b.i, ++n); es.push([a, b, n]); q.push(b); } }
  }
  for (const b of P) if (!at.has(b.i)) at.set(b.i, ++n);
  C = { at, edges: es, n };
  computeTimes();
}

// phase times (filled by computeTimes)
const TM = { c0: 0, te: 0, l0: 0, le: 0, d0: 0, end: 0 };
const RING_ST = { circle: [0, .12, .24], notch: [0, .1, .2],
  seq: [0, 1, 2] };
function lockLen() {
  const L = cfg.lock;
  return ringStart(3) + L.dur;
}
function computeTimes() {
  const T = cfg.trace;
  TM.c0 = T.t0 ?? .1;
  TM.te = TM.c0 + C.n * T.step;
  const rew = cfg.hand === 'rewind' ? C.n * T.step * .45 + .1 : 0;
  TM.l0 = TM.te + (T.hold ?? .45) + rew;
  TM.le = TM.l0 + lockLen();
  TM.d0 = TM.le + (cfg.door.gap ?? .12);
  TM.end = TM.d0 + cfg.door.dur;
}

// ---- per-ball state (typed arrays: no allocation per frame)
const PX = new Float32Array(49), PY = new Float32Array(49),
  PS = new Float32Array(49), PP = new Float32Array(49),
  PG = new Float32Array(49), BA = new Float32Array(49),
  OUT = new Float32Array(3);
function ringStart(R) {
  const L = cfg.lock;
  if (L.mode === 'seq') return (R - 1) * L.dur * .62;
  return RING_ST[L.mode][R - 1] * (L.dur / .8);
}
// continuous position along the square ring R (perimeter 8R), lattice
// offsets from the centre; q in notches
function ringAt(R, q, out) {
  q = ((q % (8 * R)) + 8 * R) % (8 * R);
  const side = Math.floor(q / (2 * R)), o = q - side * 2 * R;
  if (side === 0) { out[0] = -R + o; out[1] = -R; }
  else if (side === 1) { out[0] = R; out[1] = -R + o; }
  else if (side === 2) { out[0] = R - o; out[1] = R; }
  else { out[0] = -R; out[1] = R - o; }
}
const tmp = [0, 0];
function ringIndex(b) {
  const R = b.ring, i = b.c - 3, j = b.r - 3;
  if (j === -R) return i + R;
  if (i === R) return 2 * R + j + R;
  if (j === R) return 4 * R + R - i;
  return 6 * R + R - j;
}
function lockPose(b, t) {
  // writes the ball's lattice offset into tmp, returns the turn bell 0..1
  const L = cfg.lock, R = b.ring;
  tmp[0] = b.c - 3; tmp[1] = b.r - 3;
  if (!R || t <= TM.l0) return 0;
  const u = clamp((t - TM.l0 - ringStart(R)) / L.dur);
  const dir = R % 2 ? 1 : -1;
  if (L.mode === 'notch') {
    // eight clicks per ring: each moves R notches along the square
    const f = u * 8, s = Math.floor(f), w = f - s;
    ringAt(R, ringIndex(b) + dir * R * (s + ease.inOut(clamp(w / .7))),
      tmp);
    return Math.sin(Math.PI * u) * .6;
  }
  const a = dir * 6.2832 * ease.inOut(u), ca = Math.cos(a),
    sa = Math.sin(a), x = tmp[0], y = tmp[1];
  tmp[0] = x * ca - y * sa; tmp[1] = x * sa + y * ca;
  return Math.sin(Math.PI * u);
}

// ---- sound helpers
function shifted(s, d) {
  return {
    tone: (f, at, ...r) => s.tone(f, at + d, ...r),
    glass: (f, at, ...r) => s.glass(f, at + d, ...r),
    pad: (f, at, ...r) => s.pad(f, at + d, ...r),
    noise: (at, ...r) => s.noise(at + d, ...r),
    thump: (at, ...r) => s.thump(at + d, ...r),
    hiss: (at, dur = .6, gn = .05) => s.noise(at + d, dur, 5200, 1800,
      gn, .7),
    servo: (at, dur = .8, gn = .035, f = 150) => {
      s.tone(f, at + d, dur, gn, 'triangle', .1, 1.35);
      s.noise(at + d, dur, 600, 900, gn * .6, 3);
    },
    latch: (at, gn = .1) => { s.tone(1900, at + d, .035, gn, 'triangle',
      .05); s.thump(at + d + .01, gn * 2.5); },
  };
}
function scheduleSound(s) {
  const so = cfg.sound || {};
  // chime per traced ball: a pentatonic ladder, quiet
  const n = C.n, step = cfg.trace.step;
  for (let i = 0; i <= n; i++) {
    const note = PENTA[Math.min(10, Math.round(i * 10 / Math.max(1, n)))];
    s.glass(note * (so.chime ?? 1), TM.c0 + i * step, .5, .045, .35);
  }
  // the whole picture answers: a soft chord
  s.glass(783.99, TM.te + .05, 1.1, .06); s.glass(1174.66, TM.te + .1, 1.1,
    .045);
  // lock clicks
  const L = cfg.lock, cl = so.click ?? 1;
  for (let R = 1; R <= 3; R++) {
    const t0 = TM.l0 + ringStart(R);
    if (L.mode === 'notch') {
      for (let i = 1; i <= 8; i++) s.tone((1250 + 170 * R) * cl, t0 + L.dur
        * i / 8 - .02, .03, .045, 'triangle', .06);
    } else {
      s.tone((900 + 220 * R) * cl, t0, .05, .07, 'triangle', .1);
      s.tone((1300 + 220 * R) * cl, t0 + L.dur, .05, .08, 'triangle', .1);
    }
  }
  shifted(s, 0).latch(TM.le - .02, .08);
  if (cfg.door.sound) cfg.door.sound(shifted(s, TM.d0), k);
}
function hapticPattern() {
  // events [time s, ms]: a tick per other traced ball, lock clicks, the
  // latch, then the door's own; as a vibrate() pattern [on, off, on, ...]
  const ev = [];
  for (let i = 0; i <= C.n; i += 2) ev.push([TM.c0 + i * cfg.trace.step, 5]);
  for (let R = 1; R <= 3; R++) ev.push([TM.l0 + ringStart(R) + cfg.lock.dur,
    8]);
  ev.push([TM.le, 14]);
  for (const [a, ms] of (cfg.door.haptic || [])) ev.push([TM.d0 + a, ms]);
  ev.sort((a, b) => a[0] - b[0]);
  const pat = [0]; let at = 0;
  for (const [t, ms] of ev) {
    const st = Math.round(t * 1000);
    if (st < at + 20) continue;
    pat.push(st - at, ms); at = st + ms;
  }
  return pat;
}

// ---- frame
let cfg = null, t0 = null, skipAt = null, snd = null;
const errs = [];
const now = () => performance.now() / 1000;
function time() {
  if (FREEZE !== null) return FREEZE;
  if (t0 === null) return -1;
  return now() - t0;
}
const perfBuf = new Float32Array(4000), drawBuf = new Float32Array(4000);
let perfN = 0, lastF = 0;

function frame() {
  requestAnimationFrame(frame);
  if (!cfg || !k.W || !C) return;
  const fs = performance.now();
  let t = time();
  const end = TM.end + .02;
  if (TILE && t > end + HOLD + 2 * FADE) { t0 = now() + IDLE_TILE;
    t = time(); }
  if (skipAt !== null) t = Math.max(t, end);
  if (!TILE && t > end) t = end;
  const T = t > end ? end : t;
  let fa = 1;
  if (TILE) {
    if (t > end + HOLD) fa = clamp(1 - (t - end - HOLD) / FADE);
    if (t < 0) fa = Math.min(fa, clamp((t + IDLE_TILE) / FADE));
  }
  try { draw(T, fa); } catch (e) {
    errs.push(String(e)); console.error(e); cfg = null;
  }
  if (BENCH && T > 0 && T < end && perfN < 4000) {
    if (lastF) perfBuf[perfN] = fs - lastF;
    drawBuf[perfN++] = performance.now() - fs;
  }
  lastF = fs;
}

function draw(T, fa) {
  const { W, H } = k, D = cfg.door;
  const o = clamp((T - TM.d0) / D.dur);
  k.T = FREEZE !== null ? FREEZE + 20 : now(); k.t = T; k.o = o;
  k.cdx = 0; k.cdy = 0; k.csy = 1; k.ca = 1;
  g.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  // behind the door (only once it moves)
  if (o > 0) {
    const bh = D.behind || 'grid';
    if (bh === 'grid') blit(D.carry ? off.gridAll : off.grid);
    else if (bh === 'light') blit(off.light, 1, 'lighter');
    else corridor();
  }
  D.fn(k, g, o, T);
  if (o > 0 && !D.carry) blit(off.back);
  blit(off.shade);
  // balls: positions first (lines read them), then discs
  g.globalCompositeOperation = 'lighter';
  const step = cfg.trace.step, cell = k.cell;
  const swell = .7 * ease.bell((T - TM.te + .05) / .9);
  for (let i = 0; i < 49; i++) {
    const b = k.balls[i];
    const m = lockPose(b, T), x = tmp[0], y = tmp[1];
    let bx = k.cx + x * cell + k.cdx, by = (k.cy + y * cell + k.cdy) * k.csy;
    BA[i] = k.ca;
    if (D.ball && o > 0) { OUT[0] = 0; OUT[1] = 0; OUT[2] = 1;
      D.ball(k, b, o, OUT); bx += OUT[0]; by += OUT[1]; BA[i] *= OUT[2]; }
    PX[i] = bx; PY[i] = by;
    let p = 0;
    if (b.lit) {
      const tb = TM.c0 + C.at.get(b.i) * step;
      const d = (T - tb) / .12;
      p = Math.exp(-d * d) + swell;
    }
    // centre ball keys the lock in the 'rewind' handover
    if (cfg.hand === 'rewind' && !b.ring)
      p += .8 * ease.bell((T - TM.l0 + .3) / .5);
    PP[i] = p; PS[i] = 1 - .08 * m; PG[i] = m;
  }
  for (let i = 0; i < 49; i++) {
    const ca = BA[i], b = k.balls[i], s = cell * PS[i] * (b.lit ? 1 + .12 * PP[i] : 1);
    k.disc(PX[i], PY[i], s, b.lit ? LIT : DARK, ca);
    if (PP[i] > .01) k.disc(PX[i], PY[i], cell, b.lit ? LIT : PINK,
      ca * .55 * PP[i], 'halo');
    if (PG[i] > .01) k.disc(PX[i], PY[i], cell, b.lit ? LIT : ACC,
      ca * .3 * PG[i], 'halo');
  }
  if (T > TM.te - 1e-3) probeBoard();
  lines(T);
  if (cfg.hand === 'key') keyRing(T);
  if (D.over) D.over(k, g, o, T);
  if (fa < 1) {           // tile loop fade (no CSS opacity animation)
    g.save(); g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1 - fa; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
    g.restore();
  }
}
function probeBoard() {
  for (let i = 0; i < 49; i++) {
    let q = probe.board[i]; if (!q) q = probe.board[i] = [0, 0];
    q[0] = PX[i]; q[1] = PY[i];
  }
}

// the constellation line (two passes: wide dim + thin bright)
const LINE_W = 'rgb(255,90,210)', LINE_C = 'rgb(255,190,240)';
function lines(T) {
  if (!C || T < TM.c0) return;
  const step = cfg.trace.step, h = cfg.hand;
  let fade = 1;
  if (h === 'fade') fade = 1 - ease.sine((T - TM.l0 + .1) / .4);
  else if (h === 'ride') fade = 1 - ease.sine((T - TM.l0 - .15)
    / (lockLen() * .45));
  else if (h === 'key') fade = 1 - ease.sine((T - TM.te - .15) / .5);
  else if (h === 'rewind') fade = 1;
  if (fade <= .003) return;
  const ride = h === 'ride';
  const rw0 = TM.te + (cfg.trace.hold ?? .45), rws = step * .45;
  const bright = fade * (1 + .5 * ease.bell((T - TM.te + .05) / .9));
  g.save(); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
  for (let pass = 0; pass < 2; pass++) {
    g.beginPath();
    for (const [a, b, n] of C.edges) {
      let u = clamp((T - TM.c0 - (n - 1) * step) / step);
      if (h === 'rewind') u = Math.min(u, clamp((rw0 + (C.n - n + 1) * rws
        - T) / rws));
      if (u <= 0) continue;
      const ax = ride ? PX[a.i] : a.x + k.cdx, ay = ride ? PY[a.i]
        : a.y + k.cdy, bx = ride ? PX[b.i] : b.x + k.cdx,
        by = ride ? PY[b.i] : b.y + k.cdy;
      g.moveTo(ax, ay); g.lineTo(ax + (bx - ax) * u, ay + (by - ay) * u);
    }
    if (pass === 0) { g.lineWidth = 9; g.strokeStyle = LINE_W;
      g.globalAlpha = clamp(.16 * bright); }
    else { g.lineWidth = 2.6; g.strokeStyle = LINE_C;
      g.globalAlpha = clamp(.95 * bright); }
    g.stroke();
  }
  g.restore();
}
// 'key' handover: the line's light gathers into the lock's frame
function keyRing(T) {
  const a = ease.sine((T - TM.te - .1) / .45) * (1 - ease.sine((T - TM.le
    + .2) / .5));
  if (a <= .003) return;
  const s = k.half(.55), r = k.cell * .45;
  k.stroke((p) => p.roundRect(k.cx - s + k.cdx, k.cy - s, 2 * s, 2 * s, r),
    PINK, .55 * a, 1.8);
}
function corridor() {
  const s0 = k.half(.9), T = k.T;
  for (let i = 0; i < 7; i++) {
    const z = (i + (T * .12) % 1);
    const s = s0 * Math.pow(.62, z) * 2.2;
    const al = .28 * clamp(1.6 - z * .22) * clamp(z * 1.3);
    k.stroke((p) => p.roundRect(k.cx - s, k.cy - s * 1.35, 2 * s,
      2.7 * s, s * .08), EDGE, al, 1);
  }
  blit(off.light, .6, 'lighter');
}

// ---- run control
function start(fromLoop = false) {
  if (!fromLoop) t0 = now();
  skipAt = null; perfN = 0; lastF = 0;
  if (snd) snd.stop();
  snd = null;
  if (!TILE && FREEZE === null) {
    snd = audio.run();
    if (snd) { try { scheduleSound(snd); } catch (e) {
      errs.push(String(e)); } }
    const act = navigator.userActivation;
    if (cfg.haptic !== false && navigator.vibrate && act
      && act.hasBeenActive && localStorage.getItem('bt-cel.haptics')
      !== '0') {
      try { navigator.vibrate(hapticPattern()); } catch (_) { /* */ }
    }
  }
}
function skip() {
  if (t0 !== null && time() < TM.end && skipAt === null) {
    skipAt = time(); if (snd) snd.stop();
    try { navigator.vibrate && navigator.userActivation?.hasBeenActive
      && navigator.vibrate(0); } catch (_) { /* */ }
  }
}
function pct(a, n, q) {
  const s = Array.from(a.subarray(0, n)).filter((v) => v > 0)
    .sort((x, y) => x - y);
  return s.length ? +s[Math.min(s.length - 1, Math.floor(q * s.length))]
    .toFixed(2) : null;
}

export function play(c) {
  cfg = c;
  document.title = `Ball Twister celebration: ${c.name}`;
  const go = async () => {
    try { await document.fonts.load('24px "Tilt Neon"'); } catch (_) { /**/ }
    layout();
    addEventListener('resize', layout);
    if (FREEZE === null) {
      if (TILE) { t0 = now() + IDLE_TILE; }
      else setTimeout(() => { if (t0 === null) start(); }, IDLE_PAGE * 1000);
    }
    requestAnimationFrame(frame);
  };
  if (document.readyState === 'loading')
    addEventListener('DOMContentLoaded', go); else go();
  if (!TILE && FREEZE === null) {
    ui.innerHTML = `<a class="small" href="./">All</a>
      <button id="replay">Replay</button>
      <button class="small" id="mute"></button>`;
    const mb = ui.querySelector('#mute');
    const lab = () => { mb.textContent = audio.muted() ? 'Sound off'
      : 'Sound on'; };
    lab();
    mb.onclick = (e) => { e.stopPropagation();
      audio.setMuted(!audio.muted()); lab(); };
    ui.querySelector('#replay').onclick = (e) => {
      e.stopPropagation(); audio.unlock(); t0 = null;
      setTimeout(start, 60);
    };
    addEventListener('pointerdown', (e) => {
      if (e.target.closest('#ui')) return;
      if (t0 === null) { audio.unlock(); setTimeout(start, 60); }
      else skip();
    });
  }
  window.cel = { replay: () => start(), skip, time, errs,
    total: () => TM.end, times: () => ({ ...TM }),
    running: () => t0 !== null && time() >= 0 && time() < TM.end
      && skipAt === null };
  window.perf = () => ({ n: perfN, p50: pct(perfBuf, perfN, .5),
    p95: pct(perfBuf, perfN, .95), max: pct(perfBuf, perfN, 1),
    draw95: pct(drawBuf, perfN, .95),
    long: Array.from(perfBuf.subarray(0, perfN)).filter((v) => v > 20)
      .map((v) => Math.round(v)).slice(0, 8),
    longAt: Array.from(perfBuf.subarray(0, perfN)).findIndex((v) => v > 20),
    dpr: k.dpr, w: fx.width,
    h: fx.height });
}
