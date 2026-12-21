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
//
// LIFT_LOOK (12-21): drawing comes from a look object (lift-look-*.js,
// hooks room/shop/shaft/car/hud/frontier/chrome; contract as in
// design/liftlook/README.md). 'twin' = liftlook 08 Twin tones (his pick);
// 'old' restores the neon22 look verbatim.
export const LIFT_LOOK = 'twin';            // 'twin' | 'old'
import { paletteFor } from './palette.js?v=neon23';
import { hum, chime, hiss } from './liftsound.js?v=neon23';
import { env, LO, PINK, CYAN, AMBER, SHOP_FLOOR, floorName, css, clamp,
  smoother, easeOut, mix, rr, partial, tube, roundPts, neonText, softText,
  circle, dot, cache, glow, PAIR0, pairImage as pairImg, coin, coins }
  from './liftkit.js?v=neon23';
import LOOK_OLD from './lift-look-old.js?v=neon23';
import LOOK_TWIN from './lift-look-twin.js?v=neon23';

export { SHOP_FLOOR, floorName };
const LOOKS = { old: LOOK_OLD, twin: LOOK_TWIN };
const LOOK = LOOKS[LIFT_LOOK] || LOOK_OLD;
const REVEAL_MS = 1600;
const GEOM = (L) => ({ FH: 150, SW: 52, SX: 8, gapL: 12, inset: 14, padR: 12,
  reward: 64, topMax: 176, botPad: 200, ...(L.geom || {}) });
// pair tile size for a screen width (tree.js warms the cache with it)
export const pairPx = (w, L = LOOK) => {
  const G = GEOM(L), P = L.pair || PAIR0, cw = Math.min(w, 560);
  const avail = (cw - G.padR) - (G.SX + G.SW + G.gapL) - 16 - G.reward;
  const len = 2 * P.gap + P.aw;
  return Math.max(44, Math.min(G.pairMax || 76,
    Math.floor((avail - len - 8 - 2 * (P.pad || 0)) / 2)));
};
export const pairImage = (level, px) => pairImg(level, px, LOOK.pair || PAIR0);

// park: key of the floor the car waits at (last played), or null
export function buildLift(section, o, L = LOOK) {
  const { levels, list } = o;
  const GM = GEOM(L);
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
  let headB = 0;                 // heading bottom: no floor may sit under it
  function fit() {
    const r = host.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
    cw = Math.min(w, 560); ox = Math.round((w - cw) / 2);
    const t = section.querySelector('.title')?.getBoundingClientRect();
    headB = t && t.height ? Math.round(t.bottom - r.top) : 0;
    for (const el of [layer, under]) {
      el.style.left = ox + 'px'; el.style.width = cw + 'px';
    }
    dpr = Math.min(2, devicePixelRatio || 1);
    cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    cv.style.width = w + 'px'; cv.style.height = h + 'px';
    layoutButtons(); dirty = true;
  }

  // the top floor's box clears the heading by 20px (no 'Play' over a floor)
  const top = () => Math.max(Math.min(GM.topMax, h * .2),
    headB ? headB + 20 + FH / 2 - GM.inset : 0), bot = () => h - GM.botPad;
  const step = () => Math.min(FH, (bot() - top()) / Math.max(TOP - LO, 1));
  const carScreen = (p) => top() + (p - LO) * step();
  const yOf = (k) => k * FH;
  const camY = (p) => yOf(p) - carScreen(p);
  const sx0 = SX, sx1 = SX + SW;
  const roomRect = (k) => { const y = yOf(k);
    return [sx1 + GM.gapL, y - FH / 2 + GM.inset, cw - GM.padR,
      y + FH / 2 - GM.inset]; };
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
    pair: (n) => pairImg(n.lv, pairPx(w, L), P), pairPx: () => pairPx(w, L),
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
    if (headB) {        // rooms scrolled under the heading fade into the bg
      g.save(); g.globalCompositeOperation = 'destination-out';
      const gr = g.createLinearGradient(0, headB - 6, 0, headB + 16);
      gr.addColorStop(0, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, headB + 16); g.restore();
    }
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
