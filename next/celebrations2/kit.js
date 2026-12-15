// Shared parts for the unlock celebrations (round 2, 12-15).
// The base is 07 'Combination lock' (the board's square rings each turn
// once); on top of it: 02's rainbow sweep, 08's constellation line, and
// the background lattice coming back ALIGNED with the board: same pitch,
// same phase and the same disc look, so the board is one patch of a
// continuous grid.
//
// Geometry: a lattice is { p, cx, cy } (pitch in px, centre of the
// board's middle ball). `geoms(k).board` is the board's own lattice;
// `geoms(k).bg` is the lattice of bg.js ('Turning wheel': centred on the
// screen, bgCell pitch) at the slot nearest the board, so a board tweened
// to it sits exactly on the real background's grid.
// Lattice index (i, j) is relative to the board centre: board ball
// (r, c) is (c - 3, r - 3); |i|, |j| <= 3 are board cells.

import { mix, clamp, ease, hue, LIT, DARK } from './stage.js';
import { PENTA } from './sfx.js';

export const WHITE = [1, 1, 1];
export const LAT_A = 0.55;          // lattice brightness at rest

export function geoms(k) {
  const p = k.bgCell;
  return {
    board: { p: k.cell, cx: k.cx, cy: k.cy },
    bg: { p, cx: k.W / 2 + Math.round((k.cx - k.W / 2) / p) * p,
      cy: k.H / 2 + Math.round((k.cy - k.H / 2) / p) * p },
  };
}
export const gmix = (a, b, u) => ({ p: a.p + (b.p - a.p) * u,
  cx: a.cx + (b.cx - a.cx) * u, cy: a.cy + (b.cy - a.cy) * u });

// ---- probes for the alignment test (positions drawn this frame)
const probe = { board: [], lat: [], g: null };
window.alignProbe = probe;

// Board ball at lattice offset (u, v) cells from the centre of lattice g.
export function place(k, b, u, v, g, o = {}) {
  const x = g.cx + u * g.p, y = g.cy + v * g.p;
  probe.board[b.i] = [x, y]; probe.g = g;
  return { dx: x - b.x, dy: y - b.y, s: (o.s ?? 1) * g.p / k.cell,
    col: o.col, glow: o.glow, a: o.a };
}

// ---- 07: the lock. Ring n (1..3) turns once, alternating, staggered.
export const LOCK = { t0: 0, st: [0, .14, .28], dur: 1.05 };
export const ringOf = (b) => Math.max(Math.abs(b.r - 3), Math.abs(b.c - 3));
export function lock(b, t, o = LOCK) {
  const ring = ringOf(b);
  let u = 0, a = 0;
  if (ring) {
    u = clamp((t - o.t0 - o.st[ring - 1]) / o.dur);
    a = (ring % 2 ? 1 : -1) * 6.2832 * ease.inOut(u);
  }
  const x = b.c - 3, y = b.r - 3, ca = Math.cos(a), sa = Math.sin(a);
  return { u: x * ca - y * sa, v: x * sa + y * ca, m: Math.sin(Math.PI * u),
    ring };
}
export const lockEnd = (o = LOCK) => o.t0 + o.st[2] + o.dur;

// ---- 02: rainbow sweep along the diagonal x = r + c (board 0..12;
// lattice cells use x = i + j + 6). Returns the colour for a ball.
export function sweepCol(base, lit, x, t, t0, sp = 13, x0 = -3) {
  const tt = t - t0; if (tt <= 0) return base;
  const f = x0 + tt * sp, w = Math.exp(-((x - f) ** 2) / 5);
  const tail = f > x ? clamp(1 - (tt - (x - x0) / sp) / 1.1) : 0;
  const h = hue(x / 15 + .02);
  const v = Math.max(w, (lit ? .55 : .3) * tail);
  if (v < .002) return base;
  return mix(base, lit ? mix(h, WHITE, .3) : mix(h, DARK, .35), v);
}
export const sweepW = (x, t, t0, sp = 13, x0 = -3) => t <= t0 ? 0
  : Math.exp(-((x - (x0 + (t - t0) * sp)) ** 2) / 5);

// ---- 08: constellation through the picture balls (BFS, 8-neighbours)
export function plan(k) {
  const P = k.pic, seen = new Set(), at = new Map(), es = [];
  const start = P.reduce((a, b) => (b.r * 7 + b.c < a.r * 7 + a.c ? b : a));
  const q = [start]; seen.add(start.i); at.set(start.i, 0); let n = 0;
  while (q.length) { const a = q.shift();
    for (const b of P) { if (seen.has(b.i)) continue;
      if (Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c)) !== 1) continue;
      seen.add(b.i); n++; at.set(b.i, n); es.push([a, b, n]); q.push(b); } }
  for (const b of P) if (!at.has(b.i)) at.set(b.i, ++n);
  return { at, edges: es, n };
}
// pulse of a picture ball as the line reaches it (and a shared glow)
export function starPulse(C, b, t, t0, step = .085, hold = 1.25) {
  if (!b.lit || !C) return 0;
  const tb = t0 + C.at.get(b.i) * step;
  return Math.exp(-(((t - tb) / .12) ** 2))
    + .6 * ease.bell((t - t0 - hold) / .9);
}
// draw the line; pos(b) -> [x, y] gives each ball's current place
export function starLines(g, C, t, t0, pos, step = .085, fadeAt = 1.5) {
  if (!C) return;
  const fade = 1 - ease.in((t - t0 - fadeAt) / .9);
  if (fade <= 0 || t < t0) return;
  g.save(); g.lineCap = 'round';
  for (const pass of [[9, .16], [3, .95]]) {
    g.lineWidth = pass[0]; g.strokeStyle = 'rgb(255,90,210)';
    for (const [a, b, n] of C.edges) {
      const u = clamp((t - t0 - (n - 1) * step) / step); if (u <= 0) continue;
      const [ax, ay] = pos(a), [bx, by] = pos(b);
      g.globalAlpha = pass[1] * fade * (1 + .5 * ease.bell((t - t0 - 1.25)
        / .9));
      g.beginPath(); g.moveTo(ax, ay);
      g.lineTo(ax + (bx - ax) * u, ay + (by - ay) * u); g.stroke(); } }
  g.restore();
}

// ---- the background lattice. f({ i, j, R, d, x, y }) -> null (hidden)
// or { a, s, du, dv (offset in cells), col, glow }; g = lattice geometry
// (default: the board's own pitch and phase).
export const latCol = (i, j, t) => hue((((i + j) / 32 + .62) % 1 + 1) % 1
  + .016 * t);
export function lattice(k, ctx, t, f, g = geoms(k).board) {
  probe.lat = []; probe.lg = g;
  const i0 = -Math.ceil((g.cx + 2 * g.p) / g.p),
    i1 = Math.ceil((k.W - g.cx + 2 * g.p) / g.p),
    j0 = -Math.ceil((g.cy + 2 * g.p) / g.p),
    j1 = Math.ceil((k.H - g.cy + 2 * g.p) / g.p);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (Math.abs(i) <= 3 && Math.abs(j) <= 3) continue;
    const R = Math.max(Math.abs(i), Math.abs(j)), d = Math.hypot(i, j);
    const x = g.cx + i * g.p, y = g.cy + j * g.p;
    const m = f({ i, j, R, d, x, y });
    if (!m || (m.a ?? 1) <= .003) continue;
    const X = x + (m.du || 0) * g.p, Y = y + (m.dv || 0) * g.p;
    k.disc(X, Y, g.p * (m.s ?? 1), m.col || latCol(i, j, t),
      LAT_A * (m.a ?? 1), m.glow ?? 1);
    if ((m.a ?? 1) > .99 && X > -g.p && X < k.W + g.p && Y > -g.p
      && Y < k.H + g.p) probe.lat.push([X, Y]);
  }
}
// distance of a lattice cell from the board's rim, in cells (0 = touching)
export const rim = (c) => c.R - 3;

// Square-ring 'dial': position of a ball shifted `s` notches along its
// ring R (perimeter of 8R notches), as lattice offsets.
export function ringPos(i, j, R, s) {
  let n;   // perimeter index of (i, j)
  if (j === -R) n = i + R; else if (i === R) n = 2 * R + j + R;
  else if (j === R) n = 4 * R + R - i; else n = 6 * R + R - j;
  let q = ((n + s) % (8 * R) + 8 * R) % (8 * R);
  const side = Math.floor(q / (2 * R)), o = q - side * 2 * R;
  if (side === 0) return [-R + o, -R];
  if (side === 1) return [R, -R + o];
  if (side === 2) return [R - o, R];
  return [-R, R - o];
}

// Soft dark shade behind the header text (logo, pair, move count) so the
// lattice never fights the words; v = 0..1 with the lattice.
export function shade(k, g, v) {
  if (v <= .003) return;
  const top = k.cy - k.size / 2;
  const cy = top * .5, rx = k.W * .62, ry = top * .62;
  g.save(); g.globalCompositeOperation = 'source-over';
  g.translate(k.W / 2, cy); g.scale(1, ry / rx);
  const gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
  gr.addColorStop(0, `rgba(0,0,0,${.86 * v})`);
  gr.addColorStop(.55, `rgba(0,0,0,${.75 * v})`);
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(-rx, -rx, 2 * rx, 2 * rx);
  g.restore(); g.globalCompositeOperation = 'lighter';
}

// ---- sounds (all quiet; gains <= .14)
export const sfx = {
  lock(s, o = LOCK) {
    o.st.forEach((t0, i) => s.tone(900 + 220 * i, o.t0 + t0, .06, .11,
      'triangle', .1));
    o.st.forEach((t0, i) => s.tone(1300 + 220 * i, o.t0 + t0 + o.dur, .05,
      .13, 'triangle', .1));
  },
  // the bolt drawing back: soft thump + short filtered clack
  unlatch(s, at, g = 1) {
    s.thump(at, .42 * g); s.noise(at, .1, 2600, 1100, .06 * g, 2.5);
    s.tone(659.25, at + .03, .09, .07 * g, 'triangle', .15);
  },
  chord(s, at, g = 1) {
    s.glass(783.99, at, 1, .13 * g); s.glass(1174.66, at + .05, 1, .11 * g);
    s.glass(1567.98, at + .1, 1, .07 * g);
  },
  sweep(s, at, g = 1) {
    for (let i = 0; i < 7; i++) s.glass(PENTA[i + 2], at + i * .08, .6,
      (.06 + .007 * i) * g, .35);
  },
  stars(s, at, n, step = .085) {
    for (let i = 0; i < n; i++) s.glass(PENTA[Math.min(10, Math.round(i * 10
      / (n - 1)))], at + i * step, .45, .06, .35);
  },
  // the grid arriving: a low pad and airy noise
  open(s, at, dur = 1.2) {
    s.pad(261.63, at, dur + .6, .06); s.pad(392, at + .1, dur + .5, .04);
    s.noise(at, dur, 300, 1500, .03, .7);
  },
  ticks(s, at, n, step, f0 = 1500) {
    for (let i = 0; i < n; i++) s.tone(f0 - i * 40, at + i * step, .04,
      .07 * (1 - i / (n + 2)), 'triangle', .08);
  },
};
export { mix, clamp, ease, hue, LIT, DARK, PENTA };
