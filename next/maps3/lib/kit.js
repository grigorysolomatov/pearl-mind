// Vault-map mockups (maps3: elevator to vault floors): shared
// scaffold, copied from design/maps/lib/kit.js; hotspots also take
// rectangles (hw, hh). Every version imports this module.
//
// Map data comes from the real level lists (lib/levels.js, a copy of
// design/neon-game/levels.js): Learn 0..2 in a row, then Play on three
// branches (Play i opens after Play i-3; the first three after Learn).
// A version only ever sees VISIBLE vaults: solved ones and the ones open
// now. Nothing here exposes locked vaults or how many levels exist.
//
// Progress is simulated (demo bar: early / mid / late / yours, plus
// 'unlock next'); 'yours' reads this browser's neon-game records. The
// simulation lives in localStorage 'bt-maps.sim'; game progress is only
// read, never written.
//
// Contract for a version page (NN.html imports NN.js which calls):
//   const kit = await mapKit({ title, bg })   page shell + demo bar
//     bg: 'on' | 'dim' | 'off'   the game's Turning-wheel background
//   kit.visible()      [{ key, id, name, list, i, branch, depth, seq,
//                        parent, solved, medal, current, palette, level }]
//                      branch -1 = Learn trunk, 0..2 = Play lines;
//                      depth = steps from the first vault; seq = rank
//                      among visible vaults in unlock order
//   kit.on(fn)         fn({ reason: 'load'|'preset'|'unlock',
//                           revealed: [key] }) after every change
//   kit.reveal(key)    0..1 progress of that vault's reveal (1 = settled;
//                      REVEAL_MS long, eased by the version)
//   kit.revealing()    true while any reveal runs
//   kit.hotspots(layer, [{ node, x, y, r }])  syncs one invisible tap
//                      button per vault ([data-vault]) inside `layer`
//                      (absolute px in the layer); tap -> kit.enter(node)
//   kit.enter(node)    'level would start here' screen (Vertical passage)
//   kit.canvas(host)   { cv, g, w, h, dpr, fit() } dpr capped at 2
//   kit.sprite(rgb)    cached neon disc (bg.js recipe), 160 px, any colour
//   kit.ball(g,x,y,cell,rgb,a)  draws it ('lighter'), radius .31 cell core
//   kit.medal(tier)    preloaded coin Image; kit.thumb(node,'start'|'target',px)
//   kit.hue(h)         rainbow colour as bg.js, rgb 0..1
//   kit.loop(draw)     rAF; draw(now) runs while kit.awake() or after
//                      kit.invalidate(); versions call invalidate on input
//   kit.now()          clock (frozen by map.freeze(ms) for screenshots)
// window.map = { kit, unlockNext, preset(p), freeze(ms|null), audit() }.
import { LEARN, PLAY } from './levels.js?v=maps3a';
import { paletteFor } from './palette.js?v=maps3a';
import { thumb, pair } from './visuals.js?v=maps3a';

export const REVEAL_MS = 1600;
const QS = new URLSearchParams(location.search);
const KEY = 'bt-maps.sim';
const PRESETS = { early: 2, mid: 13, late: 30 };

// ---- graph (private) ------------------------------------------------
const GRAPH = [
  ...LEARN.map((level, i) => ({ key: 'learn:' + i, list: 'learn', i, level,
    parent: i ? 'learn:' + (i - 1) : null, branch: -1, depth: i })),
  ...PLAY.map((level, i) => ({ key: 'play:' + i, list: 'play', i, level,
    parent: i < 3 ? 'learn:' + (LEARN.length - 1) : 'play:' + (i - 3),
    branch: i % 3, depth: LEARN.length + Math.floor(i / 3) })),
];
GRAPH.forEach((n, k) => { n.order = k; });
const byKey = new Map(GRAPH.map((n) => [n.key, n]));

function hash(s) {
  let h = 2166136261;
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
const TIERS = ['diamond', 'diamond', 'gold', 'gold', 'gold', 'silver',
  'silver', 'bronze', 'gold', 'silver'];
const simMedal = (key) => TIERS[hash(key + 'm') % TIERS.length];

// ---- progress -------------------------------------------------------
function load() {
  try { return JSON.parse(localStorage.getItem(KEY)) || null; }
  catch (_) { return null; }
}
let sim = load() || { preset: 'early', solved: {} };
if (QS.get('p') && ['early', 'mid', 'late', 'yours'].includes(QS.get('p'))) {
  sim = { preset: QS.get('p'), solved: {} };
}
function fromPreset(p) {
  const solved = {};
  if (p === 'yours') {
    for (const n of GRAPH) {
      let s = null;
      try { s = JSON.parse(localStorage.getItem('bt-neon.lv.' + n.level.id)); }
      catch (_) { /* */ }
      if (s && Number.isFinite(s.best)) solved[n.key] = medalOf(s.best, n);
    }
  } else {
    GRAPH.slice(0, PRESETS[p] ?? 2).forEach((n) => {
      solved[n.key] = simMedal(n.key); });
  }
  return solved;
}
function medalOf(best, n) {
  const o = n.level.optimal;
  if (best <= o) return 'diamond';
  if (best <= o + Math.max(1, Math.round(o / 4))) return 'gold';
  if (best <= o + Math.max(3, Math.round(o * 3 / 4))) return 'silver';
  return 'bronze';
}
if (!sim.solved || !Object.keys(sim.solved).length) {
  sim.solved = fromPreset(sim.preset);
}
const save = () => {
  if (QS.get('tile')) return;
  try { localStorage.setItem(KEY, JSON.stringify(sim)); } catch (_) { /**/ }
};

function visibleSet() {
  const S = sim.solved;
  return GRAPH.filter((n) => S[n.key] || !n.parent || S[n.parent]);
}
let VIS = [];
function rebuild() {
  VIS = visibleSet().map((n, seq) => ({
    key: n.key, id: n.level.id, name: n.level.name, list: n.list, i: n.i,
    branch: n.branch, depth: n.depth, seq, parent: n.parent,
    solved: !!sim.solved[n.key], medal: sim.solved[n.key] || null,
    current: !sim.solved[n.key], palette: paletteFor(n.level.id),
    level: { id: n.level.id, start: n.level.start, target: n.level.target },
  }));
}
rebuild();

// ---- clock and reveals ----------------------------------------------
let frozen = null;
const born = new Map(); // key -> reveal start
const now = () => (frozen ?? performance.now());
const reveal = (key) => {
  const t = born.get(key);
  return t == null ? 1 : Math.max(0, Math.min(1, (now() - t) / REVEAL_MS));
};
const revealing = () => [...born.keys()].some((k) => reveal(k) < 1);

const listeners = [];
function emit(reason, revealed = []) {
  for (const fn of listeners) fn({ reason, revealed });
  invalidate();
}
function setPreset(p) {
  sim = { preset: p, solved: fromPreset(p) }; save(); born.clear();
  rebuild(); syncBar(); emit('preset');
}
function unlockNext() {
  const cur = VIS.filter((n) => n.current).sort((a, b) =>
    byKey.get(a.key).order - byKey.get(b.key).order)[0];
  if (!cur) return [];
  const before = new Set(VIS.map((n) => n.key));
  sim.solved[cur.key] = simMedal(cur.key); save();
  rebuild();
  const fresh = VIS.filter((n) => !before.has(n.key)).map((n) => n.key);
  const t = performance.now();
  fresh.forEach((k) => born.set(k, t));
  born.set('solve:' + cur.key, t);
  emit('unlock', fresh);
  return fresh;
}

// ---- drawing helpers ------------------------------------------------
export function hue(h) {
  return [0, 2 / 3, 1 / 3].map((k) => {
    const v = Math.max(0, Math.min(1,
      Math.abs((((h + k) % 1) + 1) % 1 * 6 - 3) - 1));
    return v * v * (3 - 2 * v);
  });
}
const sprites = new Map();
function sprite(rgb) {
  const key = rgb.map((v) => v.toFixed(3)).join();
  if (sprites.has(key)) return sprites.get(key);
  const N = 160, cv = document.createElement('canvas'); cv.width = cv.height = N;
  const g = cv.getContext('2d'), data = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const d = Math.hypot(x - 79.5, y - 79.5) / N * 2.9;
    const u = Math.max(0, Math.min(1, (1.45 - d) / .55));
    const aa = Math.max(0, Math.min(1, (.32 - d) / .02));
    const e = (aa * .85 + .55 * Math.exp(-Math.max(d - .31, 0) * 6))
      * u * u * (3 - 2 * u);
    const j = (y * N + x) * 4;
    const c = rgb.map((v) => 255 * (1 - Math.exp(-v * e * 1.2)));
    const a = Math.max(...c);
    for (let k = 0; k < 3; k++) data.data[j + k] = a ? c[k] * 255 / a : 0;
    data.data[j + 3] = a;
  }
  g.putImageData(data, 0, 0); sprites.set(key, cv); return cv;
}
function ball(g, x, y, cell, rgb, a = 1) {
  if (a <= 0.003 || !(cell > 0)) return;
  g.globalAlpha = Math.min(1, a);
  g.drawImage(sprite(rgb), x - 1.45 * cell, y - 1.45 * cell,
    2.9 * cell, 2.9 * cell);
  g.globalAlpha = 1;
}
const medals = {};
for (const t of ['bronze', 'silver', 'gold', 'diamond']) {
  medals[t] = new Image(); medals[t].src = 'lib/medals/coin-' + t + '.webp';
}
const thumbs = new Map();
function thumbImg(node, which, px) {
  const k = node.key + which + px;
  if (!thumbs.has(k)) {
    const img = thumb(node.level[which], px, node.palette);
    img.onload = () => invalidate();
    thumbs.set(k, img);
  }
  return thumbs.get(k);
}
function canvas(host) {
  const cv = document.createElement('canvas');
  cv.style.cssText = 'position:absolute;left:0;top:0;display:block;';
  host.prepend(cv);
  const o = { cv, g: cv.getContext('2d'), w: 0, h: 0, dpr: 1 };
  o.fit = (w = host.clientWidth, h = host.clientHeight) => {
    o.dpr = Math.min(devicePixelRatio || 1, 2);
    if (w === o.w && h === o.h && cv.width === Math.round(w * o.dpr)) return;
    o.w = w; o.h = h;
    cv.width = Math.round(w * o.dpr); cv.height = Math.round(h * o.dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    invalidate();
  };
  o.begin = () => {
    o.g.setTransform(o.dpr, 0, 0, o.dpr, 0, 0);
    o.g.globalCompositeOperation = 'source-over';
    o.g.clearRect(0, 0, o.w, o.h);
    o.g.globalCompositeOperation = 'lighter';
  };
  o.fit(); return o;
}

// ---- frame loop -----------------------------------------------------
let dirty = true, awakeFn = () => false, drawFn = null;
function invalidate() { dirty = true; }
function loop(draw, awake) {
  drawFn = draw; if (awake) awakeFn = awake;
  const f = () => {
    requestAnimationFrame(f);
    if (document.hidden || screenIsLevel) return;
    if (dirty || revealing() || awakeFn()) { dirty = false; drawFn(now()); }
  };
  requestAnimationFrame(f);
}

// ---- hotspots -------------------------------------------------------
function hotspots(layer, items) {
  const keep = new Set();
  for (const { node, x, y, r, hw, hh } of items) {
    keep.add(node.key);
    let b = layer.querySelector(`:scope > [data-vault="${node.key}"]`);
    if (!b) {
      b = document.createElement('button'); b.className = 'vault-hit';
      b.dataset.vault = node.key; layer.append(b);
      b.addEventListener('click', (e) => { e.stopPropagation();
        const n = VIS.find((v) => v.key === b.dataset.vault);
        if (n && !dragged()) (tapHook || enter)(n); });
    }
    b.setAttribute('aria-label', node.name);
    // rooms: rectangular target (hw, hh half sizes); else a circle of r
    if (hw && hh) {
      b.style.cssText = `left:${x - hw}px;top:${y - hh}px;width:${2 * hw}px;`
        + `height:${2 * hh}px;border-radius:10px;`;
      continue;
    }
    const rr = Math.max(r, 22);
    b.style.cssText = `left:${x - rr}px;top:${y - rr}px;width:${2 * rr}px;`
      + `height:${2 * rr}px;`;
  }
  for (const b of layer.querySelectorAll(':scope > [data-vault]')) {
    if (!keep.has(b.dataset.vault)) b.remove();
  }
}
// versions with drag-to-pan set kit.dragged = () => true right after a pan
let dragged = () => false;
// versions may route vault taps through their own motion first (lift
// ride), which then calls kit.enter(node) itself
let tapHook = null;

// ---- shell, demo bar, level placeholder -----------------------------
const CSS = `
@font-face { font-family: 'Tilt Neon'; src: url('lib/fonts/tilt-neon-400.woff2')
  format('woff2'); font-display: block; }
html { background: #000; } html, body { margin: 0; height: 100%;
  overflow: hidden; }
body { color: #fff; font-family: 'Tilt Neon', sans-serif; user-select: none;
  -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
button { font: inherit; color: inherit; background: none; border: 0;
  padding: 0; cursor: pointer; }
#bg.dim { filter: brightness(.3) saturate(.9); }
#bg.on { filter: brightness(.85); }
.mapscreen { position: fixed; inset: 0; will-change: transform, opacity; }
.maptitle { position: absolute; left: 0; right: 0; top: calc(46px + 1.2vh);
  margin: 0; z-index: 3; text-align: center; font-weight: 400;
  font-size: clamp(38px, 11vw, 58px); line-height: 1; color: #ffe6fb;
  pointer-events: none; text-shadow: 0 0 2px #fff, 0 0 8px #ff4fd8,
  0 0 18px #ff2fc8, 0 0 34px rgba(255, 40, 200, .5); }
.mapscreen::before, .mapscreen::after { content: ''; position: absolute;
  left: 0; right: 0; z-index: 2; pointer-events: none; }
.mapscreen::before { top: 0; height: calc(150px + 2vh);
  background: linear-gradient(#000 0%, rgba(0,0,0,.85) 55%, rgba(0,0,0,0)); }
.mapscreen::after { bottom: 0; height: 15vh;
  background: linear-gradient(rgba(0,0,0,0), rgba(0,0,0,.9) 70%); }
.maphost { position: absolute; inset: 0; overflow: hidden; }
.maplayer { position: absolute; left: 0; top: 0; will-change: transform; }
.vault-hit { position: absolute; border-radius: 50%; z-index: 2; }
.vault-hit:focus-visible { outline: 1.5px solid rgba(120,240,255,.7); }
.demo { position: fixed; left: 0; right: 0; top: 0; z-index: 20;
  display: flex; justify-content: center; gap: 4px; padding: 8px 6px 0;
  font-family: system-ui, sans-serif; font-size: 12.5px; }
.demo button { color: #c9b98f; padding: 6px 8px; border-radius: 12px;
  background: rgba(0,0,0,.55); box-shadow: inset 0 0 0 1px rgba(255,220,150,.18); }
.demo button[aria-pressed=true] { color: #fff0c8;
  box-shadow: inset 0 0 0 1px rgba(255,220,150,.7); }
.demo .un { margin-left: 6px; color: #dcfdff;
  box-shadow: inset 0 0 0 1px rgba(120,230,255,.45); }
.demo .lab { color: #8a8270; padding: 6px 2px; }
.backbtn { position: fixed; bottom: 4.5vh; left: 0; right: 0; margin-inline: auto;
  width: max-content; z-index: 6; padding: 12px 26px; font-size: 22px;
  min-height: 48px; color: #fff0c8;
  text-shadow: 0 0 6px rgba(255, 190, 60, .8), 0 1px 3px #000; }
.ph { position: fixed; inset: 0; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 3vh; z-index: 8;
  background: #000; padding-bottom: 10vh; box-sizing: border-box; }
.ph .pair { display: flex; align-items: center; gap: 14px; }
.ph .pair .arr { color: #bff6ff; opacity: .8; display: flex; }
.ph .arrow { width: 40px; height: 16px; }
.ph .thumb { border-radius: 10px; }
.ph p { margin: 0; font-size: 24px; color: #dcfdff;
  text-shadow: 0 0 6px rgba(0,200,255,.5); }
.ph .small { font-size: 15px; color: #8fa3ad; text-shadow: none; }
body.tile .demo { transform: scale(.92); transform-origin: top center; }
`;
const PRESET_LABEL = [['early', 'early'], ['mid', 'mid'], ['late', 'late'],
  ['yours', 'yours']];
let bar = null;
function syncBar() {
  if (!bar) return;
  for (const b of bar.querySelectorAll('[data-p]')) {
    b.setAttribute('aria-pressed', String(b.dataset.p === sim.preset));
  }
}
let screenIsLevel = false, root = null;
const EASE_OUT = 'cubic-bezier(.22, .8, .24, 1)';
const pose = (y, o) => ({ transform: `translate3d(0,${y}px,0)`, opacity: o });
function passage(from, to, dir) {
  // Vertical passage (design/nav/5): out 190 ms, in 250 ms after 170 ms.
  const d = Math.min(96, innerHeight * .12);
  const a = from.animate([pose(0, 1), pose(-dir * d, 0)],
    { duration: 190, easing: 'cubic-bezier(.4,0,.8,.4)', fill: 'forwards' });
  const b = to.animate([pose(dir * d, 0), pose(0, 1)],
    { duration: 250, delay: 170, easing: EASE_OUT, fill: 'backwards' });
  return Promise.all([a.finished, b.finished]);
}
async function enter(node) {
  if (screenIsLevel) return;
  screenIsLevel = true;
  const ph = document.createElement('section'); ph.className = 'ph';
  ph.dataset.level = node.key;
  ph.append(pair({ id: node.id, start: node.level.start,
    target: node.level.target }, 92));
  const p = document.createElement('p'); p.textContent = 'level would start here';
  const s = document.createElement('p'); s.className = 'small';
  s.textContent = 'mockup: the real level opens on this picture';
  const back = document.createElement('button'); back.className = 'backbtn';
  back.textContent = 'Back';
  ph.append(p, s, back);
  const bg = document.getElementById('bg');
  if (bg) bg.style.transition = 'opacity 420ms ease';
  if (bg) bg.style.opacity = '0';
  document.body.append(ph);
  bar.style.visibility = 'hidden';
  await passage(root, ph, 1);
  root.style.visibility = 'hidden';
  back.onclick = async () => {
    root.style.visibility = '';
    if (bg) bg.style.opacity = '';
    root.getAnimations().forEach((a) => a.cancel());
    screenIsLevel = false; invalidate();
    await passage(ph, root, -1);
    ph.remove(); bar.style.visibility = '';
  };
  window.map.inLevel = node.key;
  return ph;
}

// ---- pan / scroll ----------------------------------------------------
// pan(host, { axis: 'x'|'y'|'xy', bounds: () => [minX,maxX,minY,maxY] })
// returns { x, y, to(x, y, ms), moving() }; content offset = -x, -y.
// Drags over the threshold set kit.dragged so the tap does not enter.
function pan(host, { axis = 'y', bounds }) {
  const p = { x: 0, y: 0, vx: 0, vy: 0, anim: null };
  let down = null, lastDrag = -1e9;
  const clamp = () => {
    const [x0, x1, y0, y1] = bounds();
    p.x = Math.max(x0, Math.min(x1, p.x));
    p.y = Math.max(y0, Math.min(y1, p.y));
  };
  host.style.touchAction = 'none';
  host.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, px: p.x, py: p.y, t: e.timeStamp,
      moved: false, hx: [[e.timeStamp, e.clientX, e.clientY]] };
    p.anim = null; p.vx = p.vy = 0;
  });
  addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - down.x, dy = e.clientY - down.y;
    if (!down.moved && Math.hypot(dx, dy) > 8) {
      down.moved = true;
    }
    if (!down.moved) return;
    if (axis !== 'y') p.x = down.px - dx;
    if (axis !== 'x') p.y = down.py - dy;
    clamp(); down.hx.push([e.timeStamp, e.clientX, e.clientY]);
    if (down.hx.length > 6) down.hx.shift();
    lastDrag = performance.now(); invalidate();
  });
  const up = () => {
    if (!down) return;
    if (down.moved) {
      const h = down.hx, a = h[0], b = h[h.length - 1], dt = b[0] - a[0];
      if (dt > 0 && dt < 160) {
        p.vx = axis === 'y' ? 0 : -(b[1] - a[1]) / dt;
        p.vy = axis === 'x' ? 0 : -(b[2] - a[2]) / dt;
      }
      lastDrag = performance.now();
    }
    down = null; invalidate();
  };
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  host.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (axis === 'x') p.x += e.deltaY + e.deltaX;
    else { p.y += e.deltaY; if (axis === 'xy') p.x += e.deltaX; }
    p.anim = null; clamp(); invalidate();
  }, { passive: false });
  p.to = (x, y, ms = 0) => {
    if (!ms) { p.x = x; p.y = y; clamp(); p.anim = null; invalidate(); return; }
    p.anim = { x0: p.x, y0: p.y, x, y, t0: performance.now(), ms };
    invalidate();
  };
  p.step = (dt) => {
    if (p.anim) {
      const u = Math.min(1, (performance.now() - p.anim.t0) / p.anim.ms);
      const e = u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;
      p.x = p.anim.x0 + (p.anim.x - p.anim.x0) * e;
      p.y = p.anim.y0 + (p.anim.y - p.anim.y0) * e;
      clamp(); if (u >= 1) p.anim = null;
    } else if (!down && (Math.abs(p.vx) + Math.abs(p.vy) > .01)) {
      p.x += p.vx * dt; p.y += p.vy * dt;
      const k = Math.exp(-dt / 320); p.vx *= k; p.vy *= k;
      const ox = p.x, oy = p.y; clamp();
      if (ox !== p.x) p.vx = 0; if (oy !== p.y) p.vy = 0;
    }
  };
  p.moving = () => !!p.anim || !!down
    || Math.abs(p.vx) + Math.abs(p.vy) > .01;
  dragged = () => performance.now() - lastDrag < 120;
  return p;
}

// Dotted path of small neon balls along a polyline; u (0..1) draws only
// the first share of its length (reveals). Returns the end point drawn.
function dots(g, pts, { gap = 14, cell = 7, rgb = [.6, .9, 1], a = .7,
  u = 1, colorAt = null } = {}) {
  const seg = [];
  let L = 0;
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(l); L += l;
  }
  const end = L * u;
  let s = gap / 2, i = 0, acc = 0, last = pts[0];
  while (s <= end && i < seg.length) {
    while (i < seg.length && acc + seg[i] < s) { acc += seg[i]; i++; }
    if (i >= seg.length) break;
    const f = (s - acc) / seg[i];
    const x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f;
    const y = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f;
    const fade = Math.min(1, (end - s) / (gap * 2) + .35);
    ball(g, x, y, cell, colorAt ? colorAt(s / L) : rgb, a * fade);
    last = [x, y]; s += gap;
  }
  return last;
}
// Medal coin (normal compositing) centred at x, y.
function drawMedal(g, tier, x, y, size, a = 1) {
  const img = medals[tier];
  if (!img || !img.complete || !img.naturalWidth || a <= 0) return;
  const op = g.globalCompositeOperation;
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = a;
  g.drawImage(img, x - size / 2, y - size / 2, size, size);
  g.globalAlpha = 1; g.globalCompositeOperation = op;
}
// Thumbnail (start or target picture) as a rounded square image.
function drawThumb(g, node, which, x, y, size, a = 1) {
  const px = Math.round(size / 4) * 4;
  const img = thumbImg(node, which, Math.max(28, Math.min(96, px)));
  if (!img.complete || !img.naturalWidth || a <= 0) return;
  const op = g.globalCompositeOperation;
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = a;
  g.save(); g.beginPath();
  if (g.roundRect) g.roundRect(x - size / 2, y - size / 2, size, size, size * .14);
  else g.rect(x - size / 2, y - size / 2, size, size);
  g.clip(); g.drawImage(img, x - size / 2, y - size / 2, size, size);
  g.restore(); g.globalAlpha = 1; g.globalCompositeOperation = op;
}
// Ring of n small balls (a dial); rot in radians, colours per index.
function ring(g, x, y, R, n, cell, rgbAt, a = 1, rot = 0) {
  for (let k = 0; k < n; k++) {
    const t = rot + k / n * Math.PI * 2;
    ball(g, x + R * Math.cos(t), y + R * Math.sin(t), cell, rgbAt(k), a);
  }
}
// Darkness beyond the frontier: a soft black blob over (x, y).
function fog(g, x, y, r, a = 1) {
  const op = g.globalCompositeOperation;
  g.globalCompositeOperation = 'source-over';
  const gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.globalCompositeOperation = op;
}
// Standard vault node: a dial of 12 neon balls in the level's own light
// colour. Cleared: medal coin inside. Current: the dial turns slowly and
// breathes, the target thumbnail sits inside. s = 0..1 reveal scale.
function vault(g, node, x, y, R, t, { s = 1, thumb = true, medal = true,
  a = 1 } = {}) {
  if (s <= 0) return;
  const col = node.palette.light, cell = R * .19 * s;
  const rr = R * s;
  fog(g, x, y, rr * 1.9, .85 * a * s);
  if (node.current) {
    const br = .78 + .22 * Math.sin(t / 900);
    ring(g, x, y, rr, 12, cell, () => col, a * br, t / 6000);
    if (thumb) drawThumb(g, node, 'target', x, y, rr * 1.05, a * s);
  } else {
    const sa = born.get('solve:' + node.key);
    const m = sa == null ? 1 : Math.max(0, Math.min(1, (now() - sa) / 700));
    ring(g, x, y, rr, 12, cell * .9, () => col, a * (.75 + .25 * (1 - m)),
      Math.PI / 12);
    if (medal && node.medal) {
      drawMedal(g, node.medal, x, y, rr * (1.25 + .25 * (1 - m)), a * s * m);
    }
  }
}
const ease = {
  out: (u) => 1 - (1 - u) ** 3,
  inOut: (u) => (u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2),
  seg: (u, a, b) => Math.max(0, Math.min(1, (u - a) / (b - a))),
};

// World scene: one canvas, one hotspot layer, optional pan.
//   kit.world({ axis: 'y'|'x'|'xy'|null, layout(w, h) -> { pos: Map key ->
//     {x, y, r}, size: [W, H], focus?: [x, y] }, draw(g, t, cam, L) })
// World coordinates; the camera is the world point at the screen's
// top-left. Initial camera centres the frontier (mean of current vaults)
// at 55 % height; an unlock glides the camera to the new vault first.
function world(kit, { axis = 'y', layout, draw, pad = [0, 0, 150, 120] }) {
  const host = document.createElement('div'); host.className = 'maphost';
  const layer = document.createElement('div'); layer.className = 'maplayer';
  host.append(layer); kit.root.prepend(host);
  const c = canvas(host);
  let L = null;
  // layout may return box: [x0, y0, x1, y1] (world extent, any sign);
  // default [0, 0, ...size]. Content smaller than the view is centred.
  const bounds = () => {
    const [x0, y0, x1, y1] = L ? (L.box || [0, 0, ...L.size]) : [0, 0, 0, 0];
    const [l, r, t, b] = pad;
    let ax = x0 - l, bx = x1 + r - c.w, ay = y0 - t, by = y1 + b - c.h;
    if (bx < ax) ax = bx = (x0 + x1) / 2 - c.w / 2;
    if (by < ay) ay = by = (y0 + y1) / 2 - c.h / 2 + (t - b) / 2 * -1;
    return [ax, bx, ay, by];
  };
  const cam = axis ? pan(host, { axis, bounds })
    : { x: 0, y: 0, step() {}, moving: () => false, to(x, y) {
      this.x = x; this.y = y; } };
  const frontier = (keys) => {
    const list = keys?.length ? keys.map((k) => L.pos.get(k)).filter(Boolean)
      : VIS.filter((n) => n.current).map((n) => L.pos.get(n.key));
    if (L.focus && !keys?.length) return L.focus;
    if (!list.length) return [0, 0];
    return [list.reduce((s, p) => s + p.x, 0) / list.length,
      list.reduce((s, p) => s + p.y, 0) / list.length];
  };
  const center = (pt, ms) => cam.to(pt[0] - c.w / 2, pt[1] - c.h * .55, ms);
  function relayout(ev) {
    c.fit(); L = layout(c.w, c.h);
    hotspots(layer, VIS.map((n) => ({ node: n, ...L.pos.get(n.key) }))
      .filter((h) => Number.isFinite(h.x)));
    if (!ev || ev.reason !== 'unlock') center(frontier(), 0);
    else if (ev.revealed.length) center(frontier(ev.revealed), 900);
  }
  kit.on(relayout);
  addEventListener('resize', () => relayout());
  relayout();
  let last = performance.now();
  loop((t) => {
    const n = performance.now(), dt = Math.min(50, n - last); last = n;
    cam.step(dt);
    layer.style.transform = `translate3d(${-cam.x}px,${-cam.y}px,0)`;
    c.begin(); const g = c.g;
    g.translate(-cam.x, -cam.y);
    draw(g, t, cam, L, c);
  }, () => cam.moving() || animated);
  let animated = true; // current dials breathe: keep drawing
  window.map.cam = cam;
  return { cam, c, layer, host, get L() { return L; },
    still(v) { animated = !v; }, relayout };
}

export async function mapKit({ title = 'Vaults', bg = 'dim' } = {}) {
  const st = document.createElement('style'); st.textContent = CSS;
  document.head.append(st);
  if (QS.get('tile')) document.body.classList.add('tile');
  if (bg !== 'off') {
    await import('./bg.js?v=maps3a');
    window.bg?.canvas.classList.add(bg);
  }
  root = document.createElement('main'); root.className = 'mapscreen';
  document.body.append(root);
  const bk = document.createElement('button'); bk.className = 'backbtn';
  bk.textContent = 'Back'; bk.dataset.mock = 'menu'; root.append(bk);
  if (title) {
    const h = document.createElement('h2'); h.className = 'maptitle';
    h.textContent = title; root.append(h);
  }
  bar = document.createElement('nav'); bar.className = 'demo';
  bar.setAttribute('aria-label', 'demo progress');
  const lab = document.createElement('span'); lab.className = 'lab';
  lab.textContent = 'progress:'; bar.append(lab);
  for (const [p, t] of PRESET_LABEL) {
    const b = document.createElement('button'); b.dataset.p = p;
    b.textContent = t; b.onclick = () => setPreset(p); bar.append(b);
  }
  const un = document.createElement('button'); un.className = 'un';
  un.textContent = 'unlock next'; un.onclick = () => unlockNext();
  bar.append(un); document.body.append(bar); syncBar();
  await document.fonts.load('20px "Tilt Neon"').catch(() => {});
  const kit = {
    root, REVEAL_MS, visible: () => VIS, on: (fn) => listeners.push(fn),
    reveal, revealing, hotspots, enter, canvas, sprite, ball, hue,
    medal: (t) => medals[t], thumb: thumbImg, loop, invalidate, now,
    solvedAt: (key) => born.get('solve:' + key) ?? null,
    set dragged(fn) { dragged = fn; }, get dragged() { return dragged; },
    set onTap(fn) { tapHook = fn; },
    inLevel: () => screenIsLevel,
    awake: (fn) => { awakeFn = fn; },
    pan, dots, drawMedal, drawThumb, ring, fog, ease, vault,
    world: (o) => world(kit, o),
    // reveal phases: p = path drawing 0..1, s = vault growing 0..1
    rv: (key) => { const r = reveal(key);
      return { r, p: ease.inOut(ease.seg(r, 0, .55)),
        s: ease.out(ease.seg(r, .45, 1)) }; },
    current: () => VIS.filter((n) => n.current),
    parentOf: (n) => VIS.find((v) => v.key === n.parent) || null,
    // Unexplored void past the frontier: darkens the background beyond
    // coordinate `edge` along an axis. dir +1 = beyond means larger.
    voidBeyond: (g, axis, edge, dir, cam, c, soft = 240) => {
      const op = g.globalCompositeOperation;
      g.globalCompositeOperation = 'source-over';
      const v = axis === 'y';
      const a0 = edge, a1 = edge + dir * soft;
      const gr = v ? g.createLinearGradient(0, a0, 0, a1)
        : g.createLinearGradient(a0, 0, a1, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.96)');
      g.fillStyle = gr;
      const far = 1e5 * dir;
      if (v) g.fillRect(cam.x - 10, Math.min(a0, a0 + far), c.w + 20, 1e5);
      else g.fillRect(Math.min(a0, a0 + far), cam.y - 10, 1e5, c.h + 20);
      g.fillStyle = 'rgba(0,0,0,.96)';
      if (v) g.fillRect(cam.x - 10, dir > 0 ? a1 : a1 - 1e5, c.w + 20, 1e5);
      else g.fillRect(dir > 0 ? a1 : a1 - 1e5, cam.y - 10, 1e5, c.h + 20);
      g.globalCompositeOperation = op;
    },
    // Void outside radius r around (cx, cy): the dark beyond the frontier.
    voidRadial: (g, cx, cy, r, cam, c, soft = 220) => {
      const op = g.globalCompositeOperation;
      g.globalCompositeOperation = 'source-over';
      const gr = g.createRadialGradient(cx, cy, r, cx, cy, r + soft);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.96)');
      g.fillStyle = gr; g.fillRect(cam.x - 10, cam.y - 10, c.w + 20, c.h + 20);
      g.globalCompositeOperation = op;
    },
    // stable pseudo-random 0..1 per string (layout jitter)
    rand: (s) => (hash(s) % 100003) / 100003,
  };
  window.map = {
    kit, unlockNext, preset: setPreset,
    freeze: (ms) => {
      if (ms == null) { frozen = null; invalidate(); return; }
      const t = Math.max(0, ...[...born.values()]);
      frozen = t + ms; invalidate();
    },
    audit: () => ({
      visible: VIS.length,
      hotspots: document.querySelectorAll('[data-vault]').length,
      text: document.body.innerText,
    }),
  };
  setTimeout(() => emit('load'), 0);
  return kit;
}
