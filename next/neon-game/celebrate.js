// Unlock: Access granted 01 'Typed, four wedges' (design/unlock2/01.html,
// stage.js), wired into the game. While a level is played the closed
// door stands round the board (mountDoor). When the picture is right
// the ENTER key under the board lights up (game.js); pressing it runs:
//   1) a quick neon trace of the solved picture, one stroke per
//      connected component (a small ring for a lone ball),
//   2) the lock's balls vanish, dark balls first,
//   3) ACCESS GRANTED is typed into the empty lock while the door's
//      rainbow lattice lights up from the lock outward,
//   4) the four wedge sections part diagonally, light beyond,
//   5) a short fade to black, then the result screen.
// The door: black, a soft region in the level's dark colour, a rainbow
// lattice of neon discs at the board's pitch and phase (the 'Turning
// wheel' look), rainbow tube frames and seams. LINE_W (12-16, his
// 'maybe the lines a bit thicker'): door tubes and trace at 1.4x the
// gallery's widths; 1 restores them.
//
// One full-screen 2D canvas, behind the level's text, exists only while
// the show runs. Every glow is a cached sprite or a layer made once per
// layout; no shadowBlur or CSS filters per frame.
//
//   startCelebration({ geo, header, level, palette, lit, sound, haptics,
//     fade, onEnd })   geo() -> { x, y, cell } (centre of the top-left
//     ball, viewport px); lit = Set of lit cells (r*7+c); fade = DOM
//     nodes that fade with the lock. Returns false when it can't run.
//   stopCelebration()  removes it at once (no onEnd).
//   armSound()         the key lighting up (two soft glass notes).
// Any tap (except Back) skips to the end.
// Test hooks: window.cel = { time, total, running, skip, hold(t),
//   beats, pix, inspect }.

import { disc } from './visuals.js?v=neon21';
import { celebrationAudio } from './sfx.js?v=neon21';
import { heistCue, heistArm, variantFromURL } from './heist.js?v=neon21';

const LINE_W = 1.4;
// HEIST_SFX (12-16, his 'feel like Danny Ocean'): the win plays a
// synthesized heist cue from heist.js (default variant there; hidden
// ?sfx=N tries 1..6, ?sfx=0 restores the old glass notes below).
const SFX = variantFromURL();
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const ease = {
  out: (u) => 1 - (1 - clamp(u)) ** 3,
  in: (u) => clamp(u) ** 3,
  inOut: (u) => { u = clamp(u);
    return u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2; },
  sine: (u) => .5 - .5 * Math.cos(Math.PI * clamp(u)),
  bell: (u) => (u <= 0 || u >= 1) ? 0 : Math.sin(Math.PI * u),
};
const seg = (u, a, b, f = ease.inOut) => f((u - a) / (b - a));

// unlock2/01.html, verbatim (the gallery's scripted ENTER wait dropped:
// t = 0 is the real press)
const CFG = {
  seq: [['trace', { step: .043, hold: .09 }],
    ['vanish', { order: 'dark-first', stagger: .03 }],
    ['readout', { where: 'lock', reveal: 'typed', hold: .18 }],
    ['door', {}]],
  door: { kind: 'wedges', dur: 1.25, push: .06 },
};
const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66,
  1318.51, 1567.98, 1760, 2093];
// the closed door's brightness during play (the show brightens it to 1)
const REST = .5;
const OUTRO = .45;          // open door -> black, then the result

const PINK = [1, .31, .85], CYAN = [.18, .9, 1];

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
const rgb = (c, lift = 0) => {
  const q = (v) => Math.round(255 * clamp(v * (1 - lift) + lift));
  return `rgb(${q(c[0])},${q(c[1])},${q(c[2])})`;
};
const fr = (x) => x - Math.floor(x);
const hue = (h) => [0, 2 / 3, 1 / 3].map((q) =>
  clamp(Math.abs(fr(h + q) * 6 - 3) - 1));
// a vivid neon colour for rainbow hue h (quantized: sprites are cached)
const neon = (h) => hue(Math.round(fr(h) * 36) / 36).map((v) => .14 + .95 * v);
const css = (c, a = 1) =>
  `rgba(${c.map((v) => Math.round(255 * clamp(v)))},${a})`;

let S = null;               // the running show (or a still door painting)
const PX = new Float32Array(49), PY = new Float32Array(49),
  PS = new Float32Array(49), PH = new Float32Array(49);

// ---- neon tubes: wide soft halo, body, bright core
function tube(g, path, col, a = 1, w = 3) {
  if (a <= .003) return;
  w *= LINE_W;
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
function tubeS(g, path, style, a = 1, w = 3) {
  if (a <= .003) return;
  w *= LINE_W;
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
// conic rainbow round the lock (made once per layer, never per frame)
function rainbowStyle(x, a0 = 0) {
  const k = S.k, gr = x.createConicGradient(a0, k.cx, k.cy);
  for (let i = 0; i <= 12; i++) gr.addColorStop(i / 12, css(neon(i / 12)));
  return gr;
}
// neon text in Tilt Neon, pre-rendered once to a small canvas
function neonText(text, size, col, dpr) {
  const pad = size * .8, m = document.createElement('canvas')
    .getContext('2d');
  m.font = `${size}px 'Tilt Neon'`;
  const w = m.measureText(text).width, cw = w + 2 * pad, ch = size + 2 * pad;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(cw * dpr); cv.height = Math.ceil(ch * dpr);
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  g.font = m.font; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.globalCompositeOperation = 'lighter';
  const x = cw / 2, y = ch / 2 + size * .04;
  for (const [lw, al] of [[size * .42, .06], [size * .2, .16]]) {
    g.globalAlpha = al; g.strokeStyle = rgb(col); g.lineWidth = lw;
    g.strokeText(text, x, y);
  }
  g.globalAlpha = .95; g.fillStyle = rgb(col, .3); g.fillText(text, x, y);
  g.globalAlpha = .5; g.strokeStyle = rgb(col, .8);
  g.lineWidth = Math.max(.6, size * .025); g.strokeText(text, x, y);
  const pre = [];
  for (let i = 0; i <= text.length; i++) {
    pre.push(pad + m.measureText(text.slice(0, i)).width);
  }
  return { cv, w: cw, h: ch, pad, tw: w, pre };
}

// ---- the picture: connected components, pen order per component
// Lines follow the shape: every orthogonal neighbour pair is joined; a
// diagonal pair is joined only when no lit ball fills the corner between
// them (otherwise the two orthogonal sides already draw a right angle).
// Each component grows outward from its most central ball (breadth
// first), so symmetric pictures trace symmetrically.
export function components(lit) {
  const pic = [...lit].map((i) => ({ i, r: Math.floor(i / 7), c: i % 7 }));
  const has = new Set(pic.map((p) => p.i));
  const cheb = (a, b) => Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c));
  const link = (a, b) => {
    if (cheb(a, b) !== 1) return false;
    if (a.r === b.r || a.c === b.c) return true;
    return !has.has(a.r * 7 + b.c) && !has.has(b.r * 7 + a.c);
  };
  const seen = new Set(), comps = [];
  for (const s of [...pic].sort((a, b) => a.i - b.i)) {
    if (seen.has(s.i)) continue;
    const comp = [], st = [s]; seen.add(s.i);
    while (st.length) { const a = st.pop(); comp.push(a);
      for (const b of pic) if (!seen.has(b.i) && cheb(a, b) === 1) {
        seen.add(b.i); st.push(b); } }
    comps.push(comp);
  }
  const at = new Map(), edges = [], lone = [];
  let n = 0;
  for (const comp of comps) {
    const mr = comp.reduce((s, p) => s + p.r, 0) / comp.length;
    const mc = comp.reduce((s, p) => s + p.c, 0) / comp.length;
    const d2 = (p) => (p.r - mr) ** 2 + (p.c - mc) ** 2;
    const start = comp.reduce((a, b) =>
      (d2(b) < d2(a) - 1e-9 || (Math.abs(d2(b) - d2(a)) < 1e-9 && b.i < a.i)
        ? b : a));
    if (comp.length === 1) { at.set(start.i, n); lone.push([start, n]);
      n++; continue; }
    const depth = new Map([[start.i, 0]]), q = [start];
    while (q.length) { const a = q.shift();
      for (const b of comp) if (!depth.has(b.i) && link(a, b)) {
        depth.set(b.i, depth.get(a.i) + 1); q.push(b); } }
    let far = 0;
    for (const p of comp) { const d = depth.get(p.i) ?? 0;
      at.set(p.i, n + d); far = Math.max(far, d); }
    for (const a of comp) for (const b of comp) {
      if (a.i >= b.i || !link(a, b)) continue;
      const [u, v] = depth.get(a.i) <= depth.get(b.i) ? [a, b] : [b, a];
      edges.push([u, v, n + depth.get(u.i) + 1]);
    }
    n += far + 1;
  }
  return { at, edges, lone, n };
}

// ---- timeline (stage.js compile(), key mode 'arm', press at t = 0)
function compile(C) {
  const P = { press: 0, acc: .1 };
  let t = P.acc;
  for (const [name, o0] of CFG.seq) {
    const o = { ...o0 }, ph = { o, t0: t };
    if (name === 'trace') {
      o.rise ??= .4;
      ph.te = ph.t0 + C.n * o.step; ph.t1 = ph.te + o.hold;
    } else if (name === 'readout') {
      o.text ??= 'ACCESS GRANTED'; o.typed = true;
      ph.tt = ph.t0 + o.text.length * .045; ph.t1 = ph.tt + o.hold;
    } else if (name === 'vanish') {
      o.style ??= 'shrink'; o.dur ??= .34;
      ph.t1 = ph.t0 + o.dur + o.stagger * rankMax(o.order);
    } else if (name === 'door') {
      ph.t1 = ph.t0 + CFG.door.dur;
    }
    P[name] = ph; t = ph.t1;
  }
  P.end = t + OUTRO;
  P.lockOut = P.door.t0;
  P.wave = P.readout.t0;
  return P;
}
function rank(i, order) {
  const r = Math.floor(i / 7), c = i % 7;
  const ring = Math.max(Math.abs(r - 3), Math.abs(c - 3));
  if (order === 'dark-first') return S && S.lit.has(i) ? 4 + ring
    : ring * .5;
  return ring;
}
function rankMax(order) {
  return order === 'dark-first' ? 7 : 3;
}

// ---- layout (canvas-local: the still door rides in the level section)
function layout() {
  const k = S.k, cv = S.cv;
  k.dpr = Math.min(devicePixelRatio || 1, 2);
  k.W = cv.clientWidth || innerWidth; k.H = cv.clientHeight || innerHeight;
  cv.width = Math.round(k.W * k.dpr); cv.height = Math.round(k.H * k.dpr);
  const o = cv.getBoundingClientRect(); S.ox = o.x; S.oy = o.y;
  const p = S.geo();
  // not laid out yet (zero or missing cell): no lattice, no layers
  if (!(p.cell > 2) || !Number.isFinite(p.x + p.y) || !(k.W > 0)) {
    S.L = null; return false; }
  k.cell = p.cell; k.bx = p.x - o.x; k.by = p.y - o.y;
  k.cx = k.bx + 3 * p.cell; k.cy = k.by + 3 * p.cell;
  buildLayers(); return true;
}
const half = (m) => 3.5 * S.k.cell + (m - .4) * S.k.cell;
function layer(fn) {
  const k = S.k, c = document.createElement('canvas');
  c.width = S.cv.width; c.height = S.cv.height;
  const x = c.getContext('2d'); x.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
  fn(x); return c;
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
// four wedges (08 'Quiet glow'): top/right/bottom/left, diagonal seams
function wedges() {
  const { W, H, cx, cy } = S.k, B = Math.hypot(W, H) * 1.2;
  const tri = (a0, a1) => [[cx, cy], [cx + Math.cos(a0) * B,
    cy + Math.sin(a0) * B], [cx + Math.cos((a0 + a1) / 2) * B * 1.5,
    cy + Math.sin((a0 + a1) / 2) * B * 1.5], [cx + Math.cos(a1) * B,
    cy + Math.sin(a1) * B]];
  const L = [], da = Math.PI / 2, spread = .5;
  for (let i = 0; i < 4; i++) {
    const mid = -Math.PI / 2 + i * da, ux = Math.cos(mid), uy = Math.sin(mid);
    L.push({ poly: tri(mid - da / 2, mid + da / 2), mv: (u) => ({
      dx: ux * u * B * spread, dy: uy * u * B * spread }) });
  }
  L.seams = [];
  for (let i = 0; i < 4; i++) {
    const a = -Math.PI / 2 + (i + .5) * da;
    L.seams.push([cx, cy, cx + Math.cos(a) * B, cy + Math.sin(a) * B]);
  }
  return L;
}
function buildLayers() {
  const k = S.k, { W, H, cx, cy, cell: c } = k, L = S.L = {};
  const dark = S.palette.dark, light = S.palette.light;
  const shapes = wedges();
  // lattice: board pitch and phase, clear of the lock's frame; the
  // rainbow runs over viewport coordinates (still and show match)
  const VW = innerWidth + innerHeight;
  const i0 = Math.floor(-cx / c) - 1, i1 = Math.ceil((W - cx) / c) + 1;
  const j0 = Math.floor(-cy / c) - 1, j1 = Math.ceil((H - cy) / c) + 1;
  L.dots = [];
  if (i1 - i0 < 200 && j1 - j0 < 200)
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    if (Math.max(Math.abs(i), Math.abs(j)) < 5) continue;
    const x0 = cx + i * c, y0 = cy + j * c;
    L.dots.push({ x: x0, y: y0, d: Math.hypot(i, j),
      img: sprite(neon((x0 + S.ox + y0 + S.oy) / VW * .9)) });
  }
  const base = layer((x) => {
    x.fillStyle = '#000'; x.fillRect(0, 0, W, H);
    const R = Math.hypot(W, H) * .55;
    const gr = x.createRadialGradient(cx, cy, 7 * c * .4, cx, cy, R);
    const d8 = dark.map((v) => Math.round(255 * clamp(v * .9)));
    gr.addColorStop(0, `rgba(${d8},.4)`);
    gr.addColorStop(.5, `rgba(${d8},.12)`);
    gr.addColorStop(1, `rgba(${d8},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
    x.save(); x.globalCompositeOperation = 'lighter'; x.globalAlpha = .3;
    for (const d of L.dots) x.drawImage(d.img, d.x - 1.45 * c * .62,
      d.y - 1.45 * c * .62, 2.9 * c * .62, 2.9 * c * .62);
    x.restore();
    const s = half(.55);
    tubeS(x, (p) => p.roundRect(cx - s, cy - s, 2 * s, 2 * s, c * .45),
      rainbowStyle(x), .45, 2.2);
    const q1 = half(1.6);
    tubeS(x, (p) => p.roundRect(cx - q1, cy - q1, 2 * q1, 2 * q1, c * .92),
      rainbowStyle(x, -.6), .6, 3.4);
  });
  const sIn = half(.6) + 6;
  L.leaves = shapes.map((sh) => {
    const cxl = sh.poly.reduce((a, p) => a + p[0], 0) / sh.poly.length,
      cyl = sh.poly.reduce((a, p) => a + p[1], 0) / sh.poly.length;
    return { ...sh, img: layer((x) => {
      polyPath(x, sh.poly); x.clip();
      x.drawImage(base, 0, 0, W, H);
      // seams: rainbow tubes inset into this leaf, outside the housing
      x.beginPath(); x.rect(-1e4, -1e4, 2e4, 2e4);
      x.roundRect(cx - sIn, cy - sIn, 2 * sIn, 2 * sIn, c * .6);
      x.clip('evenodd');
      for (const [ax, ay, bx, by] of shapes.seams) {
        let nx = -(by - ay), ny = bx - ax; const nl = Math.hypot(nx, ny);
        nx /= nl; ny /= nl;
        const side = (cxl - ax) * nx + (cyl - ay) * ny;
        const mx = (ax + bx) / 2, my = (ay + by) / 2;
        const probe = [mx + nx * Math.sign(side) * 3,
          my + ny * Math.sign(side) * 3];
        const ul = Math.hypot(bx - ax, by - ay);
        const near = [cx + (bx - ax) / ul * sIn * 1.6
          + nx * Math.sign(side) * 3,
          cy + (by - ay) / ul * sIn * 1.6 + ny * Math.sign(side) * 3];
        if (!inPoly(probe, sh.poly) && !inPoly(near, sh.poly)) continue;
        const o = Math.sign(side) * 7 * LINE_W;
        tubeS(x, (p) => { p.moveTo(ax + nx * o, ay + ny * o);
          p.lineTo(bx + nx * o, by + ny * o); }, rainbowStyle(x), .6, 2.4);
      }
    }) };
  });
  for (const d of L.dots) {
    d.leaf = L.leaves.findIndex((lf) => inPoly([d.x, d.y], lf.poly));
  }
  // soft dark ovals under the header and under the text below the board
  L.shade = layer((x) => {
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
  if (S.still) return;
  L.beyond = layer((x) => {
    const R = Math.max(W, H) * .7;
    const gr = x.createRadialGradient(cx, cy, 0, cx, cy, R);
    const l8 = light.map((v) => Math.round(255 * clamp(v * .55)));
    gr.addColorStop(0, `rgba(${l8},.55)`);
    gr.addColorStop(.35, `rgba(${l8},.16)`);
    gr.addColorStop(1, `rgba(${l8},0)`);
    x.fillStyle = gr; x.fillRect(0, 0, W, H);
  });
  L.read = neonText(S.P.readout.o.text, .62 * c, light, k.dpr);
  L.rainbow = rainbowStyle(S.g);
  L.ms = [];
  disc(true, S.palette); disc(false, S.palette);
  sprite(light, 'halo');
}

// ---- sound and haptics, as a list of beats (stage.js beats())
function beats() {
  const { P, C } = S, ev = [], snd = (t, f) => ev.push({ t, f }),
    hap = (t, ms) => ev.push({ t, h: ms });
  if (SFX) snd(P.press, (s, a) => { s.heist = heistCue(s.ac, s.bus,
    s.t0 + a, P, C.n, SFX); });
  else snd(P.press, (s, a) => { s.tone(1500, a, .03, .06, 'triangle', .05);
    s.thump(a, .14); });
  hap(P.press, 12);
  if (SFX) { // haptics only; the heist cue carries the sound
    hap(P.acc, 16); hap(P.vanish.t0, 14); hap(P.readout.tt, 18);
    hap(P.door.t0, 18); hap(P.door.t1 - .05, 10);
    return ev.sort((a, b) => a.t - b.t);
  }
  snd(P.acc, (s, a) => { s.glass(1046.5, a, 1.1, .05);
    s.glass(1567.98, a + .06, 1.2, .04); });
  hap(P.acc, 16);
  const tr = P.trace;
  for (let i = 0; i < C.n; i++) {
    const note = PENTA[Math.min(10, Math.round(i * 10 / Math.max(1,
      C.n - 1)))];
    snd(tr.t0 + i * tr.o.step, (s, a) => s.glass(note, a, .45, .035, .35));
    if (i % 2 === 0) hap(tr.t0 + i * tr.o.step, 5);
  }
  const rd = P.readout;
  for (let i = 0; i < rd.o.text.length; i++) {
    if (rd.o.text[i] !== ' ') snd(rd.t0 + i * .045, (s, a) =>
      s.tone(2400 + 40 * (i % 3), a, .018, .025, 'triangle', .05));
  }
  snd(rd.tt, (s, a) => s.glass(1567.98, a, .9, .04));
  for (let i = 0; i < 5; i++) snd(P.wave + i * .55 / 9 * 2.2, (s, a) =>
    s.glass(PENTA[5 + i], a, .7, .018, .45));
  const vn = P.vanish;
  snd(vn.t0, (s, a) => { s.tone(1900, a, .035, .07, 'triangle', .05);
    s.thump(a + .01, .2);
    s.noise(a + .03, vn.t1 - vn.t0 + .2, 4200, 900, .02, 1.5); });
  hap(vn.t0, 14);
  const dr = P.door, dd = dr.t1 - dr.t0;
  snd(dr.t0, (s, a) => s.noise(a, .75, 5200, 1800, .05, .7));
  snd(dr.t0 + dd * .25, (s, a) => { s.tone(130, a, dd * .7, .028,
    'triangle', .1, 1.35); s.noise(a, dd * .7, 600, 900, .016, 3); });
  snd(dr.t1 - .05, (s, a) => s.thump(a, .12));
  hap(dr.t0, 18); hap(dr.t1 - .05, 10);
  return ev.sort((a, b) => a.t - b.t);
}
function hapticPattern(ev) {
  const pat = [0]; let at = 0;
  for (const e of ev) {
    if (!e.h) continue;
    const st = Math.round(e.t * 1000);
    if (st < at + 20) continue;
    pat.push(st - at, e.h); at = st + e.h;
  }
  return pat;
}
const vibrate = (p) => {
  const act = navigator.userActivation;
  if (!navigator.vibrate || (act && !act.hasBeenActive)) return;
  try { navigator.vibrate(p); } catch (_) { /* not allowed */ }
};

// ---- drawing
function spr(x, y, cell, img, a = 1) {
  // every argument finite, or the ball silently disappears
  if (!(a > .003) || !(cell > .2) || !Number.isFinite(x + y)) return;
  const g = S.g; g.globalAlpha = a > 1 ? 1 : a;
  g.drawImage(img, x - 1.45 * cell, y - 1.45 * cell, 2.9 * cell, 2.9 * cell);
  g.globalAlpha = 1;
}
function leafTransform(m, push) {
  const { g, k } = S;
  g.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
  if (push !== 1) { g.translate(k.cx, k.cy); g.scale(push, push);
    g.translate(-k.cx, -k.cy); }
  g.translate(m.dx || 0, m.dy || 0);
}
function blitT(img, a, m, push) {
  if (a <= .003) return;
  const { g, k } = S;
  g.save(); leafTransform(m, push);
  g.globalAlpha = clamp(a); g.drawImage(img, 0, 0, k.W, k.H);
  g.restore();
}
const phaseU = (ph, t) => clamp((t - ph.t0) / (ph.t1 - ph.t0));
function doorU(t) {
  if (!S.P) return { o: 0, u: 0, anti: 0 };
  const o = phaseU(S.P.door, t);
  return { o, u: seg(o, .12, 1, ease.inOut), anti: ease.bell(seg(o, 0, .2,
    (x) => x)) };
}
function drawDoor(t) {
  const { g, k, L, P } = S, c = k.cell;
  const { o, u, anti } = doorU(t);
  const push = 1 + (P ? CFG.door.push * ease.inOut(o) : 0);
  const bright = P ? REST + (1 - REST) * ease.out((t - P.acc + .2) / .6)
    : REST;
  if (o > 0) blitT(L.beyond, ease.sine(o), {}, push);
  L.leaves.forEach((lf, li) => {
    const m = lf.mv(u - .012 * anti);
    blitT(lf.img, bright, m, push);
    if (!P) return;
    // access granted: a wave of light runs out through the lattice,
    // then the discs stay lit while the sections part
    const wv = t - P.wave;
    if (wv <= -.05) return;
    g.save(); leafTransform(m, push);
    g.globalCompositeOperation = 'lighter';
    const sz = c * .74;
    for (const d of L.dots) {
      if (d.leaf !== li) continue;
      const w = wv - (d.d - 4) / 9;
      if (w <= 0) continue;
      const a = (.42 * ease.out(w / .25) + .55 * ease.bell(w / .5)) * bright;
      spr(d.x, d.y, sz * (1 + .12 * ease.bell(w / .5)), d.img, a);
    }
    g.restore();
  });
}
function lockFade(t) { return 1 - ease.sine((t - S.P.lockOut) / .3); }
function drawHousingGlow(t) {
  const { g, k, P, L } = S, s = half(.55);
  const a = .7 * ease.bell((t - P.acc) / .7) * lockFade(t);
  if (a > .01) tubeS(g, (p) => p.roundRect(k.cx - s, k.cy - s, 2 * s, 2 * s,
    k.cell * .45), L.rainbow, a, 2.6);
}
function ballState(t) {
  const { k, P, C, lit } = S, c = k.cell, tr = P.trace, vn = P.vanish;
  const swell = .7 * ease.bell((t - tr.te + .05) / .9);
  for (let i = 0; i < 49; i++) {
    const r = Math.floor(i / 7), cc = i % 7;
    let sc = 1, h = 0;
    // guard: only balls with a trace step glow (no NaN sizes)
    if (lit.has(i) && C.at.has(i)) {
      const d = (t - tr.t0 - C.at.get(i) * tr.o.step) / .12;
      h = Math.exp(-d * d) + swell;
    }
    const u = clamp((t - vn.t0 - vn.o.stagger * rank(i, vn.o.order))
      / vn.o.dur);
    if (u > 0) { sc *= 1 - ease.in(u); h *= 1 - u; }
    PX[i] = k.bx + cc * c; PY[i] = k.by + r * c; PS[i] = sc; PH[i] = h;
  }
}
function drawBalls() {
  const { g, k, lit, palette } = S, c = k.cell;
  const dl = disc(true, palette), dk = disc(false, palette),
    halo = sprite(palette.light, 'halo');
  g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 49; i++) {
    if (PS[i] <= .01) continue;
    const on = lit.has(i);
    spr(PX[i], PY[i], c * PS[i] * (on ? 1 + .1 * PH[i] : 1), on ? dl : dk);
    if (PH[i] > .01) spr(PX[i], PY[i], c * PS[i], halo, .5 * PH[i]);
  }
  g.globalCompositeOperation = 'source-over';
}
function drawTrace(t) {
  const { g, k, P, C } = S, tr = P.trace;
  if (t < tr.t0) return;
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
      const ax = PX[a.i], ay = PY[a.i], bx = PX[b.i], by = PY[b.i];
      g.moveTo(ax, ay); g.lineTo(ax + (bx - ax) * u, ay + (by - ay) * u);
    }
    for (const [b, n] of C.lone) {
      const u = clamp((t - tr.t0 - n * step) / step), rr = .5 * k.cell * PS[b.i];
      if (u > 0 && rr > .5) { g.moveTo(PX[b.i] + rr, PY[b.i]);
        g.arc(PX[b.i], PY[b.i], rr, 0, 6.2832 * u); }
    }
    if (pass === 0) { g.lineWidth = 9 * LINE_W; g.strokeStyle = 'rgb(255,90,210)';
      g.globalAlpha = clamp(.16 * bright); }
    else { g.lineWidth = 2.6 * LINE_W; g.strokeStyle = 'rgb(255,190,240)';
      g.globalAlpha = clamp(.95 * bright); }
    g.stroke();
  }
  g.restore();
}
function drawReadout(t) {
  const { g, k, P, L } = S, rd = P.readout;
  if (t < rd.t0) return;
  const a = ease.sine((t - rd.t0) / .25) * lockFade(t);
  if (a <= .003) return;
  const T = L.read, d = k.dpr, rev = clamp((t - rd.t0) / (rd.tt - rd.t0));
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = clamp(a);
  g.globalCompositeOperation = 'lighter';
  const w = T.w * d, h = T.h * d;
  const x0 = Math.round((k.cx - T.w / 2) * d),
    y0 = Math.round((k.cy - T.h / 2) * d);
  if (rev < 1) {
    const cw = (T.pre[Math.floor(rev * (T.pre.length - 1))] + 1) * d;
    g.beginPath(); g.rect(x0, y0, cw, h); g.clip();
  }
  g.drawImage(T.cv, x0, y0, w, h); g.restore();
}
function draw(t) {
  const { g, k, P } = S;
  if (!S.L) return;
  g.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.fillStyle = '#000'; g.fillRect(0, 0, k.W, k.H);
  drawDoor(t);
  blitT(S.L.shade, 1, {}, 1);
  g.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
  // the lock's floor: black under the balls until the door moves
  const s = half(.55) - 1, fl = 1 - seg(doorU(t).u, 0, .25);
  if (fl > 0) { g.fillStyle = '#000'; g.globalAlpha = fl; g.beginPath();
    g.roundRect(k.cx - s, k.cy - s, 2 * s, 2 * s, k.cell * .45); g.fill();
    g.globalAlpha = 1; }
  if (!P) return;
  drawHousingGlow(t);
  ballState(t);
  drawBalls();
  drawTrace(t);
  drawReadout(t);
  // the level's text fades with the lock, everything to black at the end
  const out = lockFade(t), black = ease.sine((t - P.door.t1) / OUTRO);
  for (const n of S.fade) n.style.opacity = String(out);
  if (S.header) S.header.style.opacity = String(1 - black);
  if (black > 0) { g.setTransform(k.dpr, 0, 0, k.dpr, 0, 0);
    g.fillStyle = '#000'; g.globalAlpha = black;
    g.fillRect(0, 0, k.W, k.H); g.globalAlpha = 1; }
}

function frame() {
  if (!S) return;
  S.raf = requestAnimationFrame(frame);
  let t = S.hold != null ? S.hold : performance.now() / 1000 - S.t0;
  if (S.skipped) t = S.P.end;
  try { draw(Math.min(t, S.P.end)); } catch (e) {
    console.error(e); finish(); return;
  }
  // the canvas stays black until the result screen disposes the level
  if (t >= S.P.end && S.hold == null) { cancelAnimationFrame(S.raf);
    finish(); }
}
function finish() {
  const end = S?.onEnd; if (S) S.onEnd = null; if (end) end();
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

// The closed door during play: one still frame at REST brightness on a
// canvas inside the level section (first child, behind the text), so it
// fades and slides with the level's passage. No balls: the board canvas
// draws them on top of the lock's black floor. paint() after a resize.
export function mountDoor({ section, geo, header, palette }) {
  const cv = document.createElement('canvas');
  cv.className = 'door-still'; cv.setAttribute('aria-hidden', 'true');
  section.prepend(cv);
  const g = cv.getContext('2d', { alpha: false });
  const st = { cv, g, geo, header, palette, k: {}, still: true,
    lit: new Set(), P: null };
  let lx = NaN, ly = NaN, lc = NaN;
  function paint() {
    if (!g || !cv.isConnected || !cv.clientWidth) return;
    const prev = S; S = st;
    lx = ly = lc = NaN;
    try {
      if (!layout()) return;
      draw(0);
      lx = st.k.bx; ly = st.k.by; lc = st.k.cell;
    } finally { st.L = null; S = prev; }
  }
  return { canvas: cv, paint,
    // the board's place in the door canvas; layout shifts (the move
    // counter, actions appearing) move the board without a resize
    follow() {
      if (cv.style.visibility === 'hidden' || !cv.clientWidth) return;
      const p = geo(), b = cv.getBoundingClientRect();
      if (Math.abs(p.x - b.x - lx) < .5 && Math.abs(p.y - b.y - ly) < .5
        && Math.abs(p.cell - lc) < .01) return;
      paint();
    },
    show(on) { cv.style.visibility = on ? '' : 'hidden'; } };
}

// the ENTER key lights up: two soft glass notes
export function armSound() {
  const s = celebrationAudio(); if (!s) return;
  window.sfxLog?.push('arm:' + SFX);
  if (SFX) { heistArm(s.ac, s.bus, s.t0, SFX); return; }
  s.glass(659.25, 0, .5, .03); s.glass(987.77, .09, .6, .03);
}

export function startCelebration({ geo, header, level, palette, lit,
  sound = true, haptics = true, fade = [], onEnd }) {
  stopCelebration();
  lit = lit || new Set(level.target.map(([r, c]) => (r + 3) * 7 + c + 3));
  if (!lit.size) return false;
  const cv = document.createElement('canvas');
  cv.id = 'celebration'; cv.setAttribute('aria-hidden', 'true');
  const g = cv.getContext('2d', { alpha: false });
  if (!g) return false;
  S = { cv, g, geo, header, palette, onEnd, fade, lit, k: {}, raf: 0,
    hold: null, skipped: false, snd: null };
  S.C = components(lit); S.P = compile(S.C);
  // behind the level's text (#stage), above the faded background
  document.body.insertBefore(cv, document.getElementById('stage'));
  layout();
  S.EV = beats();
  S.onResize = () => { if (S) layout(); };
  addEventListener('resize', S.onResize);
  addEventListener('pointerdown', onDown, true);
  S.t0 = performance.now() / 1000;
  if (sound) { S.snd = celebrationAudio();
    window.sfxLog?.push('win:' + SFX);
    if (S.snd) for (const e of S.EV) if (e.f) e.f(S.snd, e.t); }
  if (haptics) vibrate(hapticPattern(S.EV));
  frame();
  return true;
}
export function stopCelebration() {
  if (!S || S.still) return;
  cancelAnimationFrame(S.raf);
  removeEventListener('resize', S.onResize);
  removeEventListener('pointerdown', onDown, true);
  if (S.snd && !S.skipped) S.snd.stop();
  for (const n of S.fade) n.style.opacity = '';
  if (S.header) S.header.style.opacity = '';
  S.cv.remove(); S = null;
}
window.cel = {
  time: () => S && !S.still ? (S.hold ?? performance.now() / 1000 - S.t0)
    : -1,
  total: () => S?.P ? S.P.end : 0,
  running: () => !!S && !S.still,
  beats: () => S?.P || null,
  skip,
  hold: (t) => { if (S) { S.hold = t; if (t != null) draw(t); } },
  // QA: board cells whose centre pixel is lit on the show canvas
  pix: () => { if (!S || S.still) return -1;
    let n = 0; const { dpr, bx, by, cell } = S.k;
    for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
      const d = S.g.getImageData(Math.round((bx + c * cell) * dpr),
        Math.round((by + r * cell) * dpr), 1, 1).data;
      if (d[0] + d[1] + d[2] > 40) n++; }
    return n; },
  inspect: () => S && !S.still ? { balls: [...PS].filter((s) => s > .01)
    .length, dots: S.L.dots.length, leaves: S.L.leaves.length } : null,
};
