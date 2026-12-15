// Unlock celebration: gallery version 04 'Slow trace, airlock' of
// design/celebrations3, wired into the game. On every solve:
//   1) a neon line traces the solved picture (constellation, a chime
//      per ball), 2) the board's square rings turn one after another,
//      inner first, and click open (the lock), 3) a vent pulse runs
//      round the door and its four wedges retreat diagonally.
// The door is drawn in the game's neon look (not the gallery's grey
// panel lines): soft dark wedges, glowing neon tubes in the menu's
// pink, cyan and amber plus the level's own two colours, flat neon
// disc lights. Black behind it.
//
// One full-screen 2D canvas, painted behind the level's text; it exists
// only while a show runs. Every glow is a cached sprite or an offscreen
// layer made once per layout; no shadowBlur or CSS filters per frame.
//
//   startCelebration({ geo, header, level, palette, sound, haptics,
//     onEnd })   geo() -> { x, y, cell } (centre of the top-left ball,
//     viewport px); returns false when it can't run.
//   stopCelebration()  removes it at once (no onEnd).
// Any tap skips to the end (the board then shows the same picture).
// Test hooks: window.cel = { time, total, running, skip, hold(t) }.

import { disc } from './visuals.js?v=neon12';
import { celebrationAudio, PENTA } from './sfx.js?v=neon12';

const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const ease = {
  out: (u) => 1 - (1 - clamp(u)) ** 3,
  inOut: (u) => { u = clamp(u);
    return u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; },
  sine: (u) => .5 - .5 * Math.cos(Math.PI * clamp(u)),
  bell: (u) => (u <= 0 || u >= 1) ? 0 : Math.sin(Math.PI * u),
};
const seg = (u, a, b, f = ease.inOut) => f((u - a) / (b - a));

// Version 04 timing (celebrations3/04.html, verbatim).
const TRACE = { t0: .1, step: .085, hold: .2 };
const LOCK = { dur: .42 };
const DOOR = { dur: 1.7, gap: .12 };
const DOOR_IN = .45;        // the door brightens under the trace
// DOOR_AT_START (12-15): the closed door is already there while the
// level is played (mountDoor(), drawn still at REST brightness behind
// the board); the show starts from that same door and brightens it to
// full. Restore the old 'door appears on solve' by REST = 0 and not
// mounting the door in game.js.
const REST = .5;

// Menu neons (base.css: pink title tube, cyan words, amber Settings).
const PINK = [1, .31, .85], CYAN = [.18, .9, 1], AMBER = [1, .74, .24],
  ACC = [.75, .4, 1];

// ---- sprites: same recipe as bg.js look() / visuals.disc()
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
function sprite(col, kind) {
  const key = col.map((v) => Math.round(v * 40)).join(',') + kind;
  let s = sprites.get(key);
  if (!s) {
    s = kind === 'halo' ? makeSprite(col, 0, 1.6, 3.2)
      : makeSprite(col, .85, 1, 6);
    sprites.set(key, s);
  }
  return s;
}
const rgb = (c, lift = 0) => {
  const q = (v) => Math.round(255 * clamp(v * (1 - lift) + lift));
  return `rgb(${q(c[0])},${q(c[1])},${q(c[2])})`;
};

let S = null;               // the running show
const PX = new Float32Array(49), PY = new Float32Array(49),
  PS = new Float32Array(49), PP = new Float32Array(49),
  PG = new Float32Array(49);

// ---- neon tube: wide soft halo, body, bright core (Tilt Neon look)
function tube(g, path, col, a = 1, w = 3) {
  if (a <= .003) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); path(g);
  for (const [lw, al, lift] of [[w * 7, .07, 0], [w * 3, .2, 0],
    [w * 1.15, .85, .25], [w * .4, .8, .7]]) {
    g.globalAlpha = clamp(a * al); g.strokeStyle = rgb(col, lift);
    g.lineWidth = lw; g.stroke();
  }
  g.restore();
}

function layout() {
  const k = S.k, cv = S.cv;
  k.dpr = Math.min(devicePixelRatio || 1, 2);
  k.W = cv.clientWidth || innerWidth; k.H = cv.clientHeight || innerHeight;
  cv.width = Math.round(k.W * k.dpr); cv.height = Math.round(k.H * k.dpr);
  // canvas-local coordinates: the still door rides inside the level
  // section (moved by its passage), the show's canvas is the viewport
  const o = cv.getBoundingClientRect(); S.ox = o.x; S.oy = o.y;
  const p = S.geo();
  k.cell = p.cell; k.bx = p.x - o.x; k.by = p.y - o.y;
  k.cx = k.bx + 3 * p.cell; k.cy = k.by + 3 * p.cell; k.size = 7 * p.cell;
  k.balls = []; k.pic = [];
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    const b = { r, c, i: r * 7 + c, lit: S.lit.has(r * 7 + c),
      x: k.bx + c * k.cell, y: k.by + r * k.cell,
      ring: Math.max(Math.abs(r - 3), Math.abs(c - 3)) };
    k.balls.push(b); if (b.lit) k.pic.push(b);
  }
  buildLayers();
}
const half = (m) => S.k.size / 2 + (m - .4) * S.k.cell;
function layer(fn) {
  const k = S.k, c = document.createElement('canvas');
  c.width = S.cv.width; c.height = S.cv.height;
  const x = c.getContext('2d'); x.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
  fn(x); return c;
}

// The closed door, one layer per wedge (they only translate).
function buildLayers() {
  const k = S.k, { W, H, cx, cy, cell: c } = k, B = Math.hypot(W, H);
  const dark = S.palette.dark, light = S.palette.light;
  S.wedges = [];
  for (let w = 0; w < 4; w++) {
    const ux = [0, 1, 0, -1][w], uy = [-1, 0, 1, 0][w];
    const px = -uy, py = ux;
    S.wedges.push({ ux, uy, img: layer((x) => {
      x.beginPath(); x.moveTo(cx, cy);
      x.lineTo(cx + (ux + px) * B, cy + (uy + py) * B);
      x.lineTo(cx + (ux - px) * B, cy + (uy - py) * B);
      x.closePath(); x.clip();
      // soft dark region: near-black, lifted by the level's dark colour
      // round the lock and falling off outward
      x.fillStyle = '#030207'; x.fillRect(0, 0, W, H);
      const R = Math.hypot(W, H) * .55;
      const gr = x.createRadialGradient(cx, cy, k.size * .4, cx, cy, R);
      const d8 = dark.map((v) => Math.round(255 * clamp(v * .9)));
      gr.addColorStop(0, `rgba(${d8},.55)`);
      gr.addColorStop(.5, `rgba(${d8},.18)`);
      gr.addColorStop(1, `rgba(${d8},0)`);
      x.fillStyle = gr; x.fillRect(0, 0, W, H);
      // seams: cyan tubes along both diagonals, inset so the whole tube
      // stays inside this wedge, never across the board
      const ins = 9, s0 = half(.6) * 1.42;
      for (const sg of [1, -1]) {
        const ex = (ux + sg * px) / Math.SQRT2, ey = (uy + sg * py) / Math.SQRT2;
        const nx = (ux - sg * px) / Math.SQRT2, ny = (uy - sg * py) / Math.SQRT2;
        const ax = cx + nx * ins + ex * s0, ay = cy + ny * ins + ey * s0;
        tube(x, (p) => { p.moveTo(ax, ay); p.lineTo(ax + ex * B, ay + ey * B); },
          CYAN, .55, 2.4);
      }
      // the lock's housing in the level's light colour, then the two
      // frames: pink inner (the vent), amber outer
      const s = half(.55);
      tube(x, (p) => p.roundRect(cx - s, cy - s, 2 * s, 2 * s, c * .45),
        light, .42, 2.2);
      const q1 = half(.55 + 1.05), q2 = half(.55 + 1.55);
      tube(x, (p) => p.roundRect(cx - q1, cy - q1, 2 * q1, 2 * q1,
        c * (.5 + 1.05 * .4)), PINK, .55, 3.2);
      tube(x, (p) => p.roundRect(cx - q2, cy - q2, 2 * q2, 2 * q2,
        c * (.5 + 1.55 * .4)), AMBER, .32, 2.2);
    }) });
  }
  // dark shade under the level's header text (made once)
  S.shade = layer((x) => {
    // soft dark ovals under the header and under the guide + actions
    const sec = S.header.parentElement, rs = [S.header.getBoundingClientRect()];
    const low = [...(sec?.querySelectorAll('.guide, .game-actions .item, '
      + '.game-actions .back') || [])].map((n) => n.getBoundingClientRect())
      .filter((r) => r.width && r.height);
    if (low.length) {
      const t = Math.min(...low.map((r) => r.top)),
        b = Math.max(...low.map((r) => r.bottom)),
        l = Math.min(...low.map((r) => r.left)),
        rr = Math.max(...low.map((r) => r.right));
      rs.push({ left: l, right: rr, top: t, bottom: b, width: rr - l,
        height: b - t });
    }
    for (const r of rs) {
      const tx = r.left + r.width / 2 - S.ox, ty = r.top + r.height / 2 - S.oy;
      const rx = Math.max(r.width * .75, W * .36), ry = r.height * .85;
      x.save(); x.translate(tx, ty); x.scale(1, ry / rx);
      const gr = x.createRadialGradient(0, 0, 0, 0, 0, rx);
      gr.addColorStop(0, 'rgba(0,0,0,.97)');
      gr.addColorStop(.6, 'rgba(0,0,0,.9)');
      gr.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gr; x.fillRect(-rx, -rx, 2 * rx, 2 * rx); x.restore();
    }
  });
  // prewarm sprites (no first-use hitch)
  disc(true, S.palette); disc(false, S.palette);
  for (const col of [light, PINK, ACC, AMBER, CYAN]) {
    sprite(col, 'halo'); sprite(col, 'disc'); }
}

// ---- constellation order: depth-first 'pen' stroke
function plan() {
  const P = S.k.pic, at = new Map(), es = [];
  if (!P.length) return { at, edges: es, n: 0 };
  const start = P.reduce((a, b) => (b.i < a.i ? b : a));
  const adj = (a, b) => Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c))
    === 1;
  let n = 0; at.set(start.i, 0);
  const visit = (a) => {
    const nb = P.filter((b) => !at.has(b.i) && adj(a, b)).sort((p, q) =>
      (Math.abs(p.r - a.r) + Math.abs(p.c - a.c)) - (Math.abs(q.r - a.r)
      + Math.abs(q.c - a.c)));
    for (const b of nb) { if (at.has(b.i)) continue;
      at.set(b.i, ++n); es.push([a, b, n]); visit(b); }
  };
  visit(start);
  for (const b of P) if (!at.has(b.i)) at.set(b.i, ++n);
  return { at, edges: es, n };
}
const ringStart = (R) => (R - 1) * LOCK.dur * .62;
function times(n) {
  const TM = { c0: TRACE.t0 };
  TM.te = TM.c0 + n * TRACE.step;
  TM.l0 = TM.te + TRACE.hold;
  TM.le = TM.l0 + ringStart(3) + LOCK.dur;
  TM.d0 = TM.le + DOOR.gap;
  TM.end = TM.d0 + DOOR.dur;
  return TM;
}
const tmp = [0, 0];
function lockPose(b, t) {
  const R = b.ring, TM = S.TM;
  tmp[0] = b.c - 3; tmp[1] = b.r - 3;
  if (!R || t <= TM.l0) return 0;
  const u = clamp((t - TM.l0 - ringStart(R)) / LOCK.dur);
  if (u >= 1) return 0;
  const a = (R % 2 ? 1 : -1) * 6.2832 * ease.inOut(u), ca = Math.cos(a),
    sa = Math.sin(a), x = tmp[0], y = tmp[1];
  tmp[0] = x * ca - y * sa; tmp[1] = x * sa + y * ca;
  return Math.sin(Math.PI * u);
}

// ---- sound and haptics (version 04 + the airlock door)
function scheduleSound(s) {
  const { TM, C } = S, n = C.n;
  for (let i = 0; i <= n; i++) {
    const note = PENTA[Math.min(10, Math.round(i * 10 / Math.max(1, n)))];
    s.glass(note, TM.c0 + i * TRACE.step, .5, .045, .35);
  }
  s.glass(783.99, TM.te + .05, 1.1, .06); s.glass(1174.66, TM.te + .1, 1.1,
    .045);
  for (let R = 1; R <= 3; R++) {
    const t0 = TM.l0 + ringStart(R);
    s.tone(900 + 220 * R, t0, .05, .07, 'triangle', .1);
    s.tone(1300 + 220 * R, t0 + LOCK.dur, .05, .08, 'triangle', .1);
  }
  const latch = (at, gn) => { s.tone(1900, at, .035, gn, 'triangle', .05);
    s.thump(at + .01, gn * 2.5); };
  latch(TM.le - .02, .08);
  const d = TM.d0;
  s.noise(d, .8, 5200, 1800, .055, .7);                  // vent hiss
  s.tone(130, d + .55, 1.1, .03, 'triangle', .1, 1.35);  // servo
  s.noise(d + .55, 1.1, 600, 900, .018, 3);
  s.thump(d + 1.65, .12);
}
function hapticPattern() {
  const { TM, C } = S, ev = [];
  for (let i = 0; i <= C.n; i += 2) ev.push([TM.c0 + i * TRACE.step, 5]);
  for (let R = 1; R <= 3; R++) ev.push([TM.l0 + ringStart(R) + LOCK.dur, 8]);
  ev.push([TM.le, 14]);
  for (const [a, ms] of [[0, 20], [.6, 8], [1.6, 12]]) ev.push([TM.d0 + a, ms]);
  ev.sort((a, b) => a[0] - b[0]);
  const pat = [0]; let at = 0;
  for (const [t, ms] of ev) {
    const st = Math.round(t * 1000);
    if (st < at + 20) continue;
    pat.push(st - at, ms); at = st + ms;
  }
  return pat;
}
const vibrate = (p) => {
  const act = navigator.userActivation;
  if (!navigator.vibrate || (act && !act.hasBeenActive)) return;
  try { navigator.vibrate(p); } catch (_) { /* not allowed */ }
};

// ---- drawing
function blit(c, a = 1, dx = 0, dy = 0) {
  if (!c || a <= .003) return;
  const g = S.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = clamp(a);
  g.drawImage(c, Math.round(dx * S.k.dpr), Math.round(dy * S.k.dpr));
  g.restore();
}
function spr(x, y, cell, img, a = 1) {
  if (a <= .003 || cell <= .2) return;
  const g = S.g; g.globalAlpha = a > 1 ? 1 : a;
  g.drawImage(img, x - 1.45 * cell, y - 1.45 * cell, 2.9 * cell, 2.9 * cell);
  g.globalAlpha = 1;
}
function door(T) {
  const { k, g, TM } = S, { cx, cy, cell: c, W, H } = k;
  const o = clamp((T - TM.d0) / DOOR.dur);
  const vent = seg(o, 0, .35, ease.out);
  const u = seg(o, .32, 1, ease.inOut);
  const fadeIn = S.still ? REST : REST + (1 - REST) * ease.out(T / DOOR_IN);
  const B = Math.hypot(W, H), dd = u * B * .55;
  const pulse = ease.bell(vent);
  for (const wd of S.wedges) {
    const dx = wd.ux * dd, dy = wd.uy * dd;
    blit(wd.img, fadeIn, dx, dy);
    // the vent: the pink frame flares and runs bright for a moment
    if (pulse > .01) {
      const q1 = half(.55 + 1.05);
      g.save(); g.beginPath();
      const px = -wd.uy, py = wd.ux;
      g.moveTo(cx + dx, cy + dy);
      g.lineTo(cx + dx + (wd.ux + px) * B, cy + dy + (wd.uy + py) * B);
      g.lineTo(cx + dx + (wd.ux - px) * B, cy + dy + (wd.uy - py) * B);
      g.closePath(); g.clip();
      tube(g, (p) => p.roundRect(cx - q1 + dx, cy - q1 + dy, 2 * q1, 2 * q1,
        c * (.5 + 1.05 * .4)), PINK, .9 * pulse, 3.2);
      g.restore();
    }
    // three neon disc lights on the wedge's axis: amber while locked,
    // the level's light colour once the vent has passed them
    const lightC = S.palette.light;
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const r = half(.55 + 1.3) + c * (.95 + .8 * i);
      const x = cx + wd.ux * r + dx, y = cy + wd.uy * r + dy;
      if (x < -c || y < -c || x > W + c || y > H + c) continue;
      const on = clamp((vent - i * .18) / .25);
      spr(x, y, c * .42, sprite(AMBER, 'disc'), .55 * fadeIn * (1 - on));
      spr(x, y, c * .42, sprite(lightC, 'disc'), fadeIn * on);
      if (on > 0 && on < 1) spr(x, y, c * .6, sprite(lightC, 'halo'),
        .8 * ease.bell(on));
    }
    g.restore();
  }
}
function lines(T) {
  const { g, C, TM } = S;
  if (T < TM.c0) return;
  const fade = 1 - ease.sine((T - TM.l0 + .1) / .4);
  if (fade <= .003) return;
  const bright = fade * (1 + .5 * ease.bell((T - TM.te + .05) / .9));
  g.save(); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
  for (let pass = 0; pass < 2; pass++) {
    g.beginPath();
    for (const [a, b, n] of C.edges) {
      const u = clamp((T - TM.c0 - (n - 1) * TRACE.step) / TRACE.step);
      if (u <= 0) continue;
      g.moveTo(a.x, a.y);
      g.lineTo(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u);
    }
    if (pass === 0) { g.lineWidth = 9; g.strokeStyle = 'rgb(255,90,210)';
      g.globalAlpha = clamp(.16 * bright); }
    else { g.lineWidth = 2.6; g.strokeStyle = 'rgb(255,190,240)';
      g.globalAlpha = clamp(.95 * bright); }
    g.stroke();
  }
  g.restore();
}
function draw(T) {
  const { k, g, TM, palette } = S, cell = k.cell;
  g.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.fillStyle = '#000'; g.fillRect(0, 0, k.W, k.H);
  door(T);
  blit(S.shade);
  // board backing: the lock's own floor stays black under the balls
  const s = half(.55) - 1;
  if (T < TM.end) {
    g.fillStyle = '#000'; g.globalAlpha = 1;
    g.beginPath();
    const o = clamp((T - TM.d0) / DOOR.dur), sh = 1 - seg(o, .32, .6);
    if (sh > 0) { g.roundRect(k.cx - s, k.cy - s, 2 * s, 2 * s, cell * .45);
      g.fill(); }
    g.globalAlpha = 1;
  }
  g.globalCompositeOperation = 'lighter';
  const swell = .7 * ease.bell((T - TM.te + .05) / .9);
  for (let i = 0; i < 49; i++) {
    const b = k.balls[i], m = lockPose(b, T);
    PX[i] = k.cx + tmp[0] * cell; PY[i] = k.cy + tmp[1] * cell;
    let p = 0;
    if (b.lit) {
      const d = (T - TM.c0 - S.C.at.get(b.i) * TRACE.step) / .12;
      p = Math.exp(-d * d) + swell;
    }
    PP[i] = p; PS[i] = 1 - .08 * m; PG[i] = m;
  }
  const dl = disc(true, palette), dk = disc(false, palette);
  for (let i = 0; i < 49; i++) {
    const b = k.balls[i];
    spr(PX[i], PY[i], cell * PS[i] * (b.lit ? 1 + .12 * PP[i] : 1),
      b.lit ? dl : dk);
    if (PP[i] > .01) spr(PX[i], PY[i], cell, sprite(b.lit ? palette.light
      : PINK, 'halo'), .55 * PP[i]);
    if (PG[i] > .01) spr(PX[i], PY[i], cell, sprite(b.lit ? palette.light
      : ACC, 'halo'), .3 * PG[i]);
  }
  lines(T);
}

function frame() {
  if (!S) return;
  S.raf = requestAnimationFrame(frame);
  let t = S.hold != null ? S.hold : performance.now() / 1000 - S.t0;
  if (S.skipped) t = S.TM.end;
  try { draw(Math.min(t, S.TM.end)); } catch (e) {
    console.error(e); finish(); return;
  }
  if (t >= S.TM.end && S.hold == null) finish();
}
function finish() {
  const end = S?.onEnd; stopCelebration(); if (end) end();
}
function skip() {
  if (!S || S.skipped) return;
  S.skipped = true; if (S.snd) S.snd.stop(); vibrate(0);
}
function onDown(e) {
  if (!S) return;
  if (e.target.closest?.('.back')) return;      // Back leaves as usual
  skip();
}

// The closed door during play: one still frame of the show's door at
// REST brightness on a canvas inside the level section (first child,
// behind the text), so it fades and slides with the level's passage.
// No balls: the board canvas draws them on top of the door's black
// lock floor. paint() redraws after a resize.
export function mountDoor({ section, geo, header, palette }) {
  const cv = document.createElement('canvas');
  cv.className = 'door-still'; cv.setAttribute('aria-hidden', 'true');
  section.prepend(cv);
  const g = cv.getContext('2d', { alpha: false });
  const st = { cv, g, geo, header, palette, k: {}, still: true,
    lit: new Set(), TM: { d0: Infinity, end: Infinity } };
  let lx = NaN, ly = NaN, lc = NaN;
  function paint() {
    if (!g || !cv.isConnected || !cv.clientWidth) return;
    const prev = S; S = st;
    lx = ly = lc = NaN;
    try {
      layout();
      const k = st.k;
      g.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      g.fillStyle = '#000'; g.fillRect(0, 0, k.W, k.H);
      door(0); blit(st.shade);
      // where the board sat relative to this canvas (follow() compares)
      lx = k.bx; ly = k.by; lc = k.cell;
      const s = half(.55) - 1;
      g.fillStyle = '#000'; g.beginPath();
      g.roundRect(k.cx - s, k.cy - s, 2 * s, 2 * s, k.cell * .45); g.fill();
    } finally { st.wedges = null; st.shade = null; S = prev; }
  }
  return { canvas: cv, paint,
    // board position inside the door canvas; layout shifts (the move
    // counter, actions appearing) move the board without a resize
    // (the passage animates each child of the section, so the board and
    // this canvas can be at different offsets for a frame)
    follow() {
      if (cv.style.visibility === 'hidden' || !cv.clientWidth) return;
      const p = geo(), b = cv.getBoundingClientRect();
      if (Math.abs(p.x - b.x - lx) < .5 && Math.abs(p.y - b.y - ly) < .5
        && Math.abs(p.cell - lc) < .01) return;
      paint();
    },
    show(on) { cv.style.visibility = on ? '' : 'hidden'; } };
}

export function startCelebration({ geo, header, level, palette,
  sound = true, haptics = true, onEnd }) {
  stopCelebration();
  if (!level.target.length) return false;
  const cv = document.createElement('canvas');
  cv.id = 'celebration'; cv.setAttribute('aria-hidden', 'true');
  const g = cv.getContext('2d', { alpha: false });
  if (!g) return false;
  S = { cv, g, geo, header, palette, onEnd, k: {}, raf: 0, hold: null,
    skipped: false, snd: null,
    lit: new Set(level.target.map(([r, c]) => (r + 3) * 7 + c + 3)) };
  // behind the level's text (#stage), above the faded background
  const stage = document.getElementById('stage');
  document.body.insertBefore(cv, stage);
  layout();
  S.C = plan(); S.TM = times(S.C.n);
  S.onResize = () => { if (S) layout(); };
  addEventListener('resize', S.onResize);
  addEventListener('pointerdown', onDown, true);
  S.t0 = performance.now() / 1000;
  if (sound) { S.snd = celebrationAudio(); if (S.snd) scheduleSound(S.snd); }
  if (haptics) vibrate(hapticPattern());
  frame();
  return true;
}
export function stopCelebration() {
  if (!S) return;
  cancelAnimationFrame(S.raf);
  removeEventListener('resize', S.onResize);
  removeEventListener('pointerdown', onDown, true);
  if (S.snd && !S.skipped) S.snd.stop();
  S.cv.remove(); S = null;
}
window.cel = {
  time: () => S ? (S.hold ?? performance.now() / 1000 - S.t0) : -1,
  total: () => S ? S.TM.end : 0,
  running: () => !!S,
  skip,
  hold: (t) => { if (S) S.hold = t; },
};
