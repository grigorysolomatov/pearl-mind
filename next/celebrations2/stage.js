// Shared stage for the celebration versions (12-15); round-2 copy:
// the settled state keeps the aligned lattice (kit.js), loop 5.5 s.
// One full-screen 2D canvas over the 'Turning wheel' background (bg.js):
// level header (logo + start -> target pair), the SOLVED board of a real
// level ('Two = Three', target picture) as flat neon discs in the neon
// game's two colours, a quiet move count, and the celebration on top.
//
//   import { play } from './stage.js';
//   play({ name, dur, start(k), ball(k, b, t), under(k, g, t),
//          draw(k, g, t), sound(s, k), haptic: [ms, ...] });
//
// Modes (URL): ?tile=1 loops every LOOP s, silent, no controls (gallery
// iframes). Default: full page, plays once after load, tap = skip to the
// settled state, Replay button, mute toggle shared with the gallery.
// ?t=<s> freezes the celebration (and the background) at t seconds.
// ?medal=bronze|silver|gold|diamond picks the medal tier (default gold).
// Test hooks: window.cel = { replay(), skip(), time(), running(), errs }.

import { audio } from './sfx.js';
import { LEVEL } from './level.js';

const QS = new URLSearchParams(location.search);
const TILE = QS.has('tile');
const FREEZE = QS.has('t') ? +QS.get('t') : null;
const TIER = QS.get('medal') || 'gold';
const LOOP = 5.5;

// ---- colours: same values as neon-game/visuals.js
export const LIT = [0.12, 0.86, 1];
export const DARK = [0.23, 0.025, 0.42];
export const PINK = [1, 0.18, 0.78];
export const AMBER = [1, 0.62, 0.12];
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
  back: (u) => { u = clamp(u); const c = 1.7;
    return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; },
  bell: (u) => (u <= 0 || u >= 1) ? 0 : Math.sin(Math.PI * u),
};
export function rng(seed) { let a = seed >>> 0; return () => {
  a = (a + 0x6D2B79F5) >>> 0; let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---- the disc look of bg.js / visuals.js as cached sprites (112 px,
// drawn at 2.9 cells: solid disc radius .31 cell + exponential skirt)
const sprites = new Map();
function sprite(col, glow = 1) {
  const q = col.map((v) => Math.round(clamp(v) * 15));
  const key = q.join(',') + ':' + glow;
  if (sprites.has(key)) { const v = sprites.get(key);
    sprites.delete(key); sprites.set(key, v); return v; }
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
    // additive light on a transparent layer: alpha = brightest channel,
    // colour un-premultiplied, so the background shows between discs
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
html, body { margin: 0; height: 100%; overflow: hidden; }
body { color: #fff; font-family: 'Tilt Neon', sans-serif;
  -webkit-font-smoothing: antialiased; user-select: none;
  -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
#bg { opacity: 0; filter: brightness(.85); }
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
#lv .cap { height: 202px; flex-shrink: 0; display: flex;
  flex-direction: column; align-items: center; }
#cap { font-size: 24px; color: #ffe6fb; margin: 10px 0 0; opacity: 0;
  text-shadow: 0 0 2px #fff, 0 0 8px #ff4fd877; }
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
lv.innerHTML = `<h2 class="logo">Ball Twister</h2>
  <span class="pair"><img alt=""><svg viewBox="0 0 40 16"
  aria-hidden="true"><path d="M2 8H35M28 2L36 8L28 14" fill="none"
  stroke="currentColor" stroke-width="1.6" stroke-linecap="round"
  stroke-linejoin="round"/></svg><img alt=""></span>
  <p class="moves">${LEVEL.optimal} moves</p><div id="board"></div>
  <div class="cap"><p id="cap"></p></div>`;
const [imA, imB] = lv.querySelectorAll('.pair img');
imA.src = thumbURL(LEVEL.start); imB.src = thumbURL(LEVEL.target);
const boardEl = lv.querySelector('#board');
const ui = document.createElement('div'); ui.id = 'ui';
const mount = () => {
  document.body.append(fx, lv);
  if (!TILE && FREEZE === null) document.body.append(ui);
};
if (document.body) mount(); else addEventListener('DOMContentLoaded', mount);

// ---- medal images
export const medals = {};
for (const m of ['bronze', 'silver', 'gold', 'diamond']) {
  const im = new Image(); im.src = `medals/coin-${m}.webp`; medals[m] = im;
}

// ---- the kit handed to every celebration
const g = fx.getContext('2d');
const lit = new Set(LEVEL.target.map(([r, c]) => (r + 3) * 7 + c + 3));
const k = {
  W: 0, H: 0, dpr: 1, cell: 0, bx: 0, by: 0, cx: 0, cy: 0, size: 0,
  balls: [], pic: [], tier: TIER, medals, state: {},
  LIT, DARK, PINK, AMBER, hue, mix, clamp, ease, rng,
  cap: null, lv, logo: null,
  // background grid of bg.js: cell size in px and centre
  bgCell: 0,
  // flat neon disc: x, y in CSS px, size in cells of `cell` px
  disc(x, y, cell, col, a = 1, glow = 1) {
    if (a <= 0.003 || cell <= 0.2) return;
    g.globalAlpha = Math.min(1, a);
    g.drawImage(sprite(col, glow), x - 1.45 * cell, y - 1.45 * cell,
      2.9 * cell, 2.9 * cell);
    g.globalAlpha = 1;
  },
  // thin neon ring (stroke) of radius rad px
  ring(x, y, rad, col, a = 1, w = 2) {
    if (a <= 0.003 || rad <= 0) return;
    const s = `rgb(${col.map((v) => Math.round(255 * clamp(v))).join(',')})`;
    g.save(); g.globalAlpha = clamp(a);
    g.lineWidth = w * 3; g.strokeStyle = s; g.globalAlpha = clamp(a) * .18;
    g.beginPath(); g.arc(x, y, rad, 0, 7); g.stroke();
    g.globalAlpha = clamp(a); g.lineWidth = w;
    g.strokeStyle = `rgb(${col.map((v) => Math.round(255 * clamp(.35 + v)))
      .join(',')})`;
    g.beginPath(); g.arc(x, y, rad, 0, 7); g.stroke(); g.restore();
  },
  bgv: 0,
  bg(v) { const c = document.getElementById('bg'); k.bgv = clamp(v);
    if (c) c.style.opacity = String(k.bgv); },
  text(s, a = 1) { k.cap.textContent = s; k.cap.style.opacity = String(a); },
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
  k.balls = []; k.pic = [];
  for (let rr = 0; rr < 7; rr++) for (let c = 0; c < 7; c++) {
    const b = { r: rr, c, i: rr * 7 + c, lit: lit.has(rr * 7 + c),
      x: k.bx + c * k.cell, y: k.by + rr * k.cell,
      d: Math.hypot(rr - 3, c - 3) };
    k.balls.push(b); if (b.lit) k.pic.push(b);
  }
  const CS = 2 / 7 * Math.min(1, (k.W / k.H) * (860 / 412));
  k.bgCell = Math.min(k.W, k.H) / 2 * CS;
  k.cap = document.getElementById('cap');
  k.logo = lv.querySelector('.logo');
}

// ---- run loop
let cel = null, t0 = null, skipAt = null, snd = null, errs = [];
const now = () => performance.now() / 1000;
function time() {
  if (FREEZE !== null) return FREEZE;
  if (t0 === null) return -1;
  return now() - t0;
}
function frame() {
  requestAnimationFrame(frame);
  if (!cel || !k.W) return;
  let t = time();
  if (TILE && t > LOOP) { start(); t = 0; }
  const settled = cel.dur + 0.05;
  if (skipAt !== null) t = settled;
  // round 2: before the first start show the plain solved board (t = 0),
  // since the settled state here includes the background lattice
  const T = t < 0 ? 0 : Math.min(t, settled);
  g.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.clearRect(0, 0, k.W, k.H);
  try {
    // feathered dark backing behind the board while the background
    // shows, so its (differently spaced) grid never peeks between balls
    const pa = (cel.panel ?? 1) * k.bgv;
    if (pa > 0.004) {
      const m = .45 * k.cell, s = k.size - 2 * m + 0, bl = .5 * k.cell;
      g.save(); g.fillStyle = '#000'; g.shadowColor = '#000';
      g.globalAlpha = Math.min(1, pa * 2.5);
      g.shadowBlur = bl * k.dpr; g.shadowOffsetX = 1e4 * k.dpr;
      g.beginPath();
      g.roundRect(k.cx - s / 2 - 1e4, k.cy - s / 2, s, s, k.cell * .6);
      g.fill(); g.fill(); g.restore();
    }
    g.globalCompositeOperation = 'lighter';
    if (cel.under) cel.under(k, g, T);
    g.globalCompositeOperation = 'lighter';
    for (const b of k.balls) {
      const m = cel.ball ? cel.ball(k, b, T) : null;
      if (m && m.hide) continue;
      const x = b.x + (m?.dx || 0), y = b.y + (m?.dy || 0);
      const col = m?.col || (b.lit ? LIT : DARK);
      k.disc(x, y, k.cell * (m?.s ?? 1), col, m?.a ?? 1, m?.glow ?? 1);
    }
    g.globalCompositeOperation = 'lighter';
    if (cel.draw) cel.draw(k, g, T);
  } catch (e) {
    errs.push(String(e)); console.error(e); cel = null;
  }
}

function start() {
  t0 = now(); skipAt = null; k.state = {};
  if (snd) snd.stop();
  snd = null;
  k.bg(0); k.text('', 0);
  if (cel.start) cel.start(k);
  if (!TILE && FREEZE === null) {
    snd = audio.run();
    if (snd && cel.sound) {
      try { cel.sound(snd, k); } catch (e) { errs.push(String(e)); }
    }
    // haptics need a prior tap (browsers block vibrate otherwise)
    const act = navigator.userActivation;
    if (cel.haptic && navigator.vibrate && (!act || act.hasBeenActive)
      && localStorage.getItem(
      'bt-cel.haptics') !== '0') {
      try { navigator.vibrate(cel.haptic); } catch (_) { /* blocked */ }
    }
  }
}
function skip() {
  if (time() < cel.dur && skipAt === null) {
    skipAt = time(); if (snd) snd.stop(); k.bg(0);
    try { navigator.vibrate && navigator.userActivation?.hasBeenActive
      && navigator.vibrate(0); } catch (_) { /* */ }
  }
}

export function play(c) {
  cel = c;
  document.title = `Ball Twister celebration: ${c.name}`;
  const go = async () => {
    try { await document.fonts.load('24px "Tilt Neon"'); } catch (_) { /**/ }
    layout();
    addEventListener('resize', layout);
    if (FREEZE !== null) { if (cel.start) cel.start(k); }
    else setTimeout(start, TILE ? 400 : 700);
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
      e.stopPropagation(); audio.unlock();
      // wait one tick so a fresh AudioContext is running
      setTimeout(start, 60);
    };
    addEventListener('pointerdown', (e) => {
      if (e.target.closest('#ui')) return; skip(); });
  }
  window.cel = { replay: start, skip, time, errs,
    running: () => time() >= 0 && time() < cel.dur && skipAt === null };
}
