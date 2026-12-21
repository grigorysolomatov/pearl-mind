// Play level select: the service lift (design/maps3/01 'Service lift'),
// flipped. The shaft runs down the LEFT edge and is the scroll bar: drag
// the car (or the map) and the view follows. Each open Play level is one
// basement vault room B1, B2 ... to the right of the shaft, showing
// start -> arrow -> target; the floor number, medal and best move count
// sit at the room's right edge, opposite the lift. Tap a room: the car
// rides there (eased, servo hum, chime), the doors open, then the level
// opens with the usual Vertical passage.
//
// Only open levels are ever drawn or put in the DOM: no locked rooms, no
// totals. The shaft fades into darkness below the last open floor. A
// newly opened room plays a reveal the first time it is on screen
// (keys seen so far: localStorage 'bt-neon.liftseen').
//
//   buildLift(section, { levels, list, solved, best, medal, park })
//   window.lift = { state(), pos(), carAt(), floorY(k), keys(), goTo(k) }
import { paletteFor } from './palette.js?v=neon22';
import { disc } from './visuals.js?v=neon22';
import { hum, chime, hiss } from './liftsound.js?v=neon22';
import { reducedMotion } from './router.js?v=neon22';
import { SHOP_NAME, coins as walletCoins } from './economy.js?v=neon22';

export const SHOP_FLOOR = '$';
const LO = -1;                      // the shop stop, above the lobby

const PINK = [1, .3, .85], CYAN = [.35, .9, 1], AMBER = [1, .72, .25];
const FH = 150, SW = 52, SX = 8;          // floor pitch, shaft width / left
const REVEAL_MS = 1600, SEEN = 'bt-palettes.liftseen';
const css = (rgb, a = 1) => `rgba(${rgb.map((v) =>
  Math.round(255 * Math.min(1, v))).join()},${a})`;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smoother = (u) => u * u * u * (u * (u * 6 - 15) + 10);
const easeOut = (u) => 1 - (1 - u) ** 3;
// The shop is floor -1 (LO), one stop above the lobby and the surface.
export const floorName = (k) => (k < 0 ? SHOP_FLOOR : k === 0 ? 'G'
  : 'B' + k);

function rr(g, x, y, w, h, r) {
  g.beginPath();
  if (g.roundRect) g.roundRect(x, y, w, h, r); else g.rect(x, y, w, h);
}
// polyline cut to share u of its length
function partial(pts, u) {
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
// soft neon tube: faint halo, bright core, white heart ('lighter')
function tube(g, pts, rgb, a = 1, u = 1, wd = 2) {
  const p = partial(pts, u);
  if (p.length < 2 || a <= 0) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  g.lineCap = g.lineJoin = 'round';
  const path = () => { g.beginPath(); g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length; i++) g.lineTo(p[i][0], p[i][1]); };
  path(); g.strokeStyle = css(rgb, .10 * a); g.lineWidth = wd * 5; g.stroke();
  path(); g.strokeStyle = css(rgb, .22 * a); g.lineWidth = wd * 2.4; g.stroke();
  path(); g.strokeStyle = css(rgb, .9 * a); g.lineWidth = wd; g.stroke();
  path(); g.strokeStyle = `rgba(255,255,255,${.45 * a})`;
  g.lineWidth = wd * .35; g.stroke(); g.restore();
}
function neonText(g, s, x, y, size, rgb, a = 1, align = 'center') {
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
// small neon dot on the shaft rails (same disc recipe as the balls)
const dotPal = { key: 'liftdot', light: CYAN, dark: CYAN };
function dot(g, x, y, cell, a = 1) {
  g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a;
  g.drawImage(disc(true, dotPal), x - 1.45 * cell, y - 1.45 * cell,
    2.9 * cell, 2.9 * cell);
  g.restore();
}

// ---- pre-rendered start -> target pairs (2x, cached) -----------------
function tile(g, pts, x, y, px, pal) {
  g.save(); g.fillStyle = '#000'; rr(g, x, y, px, px, px * .12); g.fill();
  g.clip(); g.globalCompositeOperation = 'lighter';
  const cell = px / 7.5, off = (px - 6 * cell) / 2;
  const set = new Set(pts.map(([r, c]) => (r + 3) * 7 + c + 3));
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    g.drawImage(disc(set.has(r * 7 + c), pal), x + off + c * cell - 1.45 * cell,
      y + off + r * cell - 1.45 * cell, 2.9 * cell, 2.9 * cell);
  }
  g.restore();
  g.save(); g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 1;
  rr(g, x + .5, y + .5, px - 1, px - 1, px * .12); g.stroke(); g.restore();
}
const pairs = new Map();
export function pairImage(level, px) {
  const key = level.id + '|' + px;
  if (pairs.has(key)) return pairs.get(key);
  const gap = 8, aw = 24, len = 2 * gap + aw, W = 2 * px + len, H = px;
  const pal = paletteFor(level.id);
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W * 2); cv.height = Math.ceil(H * 2);
  const g = cv.getContext('2d'); g.scale(2, 2);
  tile(g, level.start, 0, 0, px, pal);
  tile(g, level.target, px + len, 0, px, pal);
  // arrow points RIGHT, the game's shape
  g.strokeStyle = 'rgba(200,248,255,.92)'; g.lineWidth = 3.2;
  g.lineCap = g.lineJoin = 'round'; g.beginPath();
  const y = px / 2, a = px + gap + 1, b = px + gap + aw - 1, hd = 7;
  g.moveTo(a, y); g.lineTo(b, y);
  g.moveTo(b - hd, y - hd); g.lineTo(b, y); g.lineTo(b - hd, y + hd);
  g.stroke();
  const o = { cv, w: W, h: H };
  pairs.set(key, o); return o;
}
export const pairPx = (w) => {
  const avail = (w - 12) - (SX + SW + 12) - 16 - 64;
  return Math.max(48, Math.min(76, Math.floor((avail - 40) / 2)));
};

const coins = {};
for (const t of ['bronze', 'silver', 'gold', 'diamond']) {
  const im = new Image(); im.src = `medals/coin-${t}.webp`; coins[t] = im;
}
function loadSeen() {
  try { return new Set(JSON.parse(localStorage.getItem(SEEN)) || []); }
  catch (_) { return null; }
}

// park: key of the floor the car waits at (last played), or null
export function buildLift(section, o) {
  const { levels, list } = o;
  const keyOf = (lv) => `${list}:${o.index(lv)}`;
  const V = levels.map((lv) => ({ lv, key: keyOf(lv), solved: o.solved(lv),
    best: o.best(lv), medal: o.medal(lv), pal: paletteFor(lv.id) }));
  const M = V.length;
  // LEVEL_ZERO (12-16): with o.ground the first vault (level zero) IS
  // floor G instead of an empty lobby; the rest go B1, B2 ... F0 is the
  // floor of vault 0, TOP the deepest floor.
  const F0 = o.ground ? 0 : 1, TOP = M - 1 + F0;
  const fl = (i) => i + F0, vAt = (k) => V[k - F0];
  const cur = V.findIndex((n) => !n.solved);   // 'you are here' vault
  if (cur >= 0) V[cur].current = true;

  // reveal bookkeeping: first map visit seeds 'seen' with what is open
  let seen = loadSeen();
  const fresh = !seen;
  if (!seen) seen = new Set(V.map((n) => n.key));
  const saveSeen = () => { try {
    localStorage.setItem(SEEN, JSON.stringify([...seen]));
  } catch (_) { /* */ } };
  if (fresh) saveSeen();
  const born = new Map();      // key -> reveal start time (ms)

  const host = document.createElement('div'); host.className = 'lifthost';
  const cv = document.createElement('canvas'); cv.className = 'liftcanvas';
  cv.setAttribute('aria-hidden', 'true');
  const layer = document.createElement('div'); layer.className = 'liftlayer';
  host.append(cv, layer);
  section.append(host);
  const g = cv.getContext('2d');
  let w = 0, h = 0, dpr = 1, cw = 0, ox = 0;   // content column width / x
  function fit() {
    const r = host.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
    cw = Math.min(w, 560); ox = Math.round((w - cw) / 2);
    layer.style.left = ox + 'px'; layer.style.width = cw + 'px';
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    layoutButtons(); dirty = true;
  }

  // ---- geometry: car screen y = how far down the known floors you are
  const top = () => Math.min(176, h * .2), bot = () => h - 200;
  const step = () => Math.min(FH, (bot() - top()) / Math.max(TOP - LO, 1));
  const carScreen = (p) => top() + (p - LO) * step();
  const yOf = (k) => k * FH;
  const camY = (p) => yOf(p) - carScreen(p);
  const sx0 = SX, sx1 = SX + SW;
  const roomRect = (k) => { const y = yOf(k);
    return [sx1 + 12, y - FH / 2 + 14, cw - 12, y + FH / 2 - 14]; };
  const front = () => yOf(TOP) + FH * .55;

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
  // the shop door: its own button, not a vault (vault audits skip it)
  const shopBtn = document.createElement('button');
  shopBtn.className = 'item shopdoor'; shopBtn.dataset.shop = '1';
  shopBtn.setAttribute('aria-label', SHOP_NAME);
  shopBtn.addEventListener('click', (e) => {
    if (dragged()) { e.preventDefault(); return; }
    goTo(LO, shopBtn);
  });
  layer.append(shopBtn);
  function layoutButtons() {
    { const [x0, y0, x1, y1] = roomRect(LO);
      Object.assign(shopBtn.style, { left: x0 + 'px', top: y0 + 'px',
        width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' }); }
    buttons.forEach((b, i) => {
      const [x0, y0, x1, y1] = roomRect(fl(i));
      Object.assign(b.style, { left: x0 + 'px', top: y0 + 'px',
        width: (x1 - x0) + 'px', height: (y1 - y0) + 'px' });
    });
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
    o.onride?.(n.key);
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
      // a mostly sideways gesture belongs to the router's swipe-back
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
  host.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      requestAnimationFrame(() => {   // router moved focus: follow it
        const a = document.activeElement;
        if (a === shopBtn) { ride(LO, null); return; }
        const i = buttons.indexOf(a?.closest?.('.vault'));
        if (i >= 0) ride(fl(i), null);
      });
    }
  });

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
    if (reducedMotion()) return { p: 1, s: 1 };
    return { p: easeOut(clamp(t / .6, 0, 1)),
      s: easeOut(clamp((t - .35) / .65, 0, 1)) };
  }
  const revealing = (now) => [...born.values()]
    .some((t0) => now - t0 < REVEAL_MS + 50);

  // ---- drawing --------------------------------------------------------
  function drawRoom(n, k, now, cam) {
    const [x0, y0, x1, y1] = roomRect(k), my = (y0 + y1) / 2;
    const r = rv(n, yOf(k), cam, now);
    if (r.p <= 0) return;
    const here = Math.abs(pos - k) < .5;
    g.save(); g.fillStyle = `rgba(0,0,0,${.84 * Math.max(r.s, r.p * .6)})`;
    rr(g, x0, y0, x1 - x0, y1 - y0, 14); g.fill(); g.restore();
    // frame opens toward the shaft (LEFT); drawn out of the doorway
    const gap = 34, pts = [[x0, my - gap / 2], [x0, y0 + 12], [x0 + 12, y0],
      [x1 - 12, y0], [x1, y0 + 12], [x1, y1 - 12], [x1 - 12, y1],
      [x0 + 12, y1], [x0, y1 - 12], [x0, my + gap / 2]];
    const pulse = reducedMotion() ? 0 : .12 * Math.sin(now / 700);
    const col = n.current ? PINK : n.pal.light;
    const a = n.current ? .85 + pulse : (here ? .7 : .5);
    tube(g, pts, col, a, r.p, n.current ? 2.4 : 2);
    // floor slab from the shaft under the room
    tube(g, [[sx0, y1 + 10], [x1 + 4, y1 + 10]], CYAN, .26 * r.p, 1, 1.5);
    // start -> target, centred in the room left of the reward column
    const px = pairPx(cw), P = pairImage(n.lv, px);
    const cx = (x0 + 8 + x1 - 64) / 2, s = .86 + .14 * r.s;
    g.save(); g.globalAlpha = r.s * (n.current || here ? 1 : .86);
    g.drawImage(P.cv, cx - P.w * s / 2, my - P.h * s / 2, P.w * s, P.h * s);
    g.restore();
    // reward column on the RIGHT: floor number, medal, best
    const rx = x1 - 34;
    const lab = n.current ? PINK : AMBER;
    if (n.solved) {
      neonText(g, floorName(k), rx, my - 34, 24, lab, r.s);
      const im = coins[n.medal];
      if (im?.complete && im.naturalWidth) {
        g.save(); g.globalAlpha = r.s;
        g.drawImage(im, rx - 17, my - 15, 34, 34); g.restore();
      }
      neonText(g, `best ${n.best}`, rx, my + 34, 14, [.86, .95, 1], .8 * r.s);
    } else {
      neonText(g, floorName(k), rx, my - 12, 26, lab, r.s);
      // open vault: an empty seal where the medal will go
      tube(g, circle(rx, my + 22, 11), n.current ? PINK : CYAN,
        (n.current ? .7 + pulse : .35) * r.s, 1, 1.4);
    }
  }
  const circle = (x, y, R) => Array.from({ length: 33 }, (_, i) =>
    [x + R * Math.cos(i / 32 * 2 * Math.PI), y + R * Math.sin(i / 32 * 2 * Math.PI)]);
  function drawGround() {
    const y = yOf(0), [x0, , x1] = roomRect(0);
    tube(g, [[sx0, y + FH * .32], [x1, y + FH * .32]], CYAN, .5, 1, 2);
    neonText(g, 'G', x1 - 34, y, 28, AMBER, .9);
    neonText(g, 'LOBBY', (x0 + x1 - 64) / 2, y, 19, CYAN, .7);
  }
  // the shop: one stop ABOVE the lobby; amber, a roofline instead of a
  // vault frame, the wallet on the right where vaults keep their medal
  function drawShop() {
    const [x0, y0, x1, y1] = roomRect(LO), my = (y0 + y1) / 2;
    const here = Math.abs(pos - LO) < .5;
    g.save(); g.fillStyle = 'rgba(0,0,0,.84)';
    rr(g, x0, y0, x1 - x0, y1 - y0, 14); g.fill(); g.restore();
    const gap = 34, mid = (x0 + x1 - 64) / 2, pk = y0 - 16;
    const pts = [[x0, my - gap / 2], [x0, y0 + 12], [x0 + 12, y0],
      [mid - 40, y0], [mid, pk], [mid + 40, y0],
      [x1 - 12, y0], [x1, y0 + 12], [x1, y1 - 12], [x1 - 12, y1],
      [x0 + 12, y1], [x0, y1 - 12], [x0, my + gap / 2]];
    tube(g, pts, AMBER, here ? .9 : .7, 1, 2.2);
    tube(g, [[sx0, y1 + 10], [x1 + 4, y1 + 10]], AMBER, .3, 1, 1.5);
    const tx = (x0 + 8 + x1 - 64) / 2;
    neonText(g, SHOP_NAME.toUpperCase(), tx, my - 10, 30, PINK, 1);
    neonText(g, 'gadgets for the next vault', tx, my + 24, 14,
      [.86, .95, 1], .75);
    const rx = x1 - 34, im = coins.gold;
    if (im?.complete && im.naturalWidth) {
      g.drawImage(im, rx - 15, my - 34, 30, 30);
    }
    neonText(g, String(walletCoins()), rx, my + 18, 18, AMBER, .95);
  }
  function drawShaft(fr) {
    const y0 = yOf(LO) - FH * .5;
    for (const xx of [sx0, sx1]) tube(g, [[xx, y0], [xx, fr]], CYAN, .45, 1, 1.8);
    for (let k = LO; k <= TOP; k++) {
      const y = yOf(k); if (y > fr) continue;
      dot(g, sx0, y, 3, .8); dot(g, sx1, y, 3, .8);
    }
  }
  function drawCar() {
    const cx = (sx0 + sx1) / 2, cy = yOf(pos), cw = SW - 14, ch = 62;
    // cable from the lobby
    for (let y = yOf(LO) - FH * .6; y < cy - ch / 2; y += 8) {
      dot(g, cx, y, 1.5, .45);
    }
    g.save(); g.fillStyle = 'rgba(0,0,0,.92)';
    rr(g, cx - cw / 2, cy - ch / 2, cw, ch, 10); g.fill(); g.restore();
    const op = doorU * (cw / 2 - 5);
    for (const sd of [-1, 1]) {
      const ix = cx + sd * (op + 1.5);
      tube(g, [[ix, cy - ch / 2 + 8], [ix, cy + ch / 2 - 8]], PINK, .5, 1, 1.4);
    }
    if (doorU > .05) {
      g.save(); g.globalCompositeOperation = 'lighter';
      g.fillStyle = css([1, .9, .7], .35 * doorU);
      g.fillRect(cx - op, cy - ch / 2 + 8, 2 * op, ch - 16); g.restore();
    }
    const l = cx - cw / 2, r = cx + cw / 2, t = cy - ch / 2, b = cy + ch / 2;
    tube(g, [[l + 10, t], [r - 10, t], [r, t + 10], [r, b - 10], [r - 10, b],
      [l + 10, b], [l, b - 10], [l, t + 10], [l + 10, t]], PINK, .95, 1, 2.4);
  }
  function drawHud() {
    // floor readout above the shaft + travel arrow while riding
    const k = Math.round(pos), cx = (sx0 + sx1) / 2, y = top() - 34;
    g.save(); g.fillStyle = 'rgba(0,0,0,.85)';
    rr(g, cx - 26, y - 17, 52, 34, 12); g.fill(); g.restore();
    tube(g, [[cx - 14, y - 17], [cx + 14, y - 17]], AMBER, .5, 1, 1.4);
    neonText(g, floorName(k), cx, y + 1, 21, AMBER, 1);
    if (anim && phase === 'ride') {
      const upA = anim.to < anim.from, ay = upA ? y - 26 : y + 26;
      const d = upA ? -1 : 1;
      tube(g, [[cx - 6, ay - 3 * d], [cx, ay + 3 * d], [cx + 6, ay - 3 * d]],
        CYAN, .9, 1, 1.8);
    }
  }
  function draw(now) {
    tick(now);
    const cam = camY(pos);
    layer.style.transform = `translate3d(0,${-cam}px,0)`;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, 0, w, h);   // dim bg
    g.translate(ox, -cam);
    drawShop(); if (F0) drawGround();
    for (let k = F0; k <= TOP; k++) {
      const y = yOf(k);
      if (y < cam - FH || y > cam + h + FH) continue;
      drawRoom(vAt(k), k, now, cam);
    }
    // the shaft and frontier grow with the newest room's reveal
    let fr = front();
    const last = V[M - 1];
    if (last && born.has(last.key)) {
      const p = rv(last, yOf(TOP), cam, now).p;
      fr = yOf(TOP - 1) + FH * .55 + (fr - yOf(TOP - 1) - FH * .55) * p;
    }
    drawShaft(fr); drawCar();
    // darkness past the frontier: nothing is said about deeper floors
    const soft = 170, gr = g.createLinearGradient(0, fr, 0, fr + soft);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.96)');
    g.fillStyle = gr; g.fillRect(-ox - 10, fr, w + 20, soft);
    g.fillStyle = 'rgba(0,0,0,.96)';
    g.fillRect(-ox - 10, fr + soft - 1, w + 20, Math.max(0, cam + h - fr - soft + 2));
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    // chrome: map fades under the title and under Back
    const t1 = top() - 60;
    let gt = g.createLinearGradient(0, t1 - 40, 0, t1 + 6);
    gt.addColorStop(0, 'rgba(0,0,0,.9)'); gt.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gt; g.fillRect(ox + SX + SW + 4, 0, w, t1 + 6);
    const b0 = h - 150;
    gt = g.createLinearGradient(0, b0, 0, b0 + 70);
    gt.addColorStop(0, 'rgba(0,0,0,0)'); gt.addColorStop(1, 'rgba(0,0,0,.92)');
    g.fillStyle = gt; g.fillRect(0, b0, w, h - b0);
    g.translate(ox, 0); drawHud();
    dirty = false;
  }
  // full rate while something moves; the 'you are here' pulse at ~15 fps
  let lastDraw = 0;
  const busyNow = (now) => !!anim || phase !== 'idle' || !!down
    || revealing(now);
  const pulseDue = (now) => cur >= 0 && !reducedMotion()
    && now - lastDraw > 66;
  let started = false, stopped = false;
  function frame(now) {
    if (stopped) return;
    if (!section.isConnected) {           // built but not yet shown, or gone
      if (started) { stopped = true; cleanup(); return; }
      requestAnimationFrame(frame); return;
    }
    started = true; requestAnimationFrame(frame);
    if (!w) fit();
    if (dirty || busyNow(now) || pulseDue(now)) { lastDraw = now; draw(now); }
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
  };
  return host;
}
