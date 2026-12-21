// Lift-look gallery: a fork of design/neon-game/lift.js (neon22) whose
// behaviour is unchanged (shaft + car on the LEFT as scroll bar, one
// vault per open level, shop stop above G, ride -> doors -> level) and
// whose LOOK comes from a look object (lib/look00.js = the current game
// look, verbatim). A version passes a look built from the defaults:
//
//   buildLift(section, o, look)
//   look = { geom, pair, css, under, backdrop, room, ground, shop, shaft,
//            car, hud, frontier, chrome, idleFps }
//
// Every draw hook receives K (see makeK below): the 2D context, the
// current state (pos, phase, doorU, anim, now, cam), the geometry and
// helpers (tube, neonText, dot, rr, circle, cache, glow, pair ...).
// window.lift exposes the same test hooks as the game.
import { paletteFor } from './palette.js';
import { disc } from './visuals.js';
import { hum, chime, hiss } from './liftsound.js';
import { env } from './env.js';

export const SHOP_FLOOR = '$';
const LO = -1;                      // the shop stop, above the lobby
export const PINK = [1, .3, .85], CYAN = [.35, .9, 1], AMBER = [1, .72, .25];
const REVEAL_MS = 1600;
export const css = (rgb, a = 1) => `rgba(${rgb.map((v) =>
  Math.round(255 * Math.min(1, Math.max(0, v)))).join()},${a})`;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoother = (u) => u * u * u * (u * (u * 6 - 15) + 10);
export const easeOut = (u) => 1 - (1 - u) ** 3;
export const floorName = (k) => (k < 0 ? SHOP_FLOOR : k === 0 ? 'G'
  : 'B' + k);
export const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

export function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, Math.max(0, Math.min(r, w / 2,
    h / 2)));
  else g.rect(x, y, w, h);
}
// polyline cut to share u of its length
export function partial(pts, u) {
  if (u >= 1) return pts;
  let L = 0; const seg = [];
  for (let i = 1; i < pts.length; i++) {
    const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    seg.push(l); L += l;
  }
  let left = L * Math.max(0, u); const out = [pts[0]];
  for (let i = 0; i < seg.length; i++) {
    if (left >= seg[i]) { out.push(pts[i + 1]); left -= seg[i]; continue; }
    const f = seg[i] ? left / seg[i] : 0;
    out.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f,
      pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]);
    break;
  }
  return out;
}
// soft neon tube: faint halo, bright core, white heart ('lighter').
// opt: { halo (5), mid (2.4), heart (.45), core (.9) } multipliers
export function tube(g, pts, rgb, a = 1, u = 1, wd = 2, opt = {}) {
  const p = partial(pts, u);
  if (p.length < 2 || a <= 0) return;
  const { halo = 5, mid = 2.4, heart = .45, core = .9, ha = .10, ma = .22 }
    = opt;
  g.save(); g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  const path = () => { g.beginPath(); g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); };
  if (halo) { path(); g.strokeStyle = css(rgb, ha * a);
    g.lineWidth = wd * halo; g.stroke(); }
  if (mid) { path(); g.strokeStyle = css(rgb, ma * a);
    g.lineWidth = wd * mid; g.stroke(); }
  path(); g.strokeStyle = css(rgb, core * a); g.lineWidth = wd; g.stroke();
  if (heart) { path(); g.strokeStyle = `rgba(255,255,255,${heart * a})`;
    g.lineWidth = wd * .35; g.stroke(); }
  g.restore();
}
// rounded-rect outline as a point list (for tube), corner radius r,
// optional doorway gap on the left side centred at my
export function roundPts(x0, y0, x1, y1, r, gap = 0, seg = 6) {
  r = Math.min(r, (x1 - x0) / 2, (y1 - y0) / 2);
  const arc = (cx, cy, a0) => Array.from({ length: seg + 1 }, (_, i) => {
    const a = a0 + i / seg * Math.PI / 2;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  });
  const my = (y0 + y1) / 2, pts = [];
  if (gap) pts.push([x0, my - gap / 2]);
  pts.push(...arc(x0 + r, y0 + r, Math.PI), ...arc(x1 - r, y0 + r, -Math.PI / 2),
    ...arc(x1 - r, y1 - r, 0), ...arc(x0 + r, y1 - r, Math.PI / 2));
  if (gap) pts.push([x0, my + gap / 2]); else pts.push(pts[0]);
  return pts;
}
export function neonText(g, s, x, y, size, rgb, a = 1, align = 'center',
  opt = {}) {
  if (a <= 0) return;
  const { spread = 1.5, halo = .18, heart = .35, core = .95 } = opt;
  g.save(); g.globalCompositeOperation = 'lighter';
  g.font = `${size}px 'Tilt Neon', sans-serif`; g.textAlign = align;
  g.textBaseline = 'middle';
  if (halo) {
    g.fillStyle = css(rgb, halo * a);
    for (const [dx, dy] of [[-spread, 0], [spread, 0], [0, -spread],
      [0, spread]]) g.fillText(s, x + dx, y + dy);
  }
  g.fillStyle = css(rgb, core * a); g.fillText(s, x, y);
  if (heart) { g.fillStyle = `rgba(255,255,255,${heart * a})`;
    g.fillText(s, x, y); }
  g.restore();
}
// plain soft text (no additive glow): for quiet secondary labels
export function softText(g, s, x, y, size, rgb, a = 1, align = 'center') {
  if (a <= 0) return;
  g.save(); g.font = `${size}px 'Tilt Neon', sans-serif`;
  g.textAlign = align; g.textBaseline = 'middle';
  g.fillStyle = css(rgb, a); g.fillText(s, x, y); g.restore();
}
export const circle = (x, y, R, n = 32) => Array.from({ length: n + 1 },
  (_, i) => [x + R * Math.cos(i / n * 2 * Math.PI),
    y + R * Math.sin(i / n * 2 * Math.PI)]);
// small neon disc (same recipe as the balls), any colour
const dotPals = new Map();
export function dot(g, x, y, cell, a = 1, rgb = CYAN) {
  const key = rgb.join();
  if (!dotPals.has(key)) dotPals.set(key, { key: 'ld' + key, light: rgb,
    dark: rgb });
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
  g.drawImage(disc(true, dotPals.get(key)), x - 1.45 * cell, y - 1.45 * cell,
    2.9 * cell, 2.9 * cell);
  g.restore();
}
// offscreen cache: paint(g, w, h) once per key at 2x; returns {cv,w,h}
const caches = new Map();
export function cache(key, w, h, paint) {
  if (caches.has(key)) return caches.get(key);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(w * 2); cv.height = Math.ceil(h * 2);
  const g = cv.getContext('2d'); g.scale(2, 2); paint(g, w, h);
  const o = { cv, w, h }; caches.set(key, o); return o;
}
// soft round glow sprite (radial gradient), rgb, drawn 'lighter'
export function glow(g, x, y, R, rgb, a = 1, sx = 1, sy = 1) {
  const s = cache('glow' + rgb.join(), 128, 128, (c) => {
    const gr = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, css(rgb, 1)); gr.addColorStop(.35, css(rgb, .38));
    gr.addColorStop(.7, css(rgb, .08)); gr.addColorStop(1, css(rgb, 0));
    c.fillStyle = gr; c.fillRect(0, 0, 128, 128);
  });
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
  g.drawImage(s.cv, x - R * sx, y - R * sy, 2 * R * sx, 2 * R * sy);
  g.restore();
}

// ---- start -> target pairs (2x, cached per look) ----------------------
// pair style: { key, radius (share of px), bg, frame (alpha of the 1 px
// rim, 0 = none), gap, aw (arrow length), arrow(g, a, b, y, px), well }
export const PAIR0 = { key: 'p0', radius: .12, bg: '#000', frame: .10,
  gap: 8, aw: 24, cellDiv: 7.5,
  arrow(g, a, b, y) {
    g.strokeStyle = 'rgba(200,248,255,.92)'; g.lineWidth = 3.2;
    g.lineCap = g.lineJoin = 'round'; g.beginPath();
    const hd = 7;
    g.moveTo(a, y); g.lineTo(b, y);
    g.moveTo(b - hd, y - hd); g.lineTo(b, y); g.lineTo(b - hd, y + hd);
    g.stroke();
  } };
function tile(g, pts, x, y, px, pal, P) {
  g.save();
  if (P.tileBg) P.tileBg(g, x, y, px, pal);
  else { g.fillStyle = P.bg; rr(g, x, y, px, px, px * P.radius); g.fill(); }
  rr(g, x, y, px, px, px * P.radius); g.clip();
  g.globalCompositeOperation = 'lighter';
  const cell = px / P.cellDiv, off = (px - 6 * cell) / 2;
  const set = new Set(pts.map(([r, c]) => (r + 3) * 7 + c + 3));
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    g.drawImage(disc(set.has(r * 7 + c), pal), x + off + c * cell - 1.45 * cell,
      y + off + r * cell - 1.45 * cell, 2.9 * cell, 2.9 * cell);
  }
  g.restore();
  if (P.frame) {
    g.save(); g.strokeStyle = typeof P.frame === 'string' ? P.frame
      : `rgba(255,255,255,${P.frame})`;
    g.lineWidth = P.frameW || 1;
    const i = (P.frameW || 1) / 2;
    rr(g, x + i, y + i, px - 2 * i, px - 2 * i, px * P.radius); g.stroke();
    g.restore();
  }
  P.tileOver?.(g, x, y, px, pal);
}
const pairs = new Map();
export function pairImage(level, px, P = PAIR0) {
  const key = P.key + '|' + level.id + '|' + px;
  if (pairs.has(key)) return pairs.get(key);
  const pad = P.pad || 0;
  const len = 2 * P.gap + P.aw, W = 2 * px + len + 2 * pad, H = px + 2 * pad;
  const pal = paletteFor(level.id);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W * 2); cv.height = Math.ceil(H * 2);
  const g = cv.getContext('2d'); g.scale(2, 2);
  P.under?.(g, W, H, pal);
  tile(g, level.start, pad, pad, px, pal, P);
  tile(g, level.target, pad + px + len, pad, px, pal, P);
  g.save();
  P.arrow(g, pad + px + P.gap + 1, pad + px + P.gap + P.aw - 1, pad + px / 2,
    px, pal);
  g.restore();
  const o = { cv, w: W, h: H, pad };
  pairs.set(key, o); return o;
}

const coins = {};
for (const t of ['bronze', 'silver', 'gold', 'diamond']) {
  const im = new Image(); im.src = `lib/medals/coin-${t}.webp`; coins[t] = im;
}
export const coin = (t) => { const im = coins[t];
  return im?.complete && im.naturalWidth ? im : null; };

// park: key of the floor the car waits at (last played), or null
export function buildLift(section, o, L) {
  const { levels, list } = o;
  const GM = { FH: 150, SW: 52, SX: 8, gapL: 12, inset: 14, padR: 12,
    reward: 64, topMax: 176, botPad: 200, ...(L.geom || {}) };
  const { FH, SW, SX } = GM;
  const P = L.pair || PAIR0;
  const keyOf = (lv) => `${list}:${o.index(lv)}`;
  const V = levels.map((lv) => ({ lv, key: keyOf(lv), solved: o.solved(lv),
    best: o.best(lv), medal: o.medal(lv), pal: paletteFor(lv.id) }));
  const M = V.length;
  const F0 = o.ground ? 0 : 1, TOP = M - 1 + F0;
  const fl = (i) => i + F0, vAt = (k) => V[k - F0];
  const cur = V.findIndex((n) => !n.solved);   // 'you are here' vault
  if (cur >= 0) V[cur].current = true;

  const SEEN = env.seenKey;
  let seen = null;
  try { seen = new Set(JSON.parse(localStorage.getItem(SEEN)) || []); }
  catch (_) { seen = null; }
  if (!seen || !localStorage.getItem(SEEN)) seen = null;
  const fresh = !seen;
  if (!seen) seen = new Set(V.map((n) => n.key));
  const saveSeen = () => { try {
    localStorage.setItem(SEEN, JSON.stringify([...seen]));
  } catch (_) { /* */ } };
  if (fresh) saveSeen();
  const born = new Map();      // key -> reveal start time (ms)

  const host = document.createElement('div'); host.className = 'lifthost';
  const under = document.createElement('div'); under.className = 'liftunder';
  const cv = document.createElement('canvas'); cv.className = 'liftcanvas';
  cv.setAttribute('aria-hidden', 'true');
  const layer = document.createElement('div'); layer.className = 'liftlayer';
  host.append(under, cv, layer);
  section.append(host);
  const g = cv.getContext('2d');
  let w = 0, h = 0, dpr = 1, cw = 0, ox = 0;   // content column width / x
  function fit() {
    const r = host.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
    cw = Math.min(w, 560); ox = Math.round((w - cw) / 2);
    for (const el of [layer, under]) {
      el.style.left = ox + 'px'; el.style.width = cw + 'px';
    }
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    layoutButtons(); dirty = true;
  }

  const top = () => Math.min(GM.topMax, h * .2), bot = () => h - GM.botPad;
  const step = () => Math.min(FH, (bot() - top()) / Math.max(TOP - LO, 1));
  const carScreen = (p) => top() + (p - LO) * step();
  const yOf = (k) => k * FH;
  const camY = (p) => yOf(p) - carScreen(p);
  const sx0 = SX, sx1 = SX + SW;
  const roomRect = (k) => { const y = yOf(k);
    return [sx1 + GM.gapL, y - FH / 2 + GM.inset, cw - GM.padR,
      y + FH / 2 - GM.inset]; };
  const front = () => yOf(TOP) + FH * .55;
  const pairPx = () => {
    const avail = (cw - GM.padR) - (sx1 + GM.gapL) - 16 - GM.reward;
    const len = 2 * P.gap + P.aw;
    return Math.max(44, Math.min(GM.pairMax || 76,
      Math.floor((avail - len - 8 - 2 * (P.pad || 0)) / 2)));
  };

  // ---- tap targets: one button per open vault, nothing else ----------
  const buttons = V.map((n, i) => {
    const b = document.createElement('button');
    b.className = 'item vault'; b.dataset.key = n.key; b.dataset.vault = n.key;
    b.setAttribute('aria-label', `${floorName(fl(i))}: ${n.lv.name}`);
    b.addEventListener('click', (e) => {
      if (dragged()) { e.preventDefault(); return; }
      goTo(fl(i), b);
    });
    layer.append(b); return b;
  });
  const shopBtn = document.createElement('button');
  shopBtn.className = 'item shopdoor'; shopBtn.dataset.shop = '1';
  shopBtn.setAttribute('aria-label', env.shopName);
  shopBtn.addEventListener('click', (e) => {
    if (dragged()) { e.preventDefault(); return; }
    goTo(LO, shopBtn);
  });
  layer.append(shopBtn);
  const unders = [];
  function layoutButtons() {
    const place = (b, k) => { const [x0, y0, x1, y1] = roomRect(k);
      Object.assign(b.style, { left: x0 + 'px', top: y0 + 'px',
        width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' }); };
    place(shopBtn, LO);
    buttons.forEach((b, i) => place(b, fl(i)));
    if (L.under) {
      if (!unders.length) {
        for (let k = LO; k <= TOP; k++) {
          const d = document.createElement('div'); d.className = 'uroom';
          d.dataset.k = k; under.append(d); unders.push(d);
        }
      }
      unders.forEach((d) => place(d, +d.dataset.k));
    }
  }

  // ---- state ----------------------------------------------------------
  const pi = o.park ? V.findIndex((n) => n.key === o.park) : -1;
  const parkK = o.park === 'shop' ? LO : pi >= 0 ? fl(pi) : null;
  let pos = parkK !== null ? parkK : (cur >= 0 ? fl(cur) : TOP);
  let phase = 'idle', anim = null, doorU = 0, doorT0 = 0, dirty = true;
  let lastDrag = -1e9;
  if (parkK !== null) {                 // back from that level: doors close
    phase = 'close'; doorU = 1; doorT0 = performance.now() + 380;
  }
  const dragged = () => performance.now() - lastDrag < 180;

  function ride(k, then) {
    k = clamp(k, LO, TOP);
    const d = Math.abs(k - pos);
    const ms = d < .02 ? 0 : Math.min(2600, 650 + 480 * Math.sqrt(d));
    if (ms) hum(ms);
    phase = 'ride';
    anim = { from: pos, to: k, t0: performance.now(), ms, then, chime: d > .3 };
  }
  function snap() {
    const k = clamp(Math.round(pos), LO, TOP);
    phase = 'snap';
    anim = { from: pos, to: k, t0: performance.now(),
      ms: 260 + 200 * Math.abs(k - pos), then: null, chime: false };
  }
  function goTo(k, origin) {
    if (phase === 'ride' || phase === 'open' || !section.isConnected
      || window.nav?.state().busy) return;
    const n = k === LO ? { key: 'shop' } : vAt(k); if (!n) return;
    ride(k, () => {
      phase = 'open'; doorT0 = performance.now(); hiss();
      setTimeout(() => {
        if (!section.isConnected) return;
        if (k === LO) window.nav.go('shop', '', origin);
        else window.nav.go('level', n.key, origin);
      }, 560);
    });
  }
  function tick(now) {
    if (anim) {
      const u = anim.ms ? clamp((now - anim.t0) / anim.ms, 0, 1) : 1;
      pos = anim.from + (anim.to - anim.from) * smoother(u);
      if (u >= 1) {
        const a = anim; anim = null; pos = a.to; phase = 'idle';
        if (a.chime) chime(a.to < a.from);
        a.then?.();
      }
    }
    if (phase === 'open') doorU = clamp((now - doorT0) / 520, 0, 1);
    else if (phase === 'close') {
      doorU = 1 - clamp((now - doorT0) / 420, 0, 1);
      if (doorU <= 0) phase = 'idle';
    }
  }

  // ---- input: drag rides the car; on the shaft the car follows the finger
  let down = null;
  host.addEventListener('pointerdown', (e) => {
    if (phase === 'ride' || phase === 'open' || e.button > 0) return;
    down = { y: e.clientY, x: e.clientX, p: pos, moved: false, id: e.pointerId,
      onShaft: e.clientX - host.getBoundingClientRect().left - ox < sx1 + 14 };
    if (phase === 'snap') { anim = null; phase = 'idle'; }
  });
  const move = (e) => {
    if (!down || e.pointerId !== down.id) return;
    const dy = e.clientY - down.y;
    if (!down.moved && Math.hypot(dy, e.clientX - down.x) > 8) {
      if (Math.abs(e.clientX - down.x) > Math.abs(dy) * 1.5 && !down.onShaft) {
        down = null; return;
      }
      down.moved = true; down.y = e.clientY; down.p = pos;
    }
    if (!down.moved) return;
    phase = 'drag';
    const d = e.clientY - down.y;
    if (down.onShaft) pos = clamp(down.p + d / step(), LO, TOP);
    else { const k = FH - step(); if (k > 1) pos = clamp(down.p - d / k, LO, TOP); }
    lastDrag = performance.now(); dirty = true;
  };
  const up = (e) => {
    if (!down || (e && e.pointerId !== down.id)) return;
    const d = down; down = null;
    if (d.moved) { lastDrag = performance.now(); snap(); }
    else if (d.onShaft) {
      const y = d.y - host.getBoundingClientRect().top;
      ride(Math.round(clamp((y - top()) / step() + LO, LO, TOP)), null);
    }
    dirty = true;
  };
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerup', up); addEventListener('pointercancel', up);
  const onResize = () => fit();
  addEventListener('resize', onResize);
  const cleanup = () => {
    removeEventListener('pointermove', move);
    removeEventListener('pointerup', up);
    removeEventListener('pointercancel', up);
    removeEventListener('resize', onResize);
  };
  host.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (phase === 'ride' || phase === 'open') return;
    pos = clamp(pos + e.deltaY / FH, LO, TOP); phase = 'drag';
    lastDrag = performance.now();
    clearTimeout(host._w); host._w = setTimeout(snap, 140); dirty = true;
  }, { passive: false });

  // ---- reveal: starts the first time a new room is on screen ----------
  function rv(n, y, cam, now) {
    if (seen.has(n.key) && !born.has(n.key)) return { p: 1, s: 1 };
    if (!born.has(n.key)) {
      if (y < cam - FH * .3 || y > cam + h - 60 || phase === 'drag') {
        return { p: 0, s: 0 };
      }
      born.set(n.key, now); seen.add(n.key); saveSeen();
    }
    const t = (now - born.get(n.key)) / REVEAL_MS;
    if (env.reduced()) return { p: 1, s: 1 };
    return { p: easeOut(clamp(t / .6, 0, 1)),
      s: easeOut(clamp((t - .35) / .65, 0, 1)) };
  }
  const revealing = (now) => [...born.values()]
    .some((t0) => now - t0 < REVEAL_MS + 50);

  // ---- the K context handed to look hooks -----------------------------
  const K = { g, LO, PINK, CYAN, AMBER, GM, FH, SW, SX, sx0, sx1,
    yOf, roomRect, top, carScreen, floorName, tube, neonText, softText,
    dot, rr, circle, partial, roundPts, css, mix, cache, glow, clamp,
    easeOut, coin, env,
    pair: (n) => pairImage(n.lv, pairPx(), P), pairPx,
    wallet: () => env.wallet(), shopName: env.shopName,
    hereOf: (k) => Math.abs(K.pos - k) < .5,
    // room box + the two content anchors: pair centre px, reward column rx
    box: (k) => { const [x0, y0, x1, y1] = roomRect(k);
      return { x0, y0, x1, y1, my: (y0 + y1) / 2, wd: x1 - x0, ht: y1 - y0,
        px: (x0 + 8 + x1 - GM.reward) / 2, rx: x1 - GM.reward / 2 - 2 }; },
    // nearness of the car to floor k: 1 at the floor, 0 a floor away
    near: (k) => clamp(1 - Math.abs(K.pos - k), 0, 1),
    pulse: (period = 700, amp = .12) => (env.reduced() ? 0
      : amp * Math.sin(K.now / period)),
    get cw() { return cw; }, get w() { return w; }, get h() { return h; },
    get ox() { return ox; }, get dpr() { return dpr; },
  };
  const S = () => { K.pos = pos; K.phase = phase; K.doorU = doorU;
    K.anim = anim; K.M = M; K.TOP = TOP; K.F0 = F0; };

  function draw(now) {
    tick(now);
    const cam = camY(pos);
    S(); K.now = now; K.cam = cam;
    layer.style.transform = `translate3d(0,${-cam}px,0)`;
    if (L.under) under.style.transform = `translate3d(0,${-cam}px,0)`;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    L.backdrop(K);
    g.translate(ox, -cam);
    L.shop(K); if (F0) L.ground(K);
    for (let k = F0; k <= TOP; k++) {
      const y = yOf(k);
      if (y < cam - FH || y > cam + h + FH) continue;
      const n = vAt(k), r = rv(n, y, cam, now);
      if (L.under) unders[k - LO].style.opacity = r.p;
      if (r.p <= 0) continue;
      L.room(K, n, k, r);
    }
    let fr = front();
    const last = V[M - 1];
    if (last && born.has(last.key)) {
      const p = rv(last, yOf(TOP), cam, now).p;
      fr = yOf(TOP - 1) + FH * .55 + (fr - yOf(TOP - 1) - FH * .55) * p;
    }
    K.fr = fr;
    L.shaft(K, fr); L.car(K);
    L.frontier(K, fr);
    if (L.under) {      // glass panes past the frontier stay hidden
      unders.forEach((d) => { const k = +d.dataset.k;
        if (yOf(k) - FH / 2 > fr) d.style.opacity = 0; });
    }
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    L.chrome(K);
    g.translate(ox, 0); L.hud(K);
    dirty = false;
  }
  let lastDraw = 0;
  const busyNow = (now) => !!anim || phase !== 'idle' || !!down
    || revealing(now);
  const idleMs = 1000 / (L.idleFps ?? 15);
  const pulseDue = (now) => (cur >= 0 || L.alwaysAnimate) && !env.reduced()
    && L.idleFps !== 0 && now - lastDraw > idleMs;
  let started = false, stopped = false;
  function frame(now) {
    if (stopped) return;
    if (!section.isConnected) {
      if (started) { stopped = true; cleanup(); return; }
      requestAnimationFrame(frame); return;
    }
    started = true; requestAnimationFrame(frame);
    if (!w) fit();
    if (env.frozen) now = env.frozen;
    if (dirty || busyNow(now) || (pulseDue(now) && !env.frozen)) {
      lastDraw = now; draw(now);
    }
  }
  requestAnimationFrame(frame);
  document.fonts?.ready?.then(() => { dirty = true; });
  Object.values(coins).forEach((im) => im.decode?.().then(() => { dirty = true; },
    () => {}));

  window.lift = {
    state: () => ({ phase, pos, M, doors: doorU, cam: camY(pos),
      current: cur >= 0 ? fl(cur) : -1, F0, TOP, revealing: [...born.keys()] }),
    pos: () => pos, floorY: yOf, keys: () => V.map((n) => n.key),
    carAt: () => { const r = host.getBoundingClientRect();
      return { x: r.left + ox + (sx0 + sx1) / 2, y: r.top + carScreen(pos) }; },
    goTo: (k) => goTo(k, k === LO ? shopBtn : buttons[k - F0]),
    ride: (k) => ride(k, null), shop: () => goTo(LO, shopBtn), LO,
    redraw: () => { dirty = true; },
  };
  return host;
}
