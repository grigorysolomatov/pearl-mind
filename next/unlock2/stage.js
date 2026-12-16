// Access granted (unlock2): shared stage for every version (NN.html).
//
// A version page only calls play(cfg). The stage draws the level's
// closed neon door with the board as its lock (as in the neon game),
// makes the last move of 'Two = Three' itself (a half turn on the
// wheel), then runs the version's unlock sequence and loops.
//
//   play({
//     key: null | { label: 'ENTER', mode: 'arm' | 'always' | 'hold',
//                   press: .55 },       // on-screen key under the board
//     seq: [ [phase, opts], ... ],      // run in order after acceptance
//     door: { kind, dur, push, beyond },
//     lights: true,                     // door lights flip on accept
//   })
//
// Phases (each starts when the previous ends, opts.at shifts it):
//   ['trace',   { mode: 'trace'|'pulse', step, rise, hold }]
//                                        constellation: a quick trace
//                                        per component, or all at once
//                                        in one glow pulse
//   ['glow',    { dur }]                 lock lights up from the pivot
//   ['readout', { text, where: 'key'|'top'|'lock', ride,
//                 reveal: 'typed'|'fade'|'centre', col, hold }]
//                 ride: drawn ON the door, parts with its sections
//                 col: 'light' | 'rainbow' | 'cyan' | 'pink'
//   ['rings',   { dur }]                 (legacy; unused in unlock2)
//   ['vanish',  { style: 'shrink'|'drop'|'suck'|'rise'|'fade'|'pop',
//                 order: 'center'|'outer'|'rows'|'cols'|'dark-first',
//                 dur, stagger }]        the lock's balls disappear
//   ['door',    {}]                      the door opens (cfg.door)
// Door kinds (four sections): wedges { spread, twist, lag, seams:
//   'diag'|'axis' }, quarters (= wedges, axis seams), diamond (18's
//   opening: diamond frame, long travel). Legacy: iris, split, lift,
//   shutters, swing, vault, and doors2.js kinds.
// The door is black, set with a rainbow lattice of neon discs at the
// board's pitch (the 'Turning wheel' look); cfg.wave: 'grant'|'accept'
// picks when the lattice lights up, cfg.hue shifts the rainbow, cfg.tone
// transposes the sound.
//
// Modes: ?tile=1 silent loop (gallery), ?t=<s> frozen frame (seconds
// since the solve; negative = before it), ?bench=1 frame times.
// Hooks: window.cel = { replay, skip, time, total, beats, errs },
// window.perf().
//
// Performance (his phone lagged before): one 2D canvas, dpr cap 2
// (1.25 in tiles); every glow is a cached sprite or a layer made once
// per layout; no shadowBlur, no CSS filters, no per-frame gradients.

import { secondDoors } from './doors2.js?v=unlock20';
import { audio, PENTA } from './sfx.js';
import { LEVEL } from './level.js';
import { paletteFor } from './palette.js';

const Q = new URLSearchParams(location.search);
const TILE = Q.has('tile'), BENCH = Q.has('bench');
const FREEZE = Q.has('t') ? +Q.get('t') : null;
const errs = [];
addEventListener('error', (e) => errs.push(String(e.message)));
addEventListener('unhandledrejection', (e) => errs.push(String(e.reason)));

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

// Menu neons (pink title tube, cyan words, amber Settings) + accents.
const PINK = [1, .31, .85], CYAN = [.18, .9, 1], AMBER = [1, .74, .24],
  ACC = [.75, .4, 1];
const PAL = paletteFor(LEVEL.id), LIGHT = PAL.light, DARK = PAL.dark;
const LOCK_DUR = .42;
const ringStart = (R, d = LOCK_DUR) => (R - 1) * d * .62;

// ---- sprites: the game's disc recipe (bg.js look / visuals.disc)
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
    const v = [0, 1, 2].map((q) => 1 - Math.exp(-c[q] * e * 1.2));
    const a = Math.max(v[0], v[1], v[2], 1e-4);
    for (let q = 0; q < 3; q++) im.data[j + q] = 255 * v[q] / a;
    im.data[j + 3] = 255 * a;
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
const rgb = (c, lift = 0) => {
  const q = (v) => Math.round(255 * clamp(v * (1 - lift) + lift));
  return `rgb(${q(c[0])},${q(c[1])},${q(c[2])})`;
};
const mixc = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
const fr = (x) => x - Math.floor(x);
const hue = (h) => [0, 2 / 3, 1 / 3].map((q) =>
  clamp(Math.abs(fr(h + q) * 6 - 3) - 1));
// a vivid neon colour for rainbow hue h (quantized: sprites are cached)
const neon = (h) => hue(Math.round(fr(h) * 36) / 36).map((v) => .14 + .95 * v);
const css = (c, a = 1) => `rgba(${c.map((v) => Math.round(255 * clamp(v)))},${a})`;
// conic rainbow style (made once per layer, never per frame)
function rainbowStyle(x, a0 = 0) {
  const gr = x.createConicGradient(a0, k.cx, k.cy);
  for (let i = 0; i <= 12; i++) gr.addColorStop(i / 12, css(neon(i / 12
    + (cfg.hue || 0))));
  return gr;
}

// ---- neon tube: wide soft halo, body, bright core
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
// the same tube with a gradient style (layers only, never per frame)
function tubeS(g, path, style, a = 1, w = 3) {
  if (a <= .003) return;
  g.save(); g.globalCompositeOperation = 'lighter';
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.beginPath(); path(g);
  for (const [lw, al, st] of [[w * 7, .07, style], [w * 3, .2, style],
    [w * 1.15, .85, style], [w * .4, .55, '#fff']]) {
    g.globalAlpha = clamp(a * al); g.strokeStyle = st;
    g.lineWidth = lw; g.stroke();
  }
  g.restore();
}
// neon text in Tilt Neon, pre-rendered once to a small canvas;
// col is an [r,g,b] or 'rainbow'
function neonText(text, size, col, dpr) {
  const pad = size * .8, m = document.createElement('canvas').getContext('2d');
  m.font = `${size}px 'Tilt Neon'`;
  const w = m.measureText(text).width, cw = w + 2 * pad, ch = size + 2 * pad;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(cw * dpr); cv.height = Math.ceil(ch * dpr);
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  g.font = m.font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter';
  const x = cw / 2, y = ch / 2 + size * .04;
  let base, fill, edge;
  if (col === 'rainbow') {
    const gr = (lift) => { const q = g.createLinearGradient(pad, 0,
      pad + w, 0);
      for (let i = 0; i <= 6; i++) q.addColorStop(i / 6, rgb(neon(.92
        - i * .14), lift));
      return q; };
    base = gr(0); fill = gr(.35); edge = gr(.8);
  } else { base = rgb(col); fill = rgb(col, .3); edge = rgb(col, .8); }
  for (const [lw, al] of [[size * .42, .06], [size * .2, .16]]) {
    g.globalAlpha = al; g.strokeStyle = base; g.lineWidth = lw;
    g.strokeText(text, x, y);
  }
  g.globalAlpha = .95; g.fillStyle = fill; g.fillText(text, x, y);
  g.globalAlpha = .5; g.strokeStyle = edge;
  g.lineWidth = Math.max(.6, size * .025); g.strokeText(text, x, y);
  // prefix widths for the typed readout
  const pre = [];
  for (let i = 0; i <= text.length; i++) {
    pre.push(pad + m.measureText(text.slice(0, i)).width);
  }
  return { cv, w: cw, h: ch, pad, tw: w, pre };
}

// ---- board state: 'Two = Three', last move undone (a half turn)
const TGT = new Set(LEVEL.target.map(([r, c]) => (r + 3) * 7 + c + 3));
const LAST = LEVEL.solution[LEVEL.solution.length - 1];
const PR = LAST[0], PC = LAST[1];
const inBlock = (r, c) => Math.abs(r - PR) <= 1 && Math.abs(c - PC) <= 1;
const PRE = new Set();
for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
  const [sr, sc] = inBlock(r, c) ? [2 * PR - r, 2 * PC - c] : [r, c];
  if (TGT.has(sr * 7 + sc)) PRE.add(r * 7 + c);
}

// ---- state
let cfg, cv, g, k = {}, P = {}, L = {};      // config, canvas, layout,
let clock0 = 0, hold = null, snd = null, raf = 0, fired = 0, skipped = false;
const PX = new Float32Array(49), PY = new Float32Array(49),
  PS = new Float32Array(49), PH = new Float32Array(49),
  PA = new Float32Array(49);
let fadeIn = false;                          // loop seam fade only
const frames = [];

// ---- timeline
function components() {
  const pic = [...TGT].map((i) => ({ i, r: Math.floor(i / 7), c: i % 7 }));
  const adj = (a, b) => Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c))
    === 1;
  const seen = new Set(), comps = [];
  for (const s of pic.sort((a, b) => a.i - b.i)) {
    if (seen.has(s.i)) continue;
    const comp = [], st = [s]; seen.add(s.i);
    while (st.length) { const a = st.pop(); comp.push(a);
      for (const b of pic) if (!seen.has(b.i) && adj(a, b)) {
        seen.add(b.i); st.push(b); } }
    comps.push(comp);
  }
  // pen order inside each component; steps continue across components
  const at = new Map(), edges = [], lone = [];
  let n = 0;
  for (const comp of comps) {
    const start = comp.reduce((a, b) => (b.i < a.i ? b : a));
    at.set(start.i, n);
    if (comp.length === 1) { lone.push([start, n]); n++; continue; }
    const visit = (a) => {
      const nb = comp.filter((b) => !at.has(b.i) && adj(a, b)).sort(
        (p, q) => (Math.abs(p.r - a.r) + Math.abs(p.c - a.c))
          - (Math.abs(q.r - a.r) + Math.abs(q.c - a.c)));
      for (const b of nb) { if (at.has(b.i)) continue;
        n++; at.set(b.i, n); edges.push([a, b, n]); visit(b); }
    };
    visit(start); n++;
  }
  return { at, edges, lone, n };
}
const C = components();

function compile() {
  P = {};
  const K = cfg.key;
  P.idle0 = K && K.mode === 'always' ? -3.1 : -2.3;
  P.w0 = -1.3; P.m0 = -.95;                    // wheel grows, then turns
  if (K && K.mode === 'always') P.deny = -2.2;
  let t;
  if (K) {
    P.arm = .08;
    P.press = K.press ?? .6;
    P.acc = K.mode === 'hold' ? P.press + .7 : P.press + .1;
  } else P.acc = .12;
  t = P.acc;
  for (const [name, o0] of cfg.seq) {
    const o = { ...o0 }, ph = { o, t0: t + (o.at || 0) };
    if (name === 'trace') {
      o.mode ??= 'trace'; o.step ??= .075; o.hold ??= .2; o.rise ??= .4;
      ph.te = ph.t0 + (o.mode === 'pulse' ? o.rise : C.n * o.step);
      ph.t1 = ph.te + o.hold;
    } else if (name === 'glow') {
      ph.t1 = ph.t0 + (o.dur ?? .8);
    } else if (name === 'readout') {
      o.text ??= 'ACCESS GRANTED'; o.where ??= 'key';
      o.reveal ??= o.typed ? 'typed' : 'fade'; o.typed = o.reveal === 'typed';
      ph.tt = ph.t0 + (o.typed ? o.text.length * .045
        : o.reveal === 'centre' ? .5 : .35);
      ph.t1 = ph.tt + (o.hold ?? .35);
    } else if (name === 'rings') {
      o.dur ??= LOCK_DUR;
      ph.t1 = ph.t0 + ringStart(3, o.dur) + o.dur;
    } else if (name === 'vanish') {
      o.style ??= 'shrink'; o.order ??= 'center';
      o.dur ??= .34; o.stagger ??= .025;
      ph.t1 = ph.t0 + o.dur + o.stagger * rankMax(o.order);
    } else if (name === 'door') {
      ph.t1 = ph.t0 + (cfg.door.dur ?? 1.6);
    }
    P[name] = ph; t = ph.t1;
  }
  P.end = t + .45;
  P.loop = P.end + .7;
  if (!P.door) throw new Error('seq needs a door phase');
  if (!P.vanish) throw new Error('seq needs a vanish phase');
  // lock elements fade out under the door's first moments
  P.lockOut = P.door.t0;
  // the door's lattice lights up when access is granted
  P.wave = cfg.wave === 'accept' || !P.readout ? P.acc + .1 : P.readout.t0;
}
// constellation pulse: the whole picture glows up at once
function PULSE(t, tr) {
  const u = (t - tr.t0) / tr.o.rise;
  return .35 * ease.out(u) + .85 * ease.bell(clamp(u / 2.2));
}
function rank(i, order) {
  const r = Math.floor(i / 7), c = i % 7;
  const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
  switch (order) {
    case 'center': return ring;
    case 'outer': return 3 - ring;
    case 'rows': return r;
    case 'cols': return c;
    case 'dark-first': return TGT.has(i) ? 4 + ring : ring * .5;
    case 'spiral': return ring * 2 + ((Math.atan2(r - 3, c - 3) + Math.PI)
      / (2 * Math.PI)) * 1.5;
    default: return 0;
  }
}
function rankMax(order) {
  let m = 0; for (let i = 0; i < 49; i++) m = Math.max(m, rank(i, order));
  return m;
}

// ---- layout
function layout() {
  const tile = TILE;
  k.dpr = Math.min(devicePixelRatio || 1, tile ? 1.25 : 2);
  k.W = innerWidth; k.H = innerHeight;
  cv.width = Math.round(k.W * k.dpr); cv.height = Math.round(k.H * k.dpr);
  const c = k.cell = Math.min(k.W * .122, k.H * .057);
  k.cx = k.W / 2; k.cy = k.H * .47;
  k.bx = k.cx - 3 * c; k.by = k.cy - 3 * c;
  k.ky = k.cy + 4.15 * c;                   // key / readout slot
  k.ty = k.cy - 4.15 * c;                   // upper readout slot
  const h1 = document.getElementById('title');
  h1.style.fontSize = (.66 * c) + 'px';
  h1.style.top = (k.cy - 7.05 * c) + 'px';
  buildLayers();
}
const half = (m) => 3.5 * k.cell + (m - .4) * k.cell;
const VR = () => half(1.6) * 1.3 + k.cell * .55;   // vault door radius
// the lock's outer frame: rounded square, diamond or circle
const frameP = (kind, q) => (p) => {
  const { cx, cy, cell: c } = k;
  if (kind === 'circle') return p.arc(cx, cy, q * 1.1, 0, 7);
  if (kind === 'diamond') { const d = q * 1.32;
    p.moveTo(cx, cy - d); p.lineTo(cx + d, cy); p.lineTo(cx, cy + d);
    p.lineTo(cx - d, cy); p.closePath(); return; }
  p.roundRect(cx - q, cy - q, 2 * q, 2 * q, c * .92);
};
function layer(fn) {
  const c = document.createElement('canvas');
  c.width = cv.width; c.height = cv.height;
  const x = c.getContext('2d'); x.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
  fn(x); return c;
}
function leafShapes(kind) {
  const extra = secondDoors(kind, k);
  if (extra) return extra;
  const { W, H, cx, cy } = k, B = Math.hypot(W, H) * 1.2;
  const L = [];
  const tri = (a0, a1) => [[cx, cy], [cx + Math.cos(a0) * B,
    cy + Math.sin(a0) * B], [cx + Math.cos((a0 + a1) / 2) * B * 1.5,
    cy + Math.sin((a0 + a1) / 2) * B * 1.5], [cx + Math.cos(a1) * B,
    cy + Math.sin(a1) * B]];
  const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  if (kind === 'wedges' || kind === 'quarters' || kind === 'diamond') {
    // four sections part from the lock. seams 'diag': top/right/bottom/
    // left wedges (08 Quiet glow); 'axis': four quarters along a cross.
    const D = cfg.door, da = Math.PI / 2;
    const axis = (D.seams ?? (kind === 'quarters' ? 'axis' : 'diag'))
      === 'axis';
    const spread = D.spread ?? (kind === 'diamond' ? .8 : .5);
    const twist = D.twist ?? 0, lag = D.lag ?? 0;
    const order = D.order ?? [0, 1, 2, 3];
    for (let i = 0; i < 4; i++) {
      const mid = (axis ? -3 * Math.PI / 4 : -Math.PI / 2) + i * da;
      const ux = Math.cos(mid), uy = Math.sin(mid), w = order[i] * lag;
      L.push({ poly: tri(mid - da / 2, mid + da / 2), mv: (u) => {
        const v = lag ? seg(u, w, 1 - 3 * lag + w) : u;
        return { dx: ux * v * B * spread, dy: uy * v * B * spread,
          rot: twist * v * (i % 2 ? -1 : 1), ax: cx, ay: cy }; } });
    }
    for (let i = 0; i < 4; i++) {
      const a = (axis ? -3 * Math.PI / 4 : -Math.PI / 2) + (i + .5) * da;
      (L.seams ??= []).push([cx, cy, cx + Math.cos(a) * B, cy + Math.sin(a) * B]);
    }
  } else if (kind === 'iris') {
    const n = 8, da = 2 * Math.PI / n;
    for (let i = 0; i < n; i++) {
      const mid = -Math.PI / 2 + i * da, ux = Math.cos(mid), uy = Math.sin(mid);
      L.push({ poly: tri(mid - da / 2, mid + da / 2), mv: (u) => ({
        dx: ux * u * B * .5, dy: uy * u * B * .5,
        rot: kind === 'iris' ? u * .5 : 0, ax: cx, ay: cy }) });
    }
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (i + .5) * da;
      (L.seams ??= []).push([cx, cy, cx + Math.cos(a) * B, cy + Math.sin(a) * B]);
    }
  } else if (kind === 'split') {
    L.push({ poly: rect(-B, -B, cx, B), mv: (u) => ({ dx: -u * W * .62 }) });
    L.push({ poly: rect(cx, -B, B, B), mv: (u) => ({ dx: u * W * .62 }) });
    L.seams = [[cx, -B, cx, B]];
  } else if (kind === 'lift') {
    L.push({ poly: rect(-B, -B, B, B), mv: (u) => ({ dy: -u * H * 1.08 }) });
    L.seams = [];
  } else if (kind === 'shutters') {
    const n = 6, hh = H / n; L.seams = [];
    for (let i = 0; i < n; i++) {
      const y0 = i ? i * hh : -B, y1 = i < n - 1 ? (i + 1) * hh : B;
      const lead = (n - 1 - i) * .07;
      L.push({ poly: rect(-B, y0, B, y1), mv: (u) => ({
        dy: -((i + 1) * hh + 40) * seg(u, lead, lead + .62) }) });
      if (i) L.seams.push([-B, i * hh, B, i * hh]);
    }
  } else if (kind === 'swing') {
    L.push({ poly: rect(-B, -B, B, B), mv: (u) => ({ sx: 1 - .97 * u,
      ax: 0, ay: cy, dim: clamp(u) }) });
    L.seams = [];
  } else if (kind === 'vault') {
    // a round door in a still wall: turns a quarter, then rolls aside
    const r = VR(), pts = [];
    for (let i = 0; i < 48; i++) pts.push([cx + Math.cos(i * Math.PI / 24)
      * r, cy + Math.sin(i * Math.PI / 24) * r]);
    L.push({ poly: pts, mv: (u) => ({
      rot: -Math.PI / 2 * seg(u, 0, .42), ax: cx, ay: cy,
      dx: seg(u, .48, 1) * (W / 2 + r + 30) }) });
    L.seams = [];
  }
  return L;
}
function polyPath(x, poly) {
  x.beginPath(); x.moveTo(...poly[0]);
  for (const p of poly.slice(1)) x.lineTo(...p); x.closePath();
}
function inPoly(p, poly) {
  let ins = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < (xj - xi) * (p[1] - yi)
      / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
function buildLayers() {
  const { W, H, cx, cy, cell: c } = k, kind = cfg.door.kind;
  const vault = kind === 'vault';
  const shapes = leafShapes(kind);
  // the whole closed door, once: black, a soft region in the level's
  // dark colour, a rainbow lattice of neon discs at the board's pitch
  // (the 'Turning wheel' look), rainbow tube frames round the lock
  const frame = cfg.door.frame ?? (kind === 'diamond' ? 'diamond' : 'square');
  const lattice = (x, a, sz) => {
    x.save(); x.globalCompositeOperation = 'lighter';
    const nx = Math.ceil(W / c / 2) + 1, ny = Math.ceil(H / c / 2) + 1;
    for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) {
      if (insideFrame(i, j)) continue;
      const px = cx + i * c, py = cy + j * c;
      const h = (cfg.hue || 0) + (px + py) / (W + H) * .9;
      x.globalAlpha = a;
      x.drawImage(sprite(neon(h)), px - 1.45 * c * sz, py - 1.45 * c * sz,
        2.9 * c * sz, 2.9 * c * sz);
    }
    x.restore();
  };
  // lattice discs stay clear of the lock's frame
  const insideFrame = (i, j) => frame === 'diamond'
    ? Math.abs(i) + Math.abs(j) <= 6 || Math.max(Math.abs(i), Math.abs(j)) < 4
    : frame === 'circle' ? Math.hypot(i, j) < 5.6
      : Math.max(Math.abs(i), Math.abs(j)) < 5;
  const base = layer((x) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    const R = Math.hypot(W, H) * .55;
    const gr = x.createRadialGradient(cx, cy, 7 * c * .4, cx, cy, R);
    const d8 = DARK.map((v) => Math.round(255 * clamp(v * .9)));
    gr.addColorStop(0, `rgba(${d8},.4)`);
    gr.addColorStop(.5, `rgba(${d8},.12)`);
    gr.addColorStop(1, `rgba(${d8},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    if (!vault) lattice(x, .3, .62);
    const s = half(.55);
    tubeS(x, (p) => p.roundRect(cx - s, cy - s, 2 * s, 2 * s, c * .45),
      rainbowStyle(x), .45, 2.2);
    if (vault) {
      const r1 = half(1.6) * 1.12, r2 = VR() - 7;
      tube(x, (p) => p.arc(cx, cy, r1, 0, 7), PINK, .55, 3.2);
      tube(x, (p) => p.arc(cx, cy, r2, 0, 7), AMBER, .4, 2.2);
    } else {
      const q1 = half(1.6);
      tubeS(x, frameP(frame, q1), rainbowStyle(x, -.6), .6, 3.4);
    }
  });
  // the lattice lights up live (about 200 sprites a frame): each disc
  // knows its leaf, its hue and its distance from the lock
  L.dots = [];
  if (!vault) {
    const nx = Math.ceil(W / c / 2) + 1, ny = Math.ceil(H / c / 2) + 1;
    for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) {
      const rr = Math.max(Math.abs(i), Math.abs(j));
      if (insideFrame(i, j)) continue;
      const x0 = cx + i * c, y0 = cy + j * c;
      L.dots.push({ x: x0, y: y0, d: Math.hypot(i, j), rr,
        img: sprite(neon((cfg.hue || 0) + (x0 + y0) / (W + H) * .9)) });
    }
  }
  L.wall = vault ? layer((x) => {
    x.drawImage(base, 0, 0, W, H);
    x.globalCompositeOperation = 'destination-out';
    x.beginPath(); x.arc(cx, cy, VR(), 0, 7); x.fill();
    x.globalCompositeOperation = 'source-over';
    tube(x, (p) => p.arc(cx, cy, VR() + 4, 0, 7), CYAN, .45, 2.2);
  }) : null;
  const sIn = half(.6) * 1.0 + 6;
  L.leaves = shapes.map((sh) => {
    const cxl = sh.poly.reduce((a, p) => a + p[0], 0) / sh.poly.length,
      cyl = sh.poly.reduce((a, p) => a + p[1], 0) / sh.poly.length;
    return { ...sh, img: layer((x) => {
      polyPath(x, sh.poly); x.clip();
      x.drawImage(base, 0, 0, W, H);
      // seams: cyan tubes inset into this leaf, outside the lock housing
      x.beginPath(); x.rect(-1e4, -1e4, 2e4, 2e4);
      x.roundRect(cx - sIn, cy - sIn, 2 * sIn, 2 * sIn, c * .6);
      x.clip('evenodd');
      for (const [ax, ay, bx, by] of shapes.seams || []) {
        let nx = -(by - ay), ny = bx - ax; const nl = Math.hypot(nx, ny);
        nx /= nl; ny /= nl;
        if (shapes.doubleSeams) {
          // Bounded leaves: clipping, not a distant midpoint probe,
          // decides which half of a seam belongs to this leaf.
          for (const o of [-9, 9]) tubeS(x, (p) => {
            p.moveTo(ax + nx * o, ay + ny * o);
            p.lineTo(bx + nx * o, by + ny * o);
          }, rainbowStyle(x), .55, 2.4);
          continue;
        }
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        // only seams that border this leaf
        const side = (cxl - ax) * nx + (cyl - ay) * ny;
        const probe = [mx + nx * Math.sign(side) * 3,
          my + ny * Math.sign(side) * 3];
        const near = [cx + (bx - ax) / Math.hypot(bx - ax, by - ay) * sIn * 1.6
          + nx * Math.sign(side) * 3,
          cy + (by - ay) / Math.hypot(bx - ax, by - ay) * sIn * 1.6
          + ny * Math.sign(side) * 3];
        if (!inPoly(probe, sh.poly) && !inPoly(near, sh.poly)) continue;
        const o = Math.sign(side) * 7;
        tubeS(x, (p) => { p.moveTo(ax + nx * o, ay + ny * o);
          p.lineTo(bx + nx * o, by + ny * o); }, rainbowStyle(x), .6, 2.4);
      }
    }) };
  });
  // door lights: discs on the four axes (eight on the vault rim)
  L.lights = [];
  if (cfg.lights !== true && !vault) { /* lattice wave replaces bolts */ }
  else if (vault) {
    const r = (half(1.6) * 1.12 + VR() - 7) / 2;
    for (let i = 0; i < 8; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 4;
      L.lights.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, i });
    }
  } else if (cfg.lights === true) {
    for (let w = 0; w < 4; w++) {
      const ux = [0, 1, 0, -1][w], uy = [-1, 0, 1, 0][w];
      for (let i = 0; i < 3; i++) {
        const r = half(1.85) + c * (.95 + .8 * i);
        L.lights.push({ x: cx + ux * r, y: cy + uy * r, i });
      }
    }
  }
  for (const l of [...L.lights, ...L.dots]) {
    l.leaf = L.leaves.findIndex((lf) => inPoly([l.x, l.y], lf.poly));
  }
  // A bolt must belong to actual painted door material. Off-canvas
  // bolts otherwise drift into the opening on an unrelated leaf.
  L.lights = L.lights.filter(l => l.leaf >= 0 && l.x >= 0
    && l.x <= W && l.y >= 0 && l.y <= H);
  // light beyond the door ('access'), once
  L.beyond = layer((x) => {
    const R = Math.max(W, H) * .7;
    const gr = x.createRadialGradient(cx, cy, 0, cx, cy, R);
    const l8 = LIGHT.map((v) => Math.round(255 * clamp(v * .55)));
    gr.addColorStop(0, `rgba(${l8},.55)`);
    gr.addColorStop(.35, `rgba(${l8},.16)`);
    gr.addColorStop(1, `rgba(${l8},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
  });
  // header: soft dark oval and the start -> target pair
  L.hdr = layer((x) => {
    const ty = cy - 6.45 * c, rx = W * .52, ry = 1.9 * c;
    x.save(); x.translate(cx, ty); x.scale(1, ry / rx);
    const gr = x.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, 'rgba(0,0,0,.97)'); gr.addColorStop(.6, 'rgba(0,0,0,.9)');
    gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(-rx, -rx, 2 * rx, 2 * rx); x.restore();
    const px = 1.3 * c, py = cy - 5.75 * c;
    const thumb = (set, x0) => {
      x.fillStyle = '#000'; x.fillRect(x0, py - px / 2, px, px);
      const cc = px / 7.5, off = (px - 6 * cc) / 2;
      x.save(); x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 49; i++) {
        const im = sprite(set.has(i) ? LIGHT : DARK);
        x.drawImage(im, x0 + off + (i % 7) * cc - 1.45 * cc,
          py - px / 2 + off + Math.floor(i / 7) * cc - 1.45 * cc,
          2.9 * cc, 2.9 * cc);
      }
      x.restore();
    };
    thumb(PRE_START, cx - px * 1.6); thumb(TGT, cx + px * .6);
    tube(x, (p) => { p.moveTo(cx - px * .42, py); p.lineTo(cx + px * .38, py);
      p.moveTo(cx + px * .2, py - px * .14); p.lineTo(cx + px * .4, py);
      p.lineTo(cx + px * .2, py + px * .14); }, CYAN, .5, 1.4);
  });
  // key and readout text
  const K = cfg.key;
  if (K) {
    L.key = { w: 3.1 * c, h: .74 * c,
      dim: neonText(K.label, .42 * c, CYAN, k.dpr),
      lit: neonText(K.label, .42 * c, K.lit === 'rainbow' ? 'rainbow'
        : LIGHT, k.dpr),
      no: neonText(K.label, .42 * c, PINK, k.dpr) };
  }
  if (P.readout) {
    const o = P.readout.o;
    const cols = { light: LIGHT, rainbow: 'rainbow', cyan: CYAN, pink: PINK };
    L.read = neonText(o.text, (o.size ?? (o.where === 'lock' ? .62 : .46))
      * c, cols[o.col ?? 'light'] ?? LIGHT, k.dpr);
  }
  for (const col of [LIGHT, DARK, PINK, ACC, AMBER, CYAN]) {
    sprite(col, 'halo'); sprite(col, 'disc'); }
  L.rainbow = rainbowStyle(g);           // housing glow, made once
  L.ms = [];
}
const PRE_START = new Set(LEVEL.start.map(([r, c]) => (r + 3) * 7 + c + 3));

// ---- sound and haptics, as a list of beats
function beats() {
  const ev = [], snd = (t, f) => ev.push({ t, f }),
    hap = (t, ms) => ev.push({ t, h: ms });
  // the last move: wheel, servo turn, landing click
  snd(P.w0, (s, a) => s.tone(520, a, .12, .02, 'sine', .1, 1.5));
  snd(P.m0, (s, a) => s.noise(a, .9, 700, 1400, .014, 2));
  snd(0, (s, a) => { s.tone(1600, a, .03, .06, 'triangle', .05);
    s.thump(a, .1); });
  hap(0, 10);
  const K = cfg.key;
  if (P.deny != null) {
    snd(P.deny, (s, a) => { s.tone(1500, a, .03, .05, 'triangle', .05);
      s.tone(330, a + .05, .2, .045, 'sine', .15);
      s.tone(262, a + .24, .32, .045, 'sine', .15); });
    hap(P.deny, 8); hap(P.deny + .24, 8);
  }
  if (K) {
    snd(P.arm, (s, a) => { s.glass(659.25, a, .5, .03);
      s.glass(987.77, a + .09, .6, .03); });
    snd(P.press, (s, a) => { s.tone(1500, a, .03, .06, 'triangle', .05);
      s.thump(a, .14); });
    hap(P.press, 12);
    if (K.mode === 'hold') snd(P.press, (s, a) =>
      s.tone(330, a, .7, .025, 'sine', .1, 2));
  }
  // code accepted: a soft two-note glass chord
  snd(P.acc, (s, a) => { s.glass(1046.5, a, 1.1, .05);
    s.glass(1567.98, a + .06, 1.2, .04); });
  hap(P.acc, 16);
  const tr = P.trace;
  if (tr && tr.o.mode === 'pulse') {
    // the whole picture glows at once: one soft chord, one haptic
    snd(tr.t0, (s, a) => { s.pad(392, a, 1.4, .045); s.pad(587.33, a + .04,
      1.3, .035); s.glass(1174.66, a + .12, 1, .03);
      s.glass(1567.98, a + .2, 1.1, .022); });
    hap(tr.t0, 14);
  } else if (tr) {
    for (let i = 0; i < C.n; i++) {
      const note = PENTA[Math.min(10, Math.round(i * 10 / Math.max(1,
        C.n - 1)))];
      snd(tr.t0 + i * tr.o.step, (s, a) => s.glass(note, a, .45, .035, .35));
      if (i % 2 === 0) hap(tr.t0 + i * tr.o.step, 5);
    }
  }
  const gl = P.glow;
  if (gl) snd(gl.t0, (s, a) => { s.pad(523.25, a, 1.2, .05);
    s.pad(783.99, a + .1, 1.1, .04); s.glass(1318.51, a + .2, .9, .03); });
  const rd = P.readout;
  if (rd) {
    if (rd.o.typed) for (let i = 0; i < rd.o.text.length; i++) {
      if (rd.o.text[i] !== ' ') snd(rd.t0 + i * .045, (s, a) =>
        s.tone(2400 + 40 * (i % 3), a, .018, .025, 'triangle', .05));
    }
    snd(rd.tt, (s, a) => s.glass(1567.98, a, .9, .04));
    if (rd.o.reveal !== 'typed') hap(rd.t0, 10);
  }
  // the door's lattice lights up: a quiet rising sparkle of glass notes
  if (L.dots && L.dots.length) {
    const sp = cfg.waveSpeed ?? 9;
    for (let i = 0; i < 5; i++) snd(P.wave + i * .55 / sp * 2.2, (s, a) =>
      s.glass(PENTA[5 + i] * (cfg.tone || 1), a, .7, .018, .45));
  }
  const rg = P.rings;
  if (rg) for (let R = 1; R <= 3; R++) {
    const t0 = rg.t0 + ringStart(R, rg.o.dur);
    snd(t0, (s, a) => s.tone(900 + 220 * R, a, .05, .06, 'triangle', .1));
    snd(t0 + rg.o.dur, (s, a) => s.tone(1300 + 220 * R, a, .05, .07,
      'triangle', .1));
    hap(t0 + rg.o.dur, 8);
  }
  const vn = P.vanish;
  // bolts retract: a latch click, then a quiet falling shimmer
  snd(vn.t0, (s, a) => { s.tone(1900, a, .035, .07, 'triangle', .05);
    s.thump(a + .01, .2);
    s.noise(a + .03, vn.t1 - vn.t0 + .2, 4200, 900, .02, 1.5); });
  hap(vn.t0, 14);
  if (vn.o.style === 'drop') for (let i = 0; i < 3; i++)
    snd(vn.t0 + .12 + i * (vn.t1 - vn.t0) / 3, (s, a) => s.thump(a, .12));
  const dr = P.door, dd = dr.t1 - dr.t0;
  snd(dr.t0, (s, a) => s.noise(a, .75, 5200, 1800, .05, .7));   // air
  snd(dr.t0 + dd * .25, (s, a) => { s.tone(130, a, dd * .7, .028,
    'triangle', .1, 1.35); s.noise(a, dd * .7, 600, 900, .016, 3); });
  snd(dr.t1 - .05, (s, a) => s.thump(a, .12));
  hap(dr.t0, 18); hap(dr.t1 - .05, 10);
  if (cfg.heist) {
    // design/heist-sound: one synthesized heist cue replaces every sound
    // from the key lighting up on (haptics stay)
    const H = cfg.heist, kept = ev.filter((e) => !e.f || e.t < (P.arm
      ?? P.acc) - .01);
    ev.length = 0; ev.push(...kept);
    if (P.arm != null) snd(P.arm, (s, a) => H.arm(s.ac, s.bus, s.t0 + a));
    snd(P.press ?? P.acc, (s, a) => H.cue(s.ac, s.bus, s.t0 + a, P, C.n));
  }
  return ev.sort((a, b) => a.t - b.t);
}
let EV = [];
const vibrate = (p) => {
  const act = navigator.userActivation;
  if (TILE || !navigator.vibrate || (act && !act.hasBeenActive)) return;
  try { navigator.vibrate(p); } catch (_) { /* not allowed */ }
};

// ---- drawing helpers
function spr(x, y, cell, img, a = 1) {
  // every argument finite, or the ball silently disappears
  if (!(a > .003) || !(cell > .2) || !Number.isFinite(x + y)) return;
  g.globalAlpha = a > 1 ? 1 : a;
  g.drawImage(img, x - 1.45 * cell, y - 1.45 * cell, 2.9 * cell, 2.9 * cell);
  g.globalAlpha = 1;
}
function blitT(img, a, m, push) {
  if (a <= .003) return;
  const { dpr, cx, cy } = k;
  g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (push !== 1) { g.translate(cx, cy); g.scale(push, push);
    g.translate(-cx, -cy); }
  g.translate(m.dx || 0, m.dy || 0);
  if (m.rot || m.sx != null) {
    g.translate(m.ax, m.ay); if (m.rot) g.rotate(m.rot);
    if (m.sx != null) g.scale(m.sx, 1); g.translate(-m.ax, -m.ay);
  }
  g.globalAlpha = clamp(a); g.drawImage(img, 0, 0, k.W, k.H);
  g.restore();
}
const phaseU = (ph, t) => ph ? clamp((t - ph.t0) / (ph.t1 - ph.t0)) : 0;

// door motion: u (0..1) after a short unseal beat
function doorU(t) {
  const o = phaseU(P.door, t);
  return { o, u: seg(o, .12, 1, ease.inOut), anti: ease.bell(seg(o, 0, .2,
    (x) => x)) };
}
function drawDoor(t) {
  const { o, u, anti } = doorU(t);
  const push = 1 + (cfg.door.push || 0) * ease.inOut(o);
  const bright = .5 + .5 * ease.out((t - P.acc + .2) / .6);
  // light beyond
  if (cfg.door.beyond !== false && o > 0) blitT(L.beyond,
    ease.sine(o) * (cfg.door.beyond ?? 1), {}, push);
  const lit = L.lights;
  if (L.wall) blitT(L.wall, bright, {}, push);
  L.leaves.forEach((lf, li) => {
    const m = lf.mv(u - .012 * anti);
    L.ms[li] = m; L.push = push;
    blitT(lf.img, bright, m, push);
    // lights on this leaf: amber while locked, level light once accepted
    g.save(); g.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
    if (push !== 1) { g.translate(k.cx, k.cy); g.scale(push, push);
      g.translate(-k.cx, -k.cy); }
    g.translate(m.dx || 0, m.dy || 0);
    if (m.rot || m.sx != null) { g.translate(m.ax, m.ay);
      if (m.rot) g.rotate(m.rot); if (m.sx != null) g.scale(m.sx, 1);
      g.translate(-m.ax, -m.ay); }
    g.globalCompositeOperation = 'lighter';
    const c = k.cell;
    for (const l of lit) {
      if (l.leaf !== li) continue;
      const on = cfg.lights === false ? 0 : clamp((t - P.vanish.t0
        - l.i * .12) / .22);
      spr(l.x, l.y, c * .42, sprite(AMBER), .55 * bright * (1 - on));
      spr(l.x, l.y, c * .42, sprite(LIGHT), bright * on);
      if (on > 0 && on < 1) spr(l.x, l.y, c * .6, sprite(LIGHT, 'halo'),
        .7 * ease.bell(on));
    }
    // access granted: a wave of light runs out through the lattice,
    // then the discs stay lit while the sections part
    const wv = t - P.wave;
    if (wv > -.05) {
      const sz = c * .74, sp = cfg.waveSpeed ?? 9;
      for (const d of L.dots) {
        if (d.leaf !== li) continue;
        const u = wv - (d.d - 4) / sp;
        if (u <= 0) continue;
        const a = (.42 * ease.out(u / .25) + .55 * ease.bell(u / .5)) * bright;
        spr(d.x, d.y, sz * (1 + .12 * ease.bell(u / .5)), d.img, a);
      }
    }
    if (m.dim) { g.globalCompositeOperation = 'source-over';
      g.fillStyle = '#000'; g.globalAlpha = .7 * m.dim;
      polyPath(g, lf.poly); g.fill(); g.globalAlpha = 1; }
    g.restore();
  });
}
// a readout that rides on the door: drawn over the lock, split by the
// sections' seams and carried away with them
function drawRide(t) {
  const rd = P.readout;
  if (!rd || !rd.o.ride || t < rd.t0) return;
  const y = rd.o.where === 'top' ? k.ty : rd.o.where === 'key' ? k.ky : k.cy;
  const T = L.read, a = ease.sine((t - rd.t0) / .25), rev = revealU(t);
  const fade = 1 - seg(phaseU(P.door, t), .55, 1, ease.sine);
  L.leaves.forEach((lf, li) => {
    const m = L.ms[li] || {};
    g.save(); g.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
    if (L.push !== 1) { g.translate(k.cx, k.cy); g.scale(L.push, L.push);
      g.translate(-k.cx, -k.cy); }
    g.translate(m.dx || 0, m.dy || 0);
    if (m.rot || m.sx != null) { g.translate(m.ax, m.ay);
      if (m.rot) g.rotate(m.rot); if (m.sx != null) g.scale(m.sx, 1);
      g.translate(-m.ax, -m.ay); }
    // the words split down the middle: each half leaves with the
    // section that moves left or right (no glyph crumbs on the others)
    const e = lf.mv(1), ex = e.dx || 0, ey = e.dy || 0;
    if (Math.abs(ex) < 1) { g.restore(); return; }
    const sy = Math.abs(ey) < 1 ? 0 : Math.sign(ey);   // quarters: by row too
    g.beginPath(); g.rect(ex < 0 ? 0 : k.cx, sy > 0 ? k.cy : 0, k.cx,
      sy ? k.cy : k.H);
    g.clip();
    if (rev < 1) { const cw = revealW(T, rev);
      g.beginPath(); g.rect(k.cx - T.w / 2 + (rd.o.reveal === 'centre'
        ? (T.w - cw) / 2 : 0), y - T.h / 2, cw, T.h); g.clip(); }
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = clamp(a * fade);
    g.drawImage(T.cv, k.cx - T.w / 2, y - T.h / 2, T.w, T.h);
    g.restore();
  });
}
function lockFade(t) { return 1 - ease.sine((t - P.lockOut) / .3); }

function drawHousingGlow(t) {
  // the lock's housing lights up: glow phase, or a soft beat on accept
  const c = k.cell, s = half(.55), out = lockFade(t);
  let a = 0, col = LIGHT;
  if (P.glow) a = .95 * ease.out((t - P.glow.t0) / .45) * (1 - .45
    * seg(t, P.glow.t1, P.glow.t1 + .4));
  else if (t > P.acc) a = .7 * ease.bell((t - P.acc) / .7);
  if (P.deny != null && t > P.deny && t < P.deny + .8) {
    a = Math.max(a, .45 * ease.bell((t - P.deny) / .8)); col = PINK; }
  a *= out;
  const path = (p) => p.roundRect(k.cx - s, k.cy - s, 2 * s, 2 * s, c * .45);
  if (a > .01) { if (col === LIGHT && cfg.glowCol !== 'light')
      tubeS(g, path, L.rainbow, a, 2.6);
    else tube(g, path, col, a, 2.6); }
}
function ballState(t) {
  const { cell: c, cx, cy } = k;
  const tw = clamp((t - P.m0) / -P.m0);
  const phi = Math.PI * ease.inOut(tw);
  const rg = P.rings, vn = P.vanish, gl = P.glow, tr = P.trace;
  const swell = tr ? .7 * ease.bell((t - tr.te + .05) / .9) : 0;
  for (let i = 0; i < 49; i++) {
    const r = Math.floor(i / 7), cc = i % 7;
    let x = cc - 3, y = r - 3, sc = 1, h = 0;
    PA[i] = 1;
    if (t < 0 && inBlock(r, cc)) {
      const ox = cc - PC, oy = r - PR, ca = Math.cos(phi), sa = Math.sin(phi);
      x = PC - 3 + ox * ca - oy * sa; y = PR - 3 + ox * sa + oy * ca;
    }
    // lock rings turn a full turn, one after another
    const R = Math.max(Math.abs(r - 3), Math.abs(cc - 3));
    if (rg && R && t > rg.t0) {
      const u = clamp((t - rg.t0 - ringStart(R, rg.o.dur)) / rg.o.dur);
      if (u < 1) {
        const a = (R % 2 ? 1 : -1) * 6.2832 * ease.inOut(u);
        const ca = Math.cos(a), sa = Math.sin(a), x0 = x, y0 = y;
        x = x0 * ca - y0 * sa; y = x0 * sa + y0 * ca;
        sc *= 1 - .08 * Math.sin(Math.PI * u);
      }
    }
    const lit = t < 0 ? PRE.has(i) : TGT.has(i);
    // Before the last move lands, lit balls are the PRE picture; balls
    // outside the target have no trace step (C.at), which used to give
    // NaN sizes and invisible balls until t = 0. Guard it.
    if (lit && tr && C.at.has(i)) {
      if (tr.o.mode === 'pulse') {
        h = PULSE(t, tr);
      } else {
        const d = (t - tr.t0 - C.at.get(i) * tr.o.step) / .12;
        h = Math.exp(-d * d) + swell;
      }
    }
    if (lit && gl) {
      const dist = Math.hypot(cc - PC, r - PR);
      h = Math.max(h, .9 * ease.bell((t - gl.t0 - dist * .07) / .55)
        + .25 * seg(t, gl.t0, gl.t0 + .4) * (1 - seg(t, vn.t0, vn.t0 + .2)));
    }
    if (lit && !tr && !gl && t > P.acc) h = .6 * ease.bell((t - P.acc) / .6);
    // vanish
    const o = vn.o, s0 = vn.t0 + o.stagger * rank(i, o.order);
    const u = clamp((t - s0) / o.dur);
    if (u > 0) {
      const e = ease.in(u);
      if (o.style === 'drop') { y += .9 * u * u; sc *= 1 - e; }
      else if (o.style === 'rise') { y -= .45 * ease.out(u); sc *= 1 - e; }
      else if (o.style === 'suck') {
        const a = 1.4 * e, ca = Math.cos(a), sa = Math.sin(a), f = 1 - e;
        const x0 = x * f, y0 = y * f;
        x = x0 * ca - y0 * sa; y = x0 * sa + y0 * ca;
        sc *= 1 - ease.in(clamp(u * 1.1));
      } else if (o.style === 'fade') { PA[i] = 1 - ease.sine(u); }
      else if (o.style === 'pop') {
        sc *= u < .35 ? 1 + .25 * ease.out(u / .35)
          : 1.25 * (1 - ease.in((u - .35) / .65));
      } else sc *= 1 - e;
      h *= 1 - u;
    }
    if (PA[i] < .01) sc = 0;
    PX[i] = cx + x * c; PY[i] = cy + y * c; PS[i] = sc; PH[i] = h;
  }
}
function drawBalls(t) {
  const c = k.cell, dl = sprite(LIGHT), dk = sprite(DARK);
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 49; i++) {
    if (PS[i] <= .01) continue;
    const lit = t < 0 ? PRE.has(i) : TGT.has(i);
    spr(PX[i], PY[i], c * PS[i] * (lit ? 1 + .1 * PH[i] : 1),
      lit ? dl : dk, PA[i]);
    if (PH[i] > .01) spr(PX[i], PY[i], c * PS[i], sprite(LIGHT, 'halo'),
      .5 * PH[i] * PA[i]);
  }
  g.globalCompositeOperation = 'source-over';
}
function drawTrace(t) {
  const tr = P.trace; if (!tr || t < tr.t0) return;
  const fade = 1 - seg(t, tr.t1 - .05, tr.t1 + .3, ease.sine);
  if (fade <= .003) return;
  const bright = fade * (1 + .5 * ease.bell((t - tr.te + .05) / .9));
  g.save(); g.lineCap = 'round'; g.globalCompositeOperation = 'lighter';
  const step = tr.o.step;
  for (let pass = 0; pass < 2; pass++) {
    g.beginPath();
    for (const [a, b, n] of C.edges) {
      const u = clamp((t - tr.t0 - (n - 1) * step) / step);
      if (u <= 0) continue;
      // ends follow the balls (they shrink in place or move)
      const ax = PX[a.i], ay = PY[a.i], bx = PX[b.i], by = PY[b.i];
      g.moveTo(ax, ay); g.lineTo(ax + (bx - ax) * u, ay + (by - ay) * u);
    }
    for (const [b, n] of C.lone) {
      const u = clamp((t - tr.t0 - n * step) / step);
      if (u > 0) { g.moveTo(PX[b.i] + .5 * k.cell * PS[b.i], PY[b.i]);
        g.arc(PX[b.i], PY[b.i], .5 * k.cell * PS[b.i], 0, 6.2832 * u); }
    }
    if (pass === 0) { g.lineWidth = 9; g.strokeStyle = 'rgb(255,90,210)';
      g.globalAlpha = clamp(.16 * bright); }
    else { g.lineWidth = 2.6; g.strokeStyle = 'rgb(255,190,240)';
      g.globalAlpha = clamp(.95 * bright); }
    g.stroke();
  }
  g.restore();
}
function drawWheel(t) {
  if (t < P.w0 || t > .4) return;
  const grow = t < 0 ? ease.out((t - P.w0) / .48) : 1 - ease.out(t / .38);
  if (grow <= .01) return;
  const x = k.cx + (PC - 3) * k.cell, y = k.cy + (PR - 3) * k.cell;
  tube(g, (p) => p.arc(x, y, 1.6 * k.cell * grow, 0, 6.2832), CYAN, .75, 2);
  tube(g, (p) => p.arc(x, y, .42 * k.cell * grow, 0, 6.2832), CYAN, .6, 1.6);
}
function textAt(T, x, y, a, reveal = 1) {
  if (a <= .003) return;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = clamp(a);
  g.globalCompositeOperation = 'lighter';
  const d = k.dpr, w = T.w * d, h = T.h * d;
  const x0 = Math.round((x - T.w / 2) * d), y0 = Math.round((y - T.h / 2) * d);
  if (reveal < 1) {
    const cw = revealW(T, reveal) * d;
    const ox = P.readout.o.reveal === 'centre' ? (w - cw) / 2 : 0;
    g.beginPath(); g.rect(x0 + ox, y0, cw, h); g.clip();
  }
  g.drawImage(T.cv, x0, y0, w, h); g.restore();
}
function drawKey(t) {
  const K = cfg.key; if (!K) return;
  const out = lockFade(t);
  const rd = P.readout, onKey = rd && rd.o.where === 'key' && !rd.o.ride;
  const swap = onKey ? ease.sine((t - rd.t0) / .3) : 0;
  const c = k.cell, KL = L.key;
  // states: dim until correct, armed when correct, pressed, accepted
  const armed = t < 0 ? 0 : ease.out(t / .35);
  let col = mixc(CYAN, LIGHT, armed), a = (.35 + .55 * armed) * out;
  let dx = 0, sc = 1;
  if (P.deny != null && t > P.deny && t < P.deny + .7) {
    const u = (t - P.deny) / .7;
    dx = Math.sin(u * 6 * Math.PI) * 4 * (1 - u);
    col = mixc(col, PINK, ease.bell(u)); }
  if (t > P.press - .1 && t < P.press + .3)
    sc = 1 - .07 * ease.bell((t - P.press + .1) / .4);
  if (P.deny != null && t > P.deny - .1 && t < P.deny + .3)
    sc = 1 - .07 * ease.bell((t - P.deny + .1) / .4);
  const w = KL.w * (1 + swap * .55) * sc, h = KL.h * sc;
  const x = k.cx + dx, y = k.ky;
  g.fillStyle = '#000'; g.globalAlpha = out;
  g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2); g.fill();
  g.globalAlpha = 1;
  // hold: the pill fills from the left while the key is held
  if (K.mode === 'hold' && t > P.press) {
    const f = ease.inOut((t - P.press) / (P.acc - P.press));
    g.save(); g.beginPath(); g.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
    g.clip(); g.globalCompositeOperation = 'lighter';
    g.globalAlpha = .28 * out * (1 - swap);
    g.fillStyle = rgb(LIGHT); g.fillRect(x - w / 2, y - h / 2, w * f, h);
    g.restore();
  }
  tube(g, (p) => p.roundRect(x - w / 2, y - h / 2, w, h, h / 2), col, a,
    2);
  const denyU = P.deny != null ? ease.bell((t - P.deny) / .7) : 0;
  textAt(KL.dim, x, y, out * (1 - armed) * (1 - denyU) * (1 - swap));
  textAt(KL.no, x, y, out * denyU * (1 - swap));
  textAt(KL.lit, x, y, out * armed * (1 - swap));
  if (onKey) drawReadoutText(t, x, y, out);
}
function revealU(t) {
  const rd = P.readout;
  return rd.o.reveal === 'fade' ? 1 : clamp((t - rd.t0) / (rd.tt - rd.t0));
}
// visible width of the text box for a reveal fraction
function revealW(T, rev) {
  if (P.readout.o.reveal === 'centre') return T.w * ease.out(rev);
  const n = T.pre.length - 1;
  return T.pre[Math.floor(rev * n)] + 1;
}
function drawReadoutText(t, x, y, out) {
  const rd = P.readout;
  const a = ease.sine((t - rd.t0) / .25) * out;
  textAt(L.read, x, y, a, revealU(t));
}
function drawReadout(t) {
  const rd = P.readout; if (!rd || rd.o.ride || rd.o.where === 'key'
    || t < rd.t0) return;
  const out = lockFade(t);
  if (rd.o.where === 'top') {
    g.fillStyle = '#000'; g.globalAlpha = .85 * out;
    const w = L.read.tw + k.cell * .8, h = k.cell * .7;
    g.beginPath(); g.roundRect(k.cx - w / 2, k.ty - h / 2, w, h, h / 2);
    g.fill(); g.globalAlpha = 1;
    drawReadoutText(t, k.cx, k.ty, out);
  } else drawReadoutText(t, k.cx, k.cy, out);
}

function draw(t) {
  const { dpr, W, H, cx, cy, cell } = k;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  drawDoor(t);
  blitT(L.hdr, 1, {}, 1);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  // the lock's floor: black under the balls until the door moves
  const { u } = doorU(t), s = half(.55) - 1;
  const fl = 1 - seg(u, 0, .25);
  if (fl > 0) { g.fillStyle = '#000'; g.globalAlpha = fl; g.beginPath();
    g.roundRect(cx - s, cy - s, 2 * s, 2 * s, cell * .45); g.fill();
    g.globalAlpha = 1; }
  drawHousingGlow(t);
  ballState(t);
  drawBalls(t);
  drawTrace(t);
  drawWheel(t);
  drawKey(t);
  drawReadout(t);
  drawRide(t);
  // loop seam: a short fade from black into the closed door
  // (first start and replay show the whole board at once, no fade)
  const fi = fadeIn ? 1 - ease.sine((t - P.idle0) / .4) : 0;
  if (fi > 0) { g.fillStyle = '#000'; g.globalAlpha = fi;
    g.fillRect(0, 0, W, H); g.globalAlpha = 1; }
}

// ---- clock, sound, input
const now = () => performance.now() / 1000;
function time() { return hold != null ? hold : now() - clock0; }
function startAt(t) {
  if (snd) { snd.stop(); snd = null; }
  clock0 = now() - t; skipped = false; fadeIn = false;
  fired = EV.findIndex((e) => e.t >= t); if (fired < 0) fired = EV.length;
  if (!TILE && FREEZE == null) {
    snd = audio.run();
    if (snd) for (const e of EV) if (e.f && e.t >= t) e.f(snd, e.t - t);
  }
}
function frame() {
  // a frozen frame (?t=) is drawn once, then the page stays idle
  if (FREEZE == null) raf = requestAnimationFrame(frame);
  let t = time();
  if (FREEZE == null && t >= P.loop) { startAt(P.idle0); t = P.idle0;
    fadeIn = true; }
  while (fired < EV.length && EV[fired].t <= t) {
    const e = EV[fired++]; if (e.h) vibrate(e.h);
  }
  const f0 = performance.now();
  try { draw(Math.min(t, P.end)); } catch (e) {
    errs.push(String(e)); console.error(e); cancelAnimationFrame(raf); }
  if (BENCH) frames.push([f0, performance.now() - f0]);
}
function skip() {
  const t = time();
  if (t < P.acc) return startAt(cfg.key ? Math.max(t, P.press - .05)
    : Math.max(t, P.w0));
  if (t < P.end) { if (snd) snd.stop(); snd = null;
    clock0 = now() - P.end; fired = EV.length; skipped = true; vibrate(0);
    return; }
  startAt(P.idle0);
}
function onDown(e) {
  if (TILE || FREEZE != null) return;
  if (e.target.closest?.('#ui')) return;
  audio.unlock();
  skip();
}

export async function play(c0) {
  cfg = c0;
  document.body.insertAdjacentHTML('afterbegin',
    '<canvas id="stage"></canvas><h1 id="title">Ball Twister</h1>'
    + '<div id="ui"><button id="replay">Replay</button>'
    + '<button id="mute"></button></div>');
  if (TILE) document.body.classList.add('tile');
  cv = document.getElementById('stage');
  g = cv.getContext('2d', { alpha: false });
  try { await document.fonts.load("40px 'Tilt Neon'"); } catch (_) { /**/ }
  compile();
  layout();
  EV = beats();
  addEventListener('resize', () => { layout();
    if (FREEZE != null) draw(Math.min(hold, P.end)); });
  addEventListener('pointerdown', onDown, true);
  const mb = document.getElementById('mute');
  const lab = () => { mb.textContent = audio.muted() ? 'Sound off'
    : 'Sound on'; };
  lab(); mb.onclick = () => { audio.setMuted(!audio.muted()); lab(); };
  document.getElementById('replay').onclick = () => { audio.unlock();
    startAt(P.idle0); };
  if (FREEZE != null) { hold = FREEZE; } else startAt(P.idle0);
  frame();
}

window.cel = {
  replay: () => startAt(P.idle0), skip, time,
  // design/heist-sound: swap the sound (takes effect on the next start)
  setHeist: (h) => { cfg.heist = h; EV = beats(); },
  hold: (t) => { hold = t; if (t != null) try { draw(t); } catch (e) {
    errs.push(String(e)); throw e; } },
  inspect: () => ({ errs, dpr: k.dpr,
    canvases: document.querySelectorAll('canvas').length,
    balls: [...PS].filter(s => s > .01).length,
    orphanLights: L.lights.filter(l => !L.leaves.some(lf =>
      inPoly([l.x, l.y], lf.poly))).length }),
  // QA: balls actually on screen = board cells whose centre pixel is lit
  pix: () => { let n = 0; const { dpr, cx, cy, cell } = k;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const d = g.getImageData(Math.round((cx + (c - 3) * cell) * dpr),
        Math.round((cy + (r - 3) * cell) * dpr), 1, 1).data;
      if (d[0] + d[1] + d[2] > 40) n++; }
    return n; },
  total: () => P.end, beats: () => P, errs,
  running: () => time() >= 0 && time() < P.end && !skipped,
};
window.perf = () => {
  const d = frames.map((f, i) => i ? f[0] - frames[i - 1][0] : 0).slice(1)
    .sort((a, b) => a - b), dr = frames.map((f) => f[1]).sort((a, b) => a - b);
  const q = (a, p) => a.length ? +a[Math.floor(p * (a.length - 1))]
    .toFixed(2) : 0;
  return { n: d.length, p50: q(d, .5), p95: q(d, .95), max: q(d, 1),
    draw95: q(dr, .95), dpr: k.dpr, w: k.W, h: k.H };
};
