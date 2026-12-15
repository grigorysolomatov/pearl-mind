// Shared stage for the door versions (12-15).
// Every level is a door: the solved board sits in the door like a lock.
// Timeline (t = seconds since the solve):
//   t < 0        idle, door closed (the level being played)
//   0 .. LOCK    the lock acknowledgement, shared by every door: the
//                board's three square rings make one full turn, inner
//                first, then a latch click (celebration 07, shorter)
//   LOCK .. +dur the door opens (each door's own animation)
//   after        settled: door open, what is behind it shows
//
//   import { play } from './stage.js';
//   play({ name, dur, behind: 'grid' | 'light' | 'corridor' | 'none',
//          door(k, g, o, t), ball(k, b, o, t), over(k, g, o, t),
//          sound(s, k), haptic: [ms, ...] });
//
// Modes (URL): ?tile=1 loops (idle 2 s -> lock -> open -> hold -> reset),
// silent, no controls (gallery iframes). Default: full page, idle about
// 1.5 s, then plays once; tap during the idle opens at once, tap during
// the opening skips to the open state, Replay closes the door and plays
// again. ?t=<s> freezes at t seconds since the solve (negative = idle).
// Test hooks: window.door = { replay(), skip(), time(), running(), errs }.

import { audio } from './sfx.js';
import { LEVEL } from './level.js';

const QS = new URLSearchParams(location.search);
const TILE = QS.has('tile');
const FREEZE = QS.has('t') ? +QS.get('t') : null;
export const LOCK = 1.05;
const IDLE_TILE = 2.0, IDLE_PAGE = 1.5, HOLD = 1.3, FADE = .35;

// ---- colours: the level's own pair (neon-game/palette.js, 'two-three')
export const LIT = [0.725, 1.2, 0.55];
export const DARK = [0.164, 0.018, 0.228];
// door lines: a cool, quiet steel-cyan; accent = soft violet
export const EDGE = [0.36, 0.72, 1];
export const ACC = [0.75, 0.4, 1];
export const WARM = [1, 0.72, 0.42];
export function hue(h) {
  const f = (n) => {
    let k = Math.min(1, Math.max(0, Math.abs(((h + n) % 1 + 1) % 1 * 6 - 3)
      - 1));
    return k * k * (3 - 2 * k);
  };
  return [f(0), f(2 / 3), f(1 / 3)];
}
export const mix = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const ease = {
  out: (u) => 1 - (1 - clamp(u)) ** 3,
  in: (u) => clamp(u) ** 3,
  inOut: (u) => { u = clamp(u);
    return u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; },
  sine: (u) => .5 - .5 * Math.cos(Math.PI * clamp(u)),
  bell: (u) => (u <= 0 || u >= 1) ? 0 : Math.sin(Math.PI * u),
};
// progress of a sub-step [a, b] of u, eased
export const seg = (u, a, b, f = ease.inOut) => f((u - a) / (b - a));

// ---- the flat neon disc of the neon game, as cached sprites
const sprites = new Map();
function sprite(col, glow = 1) {
  const q = col.map((v) => Math.round(clamp(v) * 15));
  const key = q.join(',') + ':' + Math.round(glow * 10);
  if (sprites.has(key)) return sprites.get(key);
  if (sprites.size > 600) sprites.delete(sprites.keys().next().value);
  const c = q.map((v) => v / 15);
  const cv = document.createElement('canvas'); cv.width = cv.height = 112;
  const g = cv.getContext('2d'), im = g.createImageData(112, 112);
  for (let y = 0; y < 112; y++) for (let x = 0; x < 112; x++) {
    const d = Math.hypot(x - 55.5, y - 55.5) / 112 * 2.9;
    const u = clamp((1.45 - d) / .55);
    const aa = clamp((.32 - d) / .02);
    const e = (aa * .85 + .55 * glow * Math.exp(-Math.max(d - .31, 0) * 6))
      * u * u * (3 - 2 * u);
    // additive light on a transparent layer: alpha = brightest channel
    const j = (y * 112 + x) * 4, v = [0, 1, 2].map((k) => 1 - Math.exp(
      -c[k] * e * 1.2)), a = Math.max(v[0], v[1], v[2], 1e-4);
    for (let k = 0; k < 3; k++) im.data[j + k] = 255 * v[k] / a;
    im.data[j + 3] = 255 * a;
  }
  g.putImageData(im, 0, 0); sprites.set(key, cv); return cv;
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
#lv .top { transition: opacity .4s; }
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

// ---- the kit handed to every door
const g = fx.getContext('2d');
const lit = new Set(LEVEL.target.map(([r, c]) => (r + 3) * 7 + c + 3));
const rgb = (col, a = 1) => `rgba(${col.map((v) => Math.round(255
  * clamp(v))).join(',')},${clamp(a)})`;
const k = {
  W: 0, H: 0, dpr: 1, cell: 0, bx: 0, by: 0, cx: 0, cy: 0, size: 0,
  balls: [], pic: [], state: {}, T: 0, LOCK,
  LIT, DARK, EDGE, ACC, WARM, hue, mix, clamp, ease, seg, rgb,
  // flat neon disc: x, y in CSS px, size in cells of `cell` px
  disc(x, y, cell, col, a = 1, glow = 1) {
    if (a <= 0.003 || cell <= 0.2) return;
    const op = g.globalCompositeOperation;
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = Math.min(1, a);
    g.drawImage(sprite(col, glow), x - 1.45 * cell, y - 1.45 * cell,
      2.9 * cell, 2.9 * cell);
    g.globalAlpha = 1; g.globalCompositeOperation = op;
  },
  // neon stroke of the current path builder: soft wide glow + thin core.
  // a ~ .35 is the calm default; w in CSS px.
  stroke(path, col = EDGE, a = .35, w = 1.4) {
    if (a <= .003) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    g.lineJoin = 'round'; g.lineCap = 'round';
    g.beginPath(); path(g);
    g.strokeStyle = rgb(col, a * .16); g.lineWidth = w * 4.5; g.stroke();
    g.strokeStyle = rgb(mix(col, [1, 1, 1], .25), a); g.lineWidth = w;
    g.stroke(); g.restore();
  },
  line(x1, y1, x2, y2, col, a, w) {
    k.stroke((p) => { p.moveTo(x1, y1); p.lineTo(x2, y2); }, col, a, w);
  },
  // opaque door surface (hides what is behind); tint = faint colour
  fill(path, tint = null, a = 1) {
    g.save(); g.globalCompositeOperation = 'source-over';
    g.globalAlpha = clamp(a); g.beginPath(); path(g);
    g.fillStyle = tint ? rgb(tint) : '#010103'; g.fill(); g.restore();
  },
  // clip to everything outside the board square (+ margin in cells)
  outsideBoard(fn, m = .55, dx = 0, dy = 0) {
    const s = k.size / 2 + (m - .4) * k.cell;
    g.save(); g.beginPath(); g.rect(-9, -9, k.W + 18, k.H + 18);
    g.roundRect(k.cx - s + dx, k.cy - s + dy, 2 * s, 2 * s, k.cell * .5);
    g.clip('evenodd'); fn(); g.restore();
  },
  // board-sized square around the centre, half side in px (+m cells)
  half(m = .55) { return k.size / 2 + (m - .4) * k.cell; },
  // a door leaf: opaque dark polygon (pts = [[x, y], ...] in px), moved
  // by dx, dy, outlined in neon. o.edges = indices of the edges to
  // outline (default all); o.tint = surface colour.
  poly(pts, o = {}) {
    const dx = o.dx || 0, dy = o.dy || 0;
    const path = (p) => { pts.forEach(([x, y], i) => i ? p.lineTo(x + dx,
      y + dy) : p.moveTo(x + dx, y + dy)); p.closePath(); };
    if (o.fill !== false) k.fill(path, o.tint || null, o.fa ?? 1);
    if (o.edges) {
      for (const i of o.edges) { const a = pts[i], b = pts[(i + 1)
        % pts.length];
        k.line(a[0] + dx, a[1] + dy, b[0] + dx, b[1] + dy, o.col || EDGE,
          o.a ?? .3, o.w ?? 1.3); }
    } else k.stroke(path, o.col || EDGE, o.a ?? .3, o.w ?? 1.3);
  },
  // a moving door part: polygon pts (px, closed position) moved by dx, dy;
  // filled with the dark door surface, then fn() draws its details in
  // closed-position coordinates, clipped to the part and moved with it.
  leaf(pts, dx, dy, fn) {
    g.save(); g.translate(dx, dy); g.beginPath();
    pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y));
    g.closePath(); g.clip();
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#010103';
    g.fill(); if (fn) fn(); g.restore();
  },
  // the lock housing: rounded frame around the board (calm, dim)
  housing(a = .3, m = .55, col = EDGE, dx = 0, dy = 0, w = 1.4) {
    const s = k.half(m);
    k.fill((p) => p.roundRect(k.cx - s + dx, k.cy - s + dy, 2 * s, 2 * s,
      k.cell * .45));
    k.stroke((p) => p.roundRect(k.cx - s + dx, k.cy - s + dy, 2 * s, 2 * s,
      k.cell * .45), col, a, w);
  },
  // soft light blob (gradient), additive
  glow(x, y, r, col, a) {
    if (a <= .003 || r <= 1) return;
    g.save(); g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgb(col, a)); gr.addColorStop(1, rgb(col, 0));
    g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore();
  },
};
k.g = g;

function layout() {
  k.dpr = Math.min(devicePixelRatio || 1, 2);
  k.W = innerWidth; k.H = innerHeight;
  fx.width = Math.round(k.W * k.dpr); fx.height = Math.round(k.H * k.dpr);
  const r = boardEl.getBoundingClientRect();
  k.size = r.width; k.cell = r.width / 7.8;
  k.cx = r.left + r.width / 2; k.cy = r.top + r.height / 2;
  k.bx = k.cx - 3 * k.cell; k.by = k.cy - 3 * k.cell;
  k.hdr = topEl.getBoundingClientRect().bottom - k.cell * .2;
  k.balls = []; k.pic = [];
  for (let rr = 0; rr < 7; rr++) for (let c = 0; c < 7; c++) {
    const b = { r: rr, c, i: rr * 7 + c, lit: lit.has(rr * 7 + c),
      x: k.bx + c * k.cell, y: k.by + rr * k.cell,
      d: Math.hypot(rr - 3, c - 3), ring: Math.max(Math.abs(rr - 3),
        Math.abs(c - 3)) };
    k.balls.push(b); if (b.lit) k.pic.push(b);
  }
}

// ---- what is behind the door
// 'grid': the menu's neon disc grid, ALIGNED with the board lattice
// (same cell, same centre), slow diagonal rainbow, dimmed; board cells
// are left out (the board's own balls sit there).
// 'light': soft cool light. 'corridor': the next door down a corridor.
function behind(kind, T, a) {
  if (kind === 'none' || a <= .003) return;
  if (kind === 'grid') {
    const n = Math.ceil(Math.max(k.W, k.H) / k.cell / 2) + 2;
    for (let r = -n; r <= n; r++) for (let c = -n; c <= n; c++) {
      if (Math.abs(r) <= 3 && Math.abs(c) <= 3) continue;
      // fade out toward the header text, nothing right under it
      const top = clamp((k.cy + r * k.cell - k.hdr) / (1.5 * k.cell));
      if (top <= 0) continue;
      const x = k.cx + c * k.cell, y = k.cy + r * k.cell;
      if (x < -k.cell || x > k.W + k.cell || y < -k.cell || y > k.H + k.cell)
        continue;
      const h = (c - r) * .035 + T * .016;
      const fade = clamp(1.25 - Math.hypot(r, c) / (n * 1.1));
      k.disc(x, y, k.cell, hue(h).map((v) => v * .75), a * .3 * top
        * (.55 + .45 * fade), .6);
    }
  } else if (kind === 'light') {
    const R = Math.hypot(k.W, k.H) * .62;
    k.glow(k.cx, k.cy, R, [0.32, 0.42, .75], a * .14);
    k.glow(k.cx, k.cy, R * .5, [.6, .7, 1], a * .08);
  } else if (kind === 'corridor') {
    // receding door frames: squares toward a vanishing point at the board
    const s0 = k.half(.9);
    k.glow(k.cx, k.cy, s0 * 1.3, [.35, .45, .8], a * .1);
    for (let i = 0; i < 7; i++) {
      const z = (i + (T * .12) % 1);
      const s = s0 * Math.pow(.62, z) * 2.2;
      const al = a * .28 * clamp(1.6 - z * .22) * clamp(z * 1.3);
      k.stroke((p) => p.roundRect(k.cx - s, k.cy - s * 1.35, 2 * s,
        2.7 * s, s * .08), EDGE, al, 1);
    }
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      k.line(k.cx + sx * s0 * .3, k.cy + sy * s0 * .4, k.cx + sx * k.W,
        k.cy + sy * k.W * 1.35, EDGE, a * .12, 1);
    }
  }
}

// ---- the shared lock acknowledgement (rings turn, latch clicks)
const RING_ST = [0, .1, .2], RING_DUR = .75;
function lockBall(b, t) {
  if (!b.ring) { const p = ease.bell((t - .82) / .4);
    return { s: 1 + .2 * p, glow: 1 + 1.2 * p }; }
  const u = clamp((t - RING_ST[b.ring - 1]) / RING_DUR);
  const a = (b.ring % 2 ? 1 : -1) * 6.2832 * ease.inOut(u);
  const dx = b.x - k.cx, dy = b.y - k.cy;
  const x = k.cx + dx * Math.cos(a) - dy * Math.sin(a),
    y = k.cy + dx * Math.sin(a) + dy * Math.cos(a);
  const m = Math.sin(Math.PI * u);
  return { dx: x - b.x, dy: y - b.y, s: 1 - .08 * m, glow: 1 + .5 * m };
}

// ---- run loop
let door = null, t0 = null, skipAt = null, snd = null, errs = [];
let idle = TILE ? IDLE_TILE : IDLE_PAGE, waiting = !TILE;
const now = () => performance.now() / 1000;
// seconds since the solve; negative while idle
function time() {
  if (FREEZE !== null) return FREEZE;
  if (t0 === null) return -idle;
  return now() - t0;
}
const total = () => LOCK + door.dur;
function frame() {
  requestAnimationFrame(frame);
  if (!door || !k.W) return;
  let t = time();
  const end = total() + .02;
  if (TILE && t > end + HOLD + 2 * FADE) { t0 = now() + IDLE_TILE;
    start(true); t = time(); }
  if (skipAt !== null) t = Math.max(t, end);
  if (!TILE && t > end) t = end;
  const T = Math.min(t, end);
  // tile reset: fade out after the hold, fade in while idle
  let fa = 1;
  if (TILE) {
    if (t > end + HOLD) fa = clamp(1 - (t - end - HOLD) / FADE);
    if (t < 0 && t > -IDLE_TILE) fa = Math.min(fa,
      clamp((t + IDLE_TILE) / FADE));
  }
  fx.style.opacity = String(fa);
  const o = clamp((T - LOCK) / door.dur);
  topEl.style.opacity = String(TILE ? Math.max(fa, .0) : 1);
  k.T = now(); k.t = T; k.o = o;
  g.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.fillStyle = '#000'; g.fillRect(0, 0, k.W, k.H);
  try {
    behind(door.behind || 'grid', FREEZE !== null ? FREEZE + 20 : k.T,
      o > 0 ? 1 : 0);
    if (door.door) door.door(k, g, o, T);
    // feathered dark backing under the board once the door moves, so
    // what is behind never washes or peeks between the balls
    if (o > 0) backing();
    headShade();
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 1;
    for (const b of k.balls) {
      let m = null;
      if (T > 0 && T < LOCK) m = lockBall(b, T);
      else if (T >= LOCK && door.ball) m = door.ball(k, b, o, T);
      if (m && m.hide) continue;
      const x = b.x + (m?.dx || 0), y = b.y + (m?.dy || 0);
      const col = m?.col || (b.lit ? LIT : DARK);
      k.disc(x, y, k.cell * (m?.s ?? 1), col, m?.a ?? 1, m?.glow ?? 1);
    }
    if (door.over) door.over(k, g, o, T);
  } catch (e) {
    errs.push(String(e)); console.error(e); door = null;
  }
}

// soft dark oval behind the header, so no door line runs through text
function headShade() {
  const r = topEl.getBoundingClientRect();
  const x = r.left + r.width / 2, y = r.top + r.height / 2;
  const rx = Math.max(r.width * .75, k.W * .36), ry = r.height * .85;
  g.save(); g.globalCompositeOperation = 'source-over';
  g.translate(x, y); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, 'rgba(0,0,0,.97)'); gr.addColorStop(.6, 'rgba(0,0,0,.9)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(-rx, -rx, 2 * rx, 2 * rx); g.restore();
}
function backing() {
  const s = k.size / 2 - .1 * k.cell, bl = .45 * k.cell;
  g.save(); g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#000'; g.shadowColor = '#000';
  g.shadowBlur = bl * k.dpr; g.shadowOffsetX = 1e4 * k.dpr;
  g.beginPath();
  g.roundRect(k.cx - s - 1e4, k.cy - s, 2 * s, 2 * s, k.cell * .6);
  g.fill(); g.fill(); g.restore();
}

// sound wrapper: the door schedules from the moment it starts opening
function shift(s, d) {
  return {
    tone: (f, at, ...r) => s.tone(f, at + d, ...r),
    glass: (f, at, ...r) => s.glass(f, at + d, ...r),
    pad: (f, at, ...r) => s.pad(f, at + d, ...r),
    noise: (at, ...r) => s.noise(at + d, ...r),
    thump: (at, ...r) => s.thump(at + d, ...r),
    // air leaving a seal
    hiss: (at, dur = .6, gn = .05) => s.noise(at + d, dur, 5200, 1800,
      gn, .7),
    // servo / motor sweep (soft triangle glide + band noise)
    servo: (at, dur = .8, gn = .035, f = 150) => {
      s.tone(f, at + d, dur, gn, 'triangle', .1, 1.35);
      s.noise(at + d, dur, 600, 900, gn * .6, 3);
    },
    // short mechanical latch
    latch: (at, gn = .1) => { s.tone(1900, at + d, .035, gn, 'triangle',
      .05); s.thump(at + d + .01, gn * 2.5); },
  };
}

function start(fromLoop = false) {
  if (!fromLoop) t0 = now();
  skipAt = null; k.state = {};
  if (snd) snd.stop();
  snd = null;
  if (door.start) door.start(k);
  if (!TILE && FREEZE === null) {
    snd = audio.run();
    if (snd) {
      try {
        const sh = shift(snd, 0);
        RING_ST.forEach((a, i) => snd.tone(900 + 220 * i, a, .05, .08,
          'triangle', .1));
        sh.latch(LOCK - .08, .09);
        if (door.sound) door.sound(shift(snd, LOCK), k);
      } catch (e) { errs.push(String(e)); }
    }
    const act = navigator.userActivation;
    if (navigator.vibrate && (!act || act.hasBeenActive)
      && localStorage.getItem('bt-cel.haptics') !== '0') {
      const pat = [5, 95, 5, 95, 5, Math.round(LOCK * 1000 - 290), 12]
        .concat(door.haptic ? [60, ...door.haptic] : []);
      try { navigator.vibrate(pat); } catch (_) { /* blocked */ }
    }
  }
}
function skip() {
  if (time() < total() && skipAt === null) {
    skipAt = time(); if (snd) snd.stop();
    try { navigator.vibrate && navigator.userActivation?.hasBeenActive
      && navigator.vibrate(0); } catch (_) { /* */ }
  }
}
function close() {            // back to the idle, closed door
  t0 = null; skipAt = null; if (snd) snd.stop(); snd = null;
  waiting = true; idleSince = now();
}
let idleSince = now();

export function play(c) {
  door = c;
  document.title = `Ball Twister door: ${c.name}`;
  const go = async () => {
    try { await document.fonts.load('24px "Tilt Neon"'); } catch (_) { /**/ }
    layout();
    addEventListener('resize', layout);
    if (FREEZE !== null) { if (door.start) door.start(k); }
    else if (TILE) { t0 = now() + IDLE_TILE; start(true); }
    else { idleSince = now();
      setTimeout(() => { if (waiting && t0 === null) { waiting = false;
        start(); } }, IDLE_PAGE * 1000); }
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
      e.stopPropagation(); audio.unlock(); close();
      setTimeout(() => { if (t0 === null) { waiting = false; start(); } },
        900);
    };
    addEventListener('pointerdown', (e) => {
      if (e.target.closest('#ui')) return;
      if (t0 === null) { audio.unlock(); waiting = false;
        setTimeout(start, 60); } else skip();
    });
  }
  window.door = { replay: () => { close(); waiting = false; start(); },
    skip, time, errs, close,
    running: () => t0 !== null && time() >= 0 && time() < total()
      && skipAt === null };
}
