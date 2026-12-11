// Tunnel background (Grigory 12-09, option 2 of tunnel4-gallery.html,
// calmed down): flying into a tunnel of round light and dark pearls,
// 24 around, slowly rolling; now and then a 3x3 block makes a quarter
// turn (the game's move) and the pearls stay where it put them.
// Original code. TUNNEL tunes speed and how often moves happen.

// 12-11 (players: too fast): fall and spin at 0.6x (were speed 0.45,
// roll 0.05 * t); the 3x3 moves keep their pace.
const TUNNEL = { N: 24, pal: 0, speed: 0.27, roll: (t) => 0.03 * t,
  P: 2.6, M: 2, turn: 1.3, gain: 0.85, hl: 0.4 };
const D = 64; // rows kept in the ring buffer
import { BALL_GLSL, GLOSS, BALLS3D } from './ballglsl.js?v=b3d1';
const VS = `#version 300 es
in vec2 v; void main() { gl_Position = vec4(v, 0., 1.); }`;
// Flat tunnel pearls (Grigory 12-10), matching the board's
// PREVIEW_LOOK discs. false: the rimmed glowing orbs.
const FLAT_TUNNEL = true;
const FLAT_DIM = 0.8;
// Straight-line twists (12-11, Grigory's original design): balls walk
// cell to cell in straight lines, never outside their block. false
// restores rigid circular arcs (main.js LINEAR_TWIST is the board's)
// 12-11: Grigory reverted to circular arcs (was true: !/[?&]twist=arc/.test(...)); ?twist=linear = straight lines for one visit
const LINEAR_TWIST = /[?&]twist=linear/.test(location.search);
// Wood grain (12-11 experiment, with main.js WOOD_GRAIN): each tunnel
// pearl carries a random grain variant (texel bits 2..5, colour in bits
// 0..1); the grain fades out on small, deep pearls. false: plain discs.
const TUNNEL_WOOD = true; // tunnel brightness, so the menu text stays readable
// TUNNEL_WOOD_WALL (12-11, Grigory: the menu tunnel should be the same
// dark wood as the in-level board, in true perspective): the wall
// between the balls is a tube of dark wooden staves, textured in the
// balls' own tunnel cell coordinates (around x, along depth y), so the
// grain recedes and shrinks with depth exactly like the balls and moves
// with the flight, the roll and the dive. Palette as woodboard.js
// (42,27,16 times 0.6..1); fades to black with depth; rings, fleck and
// joints flatten to their average once they get under ~2 px (no
// shimmer). Always darker than the walnut balls. false: black wall.
const TUNNEL_WOOD_WALL = true;
// GRAIN3D (12-11, Grigory: a tunnel block turns about the wall normal,
// which points from the wall to the tunnel centre, nearly in the screen
// plane, but the grain spun flat about the view axis like a sprite).
// true: each pixel of a ball is a point on a sphere; it is rotated about
// the ball's true axis (the cell's radial axis) by its stored quarter
// turns plus the live twist, and samples the SAME wood() as the board as
// a solid block (the 2D pattern runs straight through the ball), so the
// grain rolls over the ball and a quarter-turned ball shows the rings'
// end face. Lighting stays fixed. false: the flat-turning grain as before;
// ?grain=flat does that for one visit.
// 12-11: Grigory: off; grain spins about each ball's centre (axis toward
// the camera). ?grain=3d shows the experiment for one visit.
const GRAIN3D = /[?&]grain=3d/.test(location.search);
const WALL_STAVE = 3;   // stave width in cells (N / WALL_STAVE staves)
const WALL_PLANK = 16;  // plank length along depth, in cells
// Themes 12-11: tunnel pearl colours from src/pearls/themes.js (0..1);
// the fallbacks are the purple look's (.957,.941,.973 / .42,.1,.72).
const TH = window.PM_THEME || {};
const TLT = (TH.tLight || [244, 240, 248]).map((v) => v / 255);
const TDK = (TH.tDark || [107, 26, 184]).map((v) => v / 255);
const v3 = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(', ')})`;
const FS = `#version 300 es
precision highp float;
${FLAT_TUNNEL ? '#define FLAT' : ''}
${window.PM_NO_GLOW ? '#define NOGLOW' : ''}
${TUNNEL_WOOD ? '#define WOOD' : ''}
${TUNNEL_WOOD_WALL ? '#define WALL' : ''}
${LINEAR_TWIST ? '#define LINEAR' : ''}
${GRAIN3D ? '#define GRAIN3D' : ''}
${BALLS3D ? '#define BALLS3D' : ''}
#define SHADE
#define FLAT_DIM ${FLAT_DIM.toFixed(2)}
uniform vec2 R; uniform float N, trav, roll, pal, gain, hl, zoom;
uniform highp usampler2D cols;   // N x 64 pearl colours (ring of rows)
uniform vec4 tw[3];              // turns: centre x, y, angle, glow
out vec4 o;
const vec3 PU = vec3(.533, 0., 1.), PK = vec3(1., 0., .533), LA = vec3(.78, .62, 1.);
const float TAU = 6.2831853;
float wrapx(float x) { return mod(x + N * .5, N) - N * .5; }
vec4 colour(vec2 cell) {
  // integer wrap (fix 12-09): float mod(x, 24.) can return 24. on GPUs
  // whose division is a reciprocal multiply, reading outside the
  // texture, so a pearl next to the seam could show the wrong colour,
  // mostly while a turn crosses it.
  ivec2 ic = ivec2(floor(cell + .5)); int n = int(N + .5);
  // % only on non-negative ints: GLSL leaves % of negatives undefined,
  // which split the seam pearl in half on some GPUs (fix 12-09 v2)
  uint k = texelFetch(cols, ivec2((ic.x + 64 * n) % n, ic.y & 63), 0).r;
  if (k == 255u) return vec4(0.);  // hidden: drawn by the game canvas
  // bits 2..5 grain variant, 6..7 its quarter turns (12-11)
  float vr = float((k >> 2u) & 15u) + 16. * float(k >> 6u); k = k & 3u;
  if (pal < .5) return vec4(k == 0u ? vec3(1., .93, 1.) * .9 : PU * .55, vr);
  return vec4(k == 0u ? PU : (k == 1u ? LA * .8 : PK), vr);
}
// ball(), wood() and their noise: shared with the board (ballglsl.js)
${BALL_GLSL}
// Sphere shading (12-11 experiment): light from the screen's top left,
// in the pearl's own cell axes (LS, set per pixel in main); SHADE is
// defined at the top, before ball()
vec2 LS;
// a round pearl in its cell; its glow fades to nothing at the cell edge,
// so a turning cell never shows a square
float FW;  // one screen pixel in grid units, computed once per pixel
float CV;  // coverage of the last orb() (the wall shows through the rest)
vec3 orb(vec2 s, vec4 c4, float ta) {
  vec3 c = c4.rgb; CV = 0.;
  if (c4 == vec4(0.)) return vec3(0.);  // hidden cell: drawn by the game
#ifdef FLAT
  // flat discs like the board and thumbnails (12-10); since 12-11 the
  // same ball() as the in-level board (ballglsl.js), so both look alike
  bool light = c.g > .5;
  vec3 f = light ? ${v3(TLT)} : ${v3(TDK)}; // 12-10: livelier purple (was .29,.082,.455)
  // ta: the block's turn now; sl = the pearl's offset in unturned axes
  float cn = cos(ta), sn = sin(ta);
  vec2 sl = vec2(cn * s.x + sn * s.y, -sn * s.x + cn * s.y);
  // the grain turns with the pearl: its stored quarter turns (in c4.a)
  // plus the block's turn now (s is already turned by ta)
  float qa = floor(c4.a / 16.) * 1.5707963;
#if defined(BALLS3D)
  // BALLS3D (12-11, ballglsl.js): a real sphere in the shared ball().
  // A tunnel block turns about the wall normal (the cell's radial axis
  // y, the visible face looks along z down the tube), so the ball's
  // orientation is its variant's pose turned about y by its stored
  // quarter turns plus the live turn; every twist of a tunnel ball
  // shares that axis, so the stored quarters are its whole history.
  float sdv = mod(c4.a, 16.) + 1.;
  QB = qmul(qax(vec3(0., 1., 0.), qa + ta), qbase(sdv));
  vec2 sg = sl;
  // grain squeezed towards the rim where the log axis tips out of the
  // view: fade it there as on a smaller ball, so it never shimmers
  vec3 ex = qrot(QB, vec3(0., 0., 1.)); vec2 qq = sl / .44;
  float ff = 1. + length(ex.xy) * length(qq) / max(sqrt(max(0., 1. - dot(qq, qq))), .05);
#elif defined(GRAIN3D)
  // solid grain (12-11): the sphere point under this pixel (x around,
  // y radial, z towards the viewer) turned about the radial axis (y) by
  // the stored quarter turns plus the turn now; wood() reads its x, y,
  // so the board's pattern runs straight through the ball along z
  float th = qa + ta, ct = cos(th), st = sin(th);
  vec2 qq = sl / .44; float zq = sqrt(max(0., 1. - dot(qq, qq)));
  vec2 sg = vec2(ct * qq.x - st * zq, qq.y) * .44;
  // near the rim of a turned ball the grain is squeezed: fade it there
  // as on a smaller ball, so it never shimmers
  float ff = 1. + abs(st) * length(qq) / max(zq, .05);
#else
  float cq = cos(qa), sq = sin(qa);
  vec2 sg = vec2(cq * s.x - sq * s.y, sq * s.x + cq * s.y);
  float ff = 1.;
#endif
#ifdef WOOD
  // grain only where a pearl is big enough to show it (FW: grid units
  // per pixel); .6: subtler behind the menu
  float gk = .6 * smoothstep(.07, .025, FW * ff), seed = mod(c4.a, 16.) + 1.;
#else
  float gk = 0., seed = 0.;
#endif
  vec4 bl = ball(sl, sg, f, light, seed, LS, FW, gk); CV = bl.a;
  return bl.rgb * FLAT_DIM;
#else
  float d = length(s) - .36; float fw = FW;
  float fill = smoothstep(fw, -fw, d);
  float rim = smoothstep(fw, -fw, abs(d + .07) - .025);
  float glow = exp(-max(d, 0.) * 12.) * smoothstep(.13, .0, d);
  CV = fill;
  return c * (fill * .45 + rim * .65 + glow * .3);
#endif
}
#ifdef WALL
// The wooden tube (TUNNEL_WOOD_WALL). w: cell units (x around, y along
// depth); fw: one screen pixel in cell units. Staves WALL_STAVE cells
// wide, planks WALL_PLANK long with staggered butt joints; flat-sawn
// grain runs along depth. Seeds come from bounded stave/plank ids, so
// nothing loses precision after hours of flight.
vec3 wall(vec2 w, float fw) {
  const float SW = ${WALL_STAVE.toFixed(1)}, PL = ${WALL_PLANK.toFixed(1)};
  int ns = int(N / SW + .5);
  float sx = floor(w.x / SW); float u = w.x / SW - sx;
  int si = (int(sx) + 64 * ns) % ns;  // stave id; the atan seam is a joint
  float fs = float(si);
  float yy = w.y + gh(fs + 1., 3.) * PL;  // staggered plank ends
  float py = floor(yy / PL); float v = yy - py * PL;  // 0..PL in the plank
  float pid = float(((int(py) % 64) + 64) % 64);
  float sd = fs * 7.31 + pid * 1.37 + 1.;
  float xs = (u - .5) * SW;  // cells across the stave
  // flat-sawn grain: long ellipses along depth, gently wobbling
  float cx = (gh(sd, 1.) - .5) * 2.4, cy = (gh(sd, 2.) - .5) * PL;
  float wob = vn(vec2(xs * .9 + sd, v * .18)) * .55
    + vn(vec2(xs * 3., v * .7 + sd)) * .08;
  float d = length(vec2(xs + cx, (v - PL * .5 + cy) * .09)) + wob;
  const float fq = 16.;  // rings ~.4 cell apart, like the board's density
  float ring = .5 + .5 * sin(d * fq + sd); float late = ring * ring * ring;
  // mip-like: rings flatten to their mean (.31) as a period nears 3 px
  float gr = smoothstep(3.5, 1.5, fw * fq);
  float fl = vn(vec2(xs * 22. + sd, v * 2.)) * .12;
  float fg = smoothstep(.05, .02, fw);  // fleck: ~8 per cell across
  float k = 1. - .3 * mix(.31, late, gr) - mix(.06, fl, fg);
  k *= .9 + .15 * gh(sd, 4.);  // tone per plank
  // dark joints between staves and plank ends, never thinner than ~1 px
  float jw = max(.03, fw * .7);
  float ju = min(u, 1. - u) * SW, jv = min(v, PL - v);
  float joint = max(smoothstep(jw + fw, jw - fw, ju),
    smoothstep(jw + fw, jw - fw, jv));
  joint *= smoothstep(.3, .12, fw);  // joints fade out deep in the tube
  k *= 1. - .5 * joint;
  return vec3(42., 27., 16.) / 255. * k;
}
#endif
void main() {
  vec2 p = (gl_FragCoord.xy - .5 * R) / R.y * 2. * zoom;
  float cr = cos(roll), sr = sin(roll); p = vec2(cr * p.x - sr * p.y, sr * p.x + cr * p.y);
  float r = length(p);
  FW = N / (TAU * max(r, 1e-3)) * 2. / R.y;
  // log-polar: round pearls stay round at every depth
  vec2 w = vec2(atan(p.y, p.x) / TAU * N, log(r + 1e-4) * N / TAU + trav);
  { // the screen's top-left light in this pixel's cell axes
    vec2 Ls = normalize(vec2(-.6, .8)); Ls = vec2(cr * Ls.x - sr * Ls.y, sr * Ls.x + cr * Ls.y);
    vec2 rd = p / max(r, 1e-4); LS = vec2(dot(Ls, vec2(-rd.y, rd.x)), dot(Ls, rd)); }
  vec3 col = vec3(0.); float cov = 0.;
  vec2 cell = floor(w + .5);
  bool moving = false;
  for (int k = 0; k < 3; k++) {
    if (tw[k].w < 0.) continue;
    vec2 q = w - tw[k].xy; q.x = wrapx(q.x);
    vec2 qc = cell - tw[k].xy; qc.x = wrapx(qc.x);
    if (max(abs(qc.x), abs(qc.y)) < 1.5) moving = true;  // its pearl is turning
    float a = tw[k].z, c = cos(a), s = sin(a);
#ifdef LINEAR
    // straight-line twist (12-11): the ball from offset cc sits on the
    // chord between its cells after kq and kq+1 quarter turns (the
    // circular path put it at R(-a)cc); its grain still turns by a
    float u = a / 1.5707963, kq = floor(u + 1e-5), f = u - kq;
    float c0 = cos(kq * 1.5707963), s0 = sin(kq * 1.5707963);
    for (int j = 0; j < 9; j++) {
      vec2 cc = vec2(float(j % 3) - 1., float(j / 3) - 1.);
      vec2 p0 = floor(vec2(c0 * cc.x + s0 * cc.y, -s0 * cc.x + c0 * cc.y) + .5);
      vec2 sv = q - mix(p0, vec2(p0.y, -p0.x), f);
      if (dot(sv, sv) > .5) continue;
      vec2 sl = vec2(c * sv.x - s * sv.y, s * sv.x + c * sv.y);
      col = max(col, orb(sl, colour(tw[k].xy + cc), a) * (1. + hl * tw[k].w));
      cov = max(cov, CV);
    }
#else
    vec2 qr = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    vec2 cc = floor(qr + .5);
    if (max(abs(cc.x), abs(cc.y)) < 1.5)
      { col = max(col, orb(qr - cc, colour(tw[k].xy + cc), a) * (1. + hl * tw[k].w));
        cov = max(cov, CV); }
#endif
  }
  if (!moving) { col = max(col, orb(w - cell, colour(cell), 0.)); cov = max(cov, CV); }
  col *= smoothstep(0., .45, r) * gain;
#ifdef WALL
  // the wall behind the balls, in the same (zoomed) coordinates, so it
  // dives with the tunnel and fades with gain; fog darkens it with depth
  float fog = smoothstep(0., .9, r);
  col += wall(w, FW * zoom) * fog * gain * (1. - cov);
#endif
  o = vec4(min(col, 1.), 1.);
}`;
const eio = (x) => { x = Math.min(1, Math.max(0, x));
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2; };

const mod = (a, n) => ((a % n) + n) % n;
// random grain variant (bits 2..5, < 15 so 255 stays 'hidden') and
// quarter turns (bits 6..7)
const woodBits = () => (Math.floor(Math.random() * 15) << 2)
  | (Math.floor(Math.random() * 4) << 6);
const at = (T, x, y) => T.data[mod(y, D) * T.N + mod(x, T.N)];
const set = (T, x, y, v) => { T.data[mod(y, D) * T.N + mod(x, T.N)] = v; };
function travAt(o, t) {
  // negative: rows move outward from the centre = flying into the tunnel
  if (!o.step) return -o.speed * t;
  return -(Math.floor(t / o.P) + eio((t % o.P) / o.P / 0.4));
}
function frame(T, t, extra = 0) {
  const { o, gl, U } = T; const vt = T.vt; const trav = travAt(o, vt) - extra;
  T.trav = trav; T.roll = o.roll ? o.roll(vt) : 0;
  const turnS = o.turn || 0.9;
  fillRows(T, trav);
  frameTurns(T, t, turnS, trav);
  if (T.dirty) {
    gl.bindTexture(gl.TEXTURE_2D, T.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8UI, T.N, D, 0, gl.RED_INTEGER, gl.UNSIGNED_BYTE, T.data);
    T.dirty = false;
  }
  const tw = new Float32Array(12).fill(-1);
  T.turns.forEach((u, k) => {
    // test hook: window.tunnelTwistHold = 0..1 freezes every turn there
    const hold = window.tunnelTwistHold;
    const x = hold != null ? hold : (t - u.t0) / turnS;
    tw.set([u.x, u.y, u.dir * eio(x) * Math.PI / 2, Math.sin(Math.PI * Math.min(1, x))], k * 4);
  });
  gl.uniform4fv(U('tw'), tw);
  gl.uniform1f(U('trav'), trav);
  gl.uniform1f(U('roll'), T.roll);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
}
function fillRows(T, trav) {
  const { o, N } = T;
  // fresh random rows entering the visible depth range; the range
  // follows the dive zoom, otherwise rows seen deep in the dive were
  // filled late and their pearls changed colour on screen (fix 12-09)
  const z = T.zoom || 1;
  const lo = Math.floor(Math.log(0.02 * z) * N / (2 * Math.PI) + trav) - 3;
  const hi = Math.ceil(Math.log(2.6 * z) * N / (2 * Math.PI) + trav) + 3;
  for (let y = lo; y <= hi; y++) {
    if (T.rowOf[mod(y, D)] === y) continue;
    T.rowOf[mod(y, D)] = y; T.dirty = true;
    for (let x = 0; x < N; x++) {
      const h = Math.random(); set(T, x, y, (o.pal ? (h < 0.45 ? 0 : h < 0.75 ? 1 : 2) : (h < 0.5 ? 0 : 1))
        | (TUNNEL_WOOD ? woodBits() : 0));
    }
  }
}
function frameTurns(T, t, turnS, trav) {
  const { o, N } = T;
  // start a turn now and then, on a block at mid depth
  if (t >= T.next && T.turns.length < o.M && T.sp >= 1) {
    const wy = Math.round(Math.log(0.55) * N / (2 * Math.PI) + trav + (Math.random() - 0.5) * 2);
    for (let tries = 0; tries < 10; tries++) {
      const cx = Math.floor(Math.random() * N);
      const clash = T.turns.some((u) => Math.abs(mod(u.x - cx + N / 2, N) - N / 2) < 3
        && Math.abs(u.y - wy) < 3);
      if (!clash) { T.turns.push({ x: cx, y: wy, dir: Math.random() < 0.5 ? -1 : 1, t0: t }); break; }
    }
    T.next = o.step ? (Math.floor(t / o.P) + 1.45) * o.P : t + o.P / o.M * (0.7 + Math.random() * 0.6);
  }
  // finished turns move the pearls in the grid for good
  T.turns = T.turns.filter((u) => {
    if (window.tunnelTwistHold != null || t - u.t0 < turnS) return true;
    const a = u.dir * Math.PI / 2; const c = Math.round(Math.cos(a)); const s = Math.round(Math.sin(a));
    const old = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) old.push(at(T, u.x + dx, u.y + dy));
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const sx = c * dx - s * dy; const sy = s * dx + c * dy; // same map as the shader
      const ov = old[(sy + 1) * 3 + (sx + 1)]; // the grain keeps its turn
      set(T, u.x + dx, u.y + dy, ov === 255 || !TUNNEL_WOOD ? ov
        : (ov & 63) | ((((ov >> 6) + u.dir) & 3) << 6));
    }
    T.dirty = true; return false;
  });
}

// Dive (Grigory 12-09): opening a level zooms the tunnel into its dark
// centre until the screen is black; going back zooms out again.
// DIVE_MS is the length of the dive; dive 0 = menus, 1 = dark.
const DIVE_MS = 1400;
let dive = 0, diveTo = 0, diveExtra = 0;
const ease = (x) => x * x * (3 - 2 * x);

const run = { u: 1, to: 1, ms: 600 };   // u 1 = full speed, 0 = stopped
const fade = { v: 1, to: 1, ms: 700 };  // brightness of the tunnel balls
const view = { w: 1, h: 1, dpr: 1 };    // shader canvas size, device px
// Screen spot of cell (cx, cy) in CSS px (inverse of the shader's
// mapping, zoom 1): centre x, y, cell size s, ball radius rad, and the
// shader's brightness there (gain times the centre vignette).
function ballAt(T, cx, cy) {
  const { N, o } = T; const TAU = 2 * Math.PI;
  const r = Math.exp((cy - T.trav) * TAU / N); const a = cx / N * TAU;
  const px = r * Math.cos(a); const py = r * Math.sin(a);
  const c = Math.cos(-T.roll); const sn = Math.sin(-T.roll);
  const qx = c * px - sn * py; const qy = sn * px + c * py;
  const { w, h, dpr } = view;
  const s = r * TAU / N * h / 2 / dpr;
  const v = Math.min(1, Math.max(0, r / 0.45));
  return { x: (qx / 2 * h + w / 2) / dpr, y: (h - (qy / 2 * h + h / 2)) / dpr,
    s, rad: s * (FLAT_TUNNEL ? 0.44 : 0.36), bright: o.gain * v * v * (3 - 2 * v) };
}
// Balls fully on screen, not in a turning block: {cx, cy, k, ...ballAt}.
function visibleBalls(T) {
  const { N } = T; const out = [];
  const W = view.w / view.dpr; const H = view.h / view.dpr;
  const lo = Math.floor(Math.log(0.02) * N / (2 * Math.PI) + T.trav);
  const hi = Math.ceil(Math.log(2.6) * N / (2 * Math.PI) + T.trav);
  for (let cy = lo; cy <= hi; cy++) for (let cx = 0; cx < N; cx++) {
    const k = at(T, cx, cy); if (k === 255) continue;
    if (T.turns.some((u) => Math.abs(mod(u.x - cx + N / 2, N) - N / 2) < 2
      && Math.abs(u.y - cy) < 2)) continue;
    const b = ballAt(T, cx, cy);
    if (b.x - b.s / 2 < 0 || b.y - b.s / 2 < 0 || b.x + b.s / 2 > W
      || b.y + b.s / 2 > H) continue;
    out.push({ cx: mod(cx, N), cy, k: k & 3, ...b });
  }
  return out;
}

// Fast first load (12-10): the program compiles without blocking
// (KHR_parallel_shader_compile, polled each frame); until it has
// linked, a plain 2D canvas draws the same tunnel (same pearls, same
// flight, flat discs, no turns), then crossfades into the shader over
// STILL_FADE_MS. startTunnelBg() is idempotent, so index.html can start
// it before main.js has loaded. FAST_START = false: compile and link
// synchronously as before (the page waits for the shader).
const FAST_START = true;
const STILL_FADE_MS = 300;
// test hook: ?shaderdelay=ms pretends the compile takes that long
const SHADER_DELAY = +new URLSearchParams(location.search).get('shaderdelay') || 0;
let started = null;
// Wooden still (12-11, Grigory: the first half second showed flat,
// single-colour balls before the shaded wood appeared): the 2D still
// paints each ball like ballglsl.js ball(): flat theme disc, wood grain
// (multiply, strength as the shader's gk), sphere shade from the
// screen's top-left light (multiply) and the GLOSS highlight. false:
// flat discs as before (12-10).
const STILL_WOOD = true;
const SPR = 64;                  // still sprite size, device px
const SPR_R = SPR / 2.2;         // ball radius in it (sprites reach 1.1 r)
// the shader's wood(), same numbers (ballglsl.js; main.js woodGrain())
const fr = (v) => v - Math.floor(v);
const hs = (x, y) => fr(Math.sin(x * 127.1 + y * 311.7) * 43758.5);
function vn(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y); const fx = x - ix, fy = y - iy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  return (hs(ix, iy) * (1 - u) + hs(ix + 1, iy) * u) * (1 - v)
    + (hs(ix, iy + 1) * (1 - u) + hs(ix + 1, iy + 1) * u) * v;
}
function woodAt(X0, Y0, seed) {   // X0, Y0: -1..1 over the disc
  const gh = (k) => fr(Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453);
  const an = gh(1) * 6.2832; const ca = Math.cos(an), sa = Math.sin(an);
  const X = ca * X0 - sa * Y0, Y = sa * X0 + ca * Y0;
  const cd = 2.4 + 0.6 * gh(2), st = 3.2, fq = 12, wob = 0.25 + 0.25 * gh(5);
  const tone = 0.95 + 0.1 * gh(6), o = gh(7) * 50, cy = (gh(8) - 0.5) * 1.2;
  const w = vn(X * 2.2 + o, Y * 2.2) * wob + vn(X * 7, Y * 7 + o) * 0.08;
  const d = Math.hypot(X + cd, (Y + cy) * st) + w;
  const ring = 0.5 + 0.5 * Math.sin(d * fq + o);
  return [tone, ring * ring * ring, vn(X * 30 + o, Y * 4) * 0.12];
}
// grain multiplier as in ballglsl.js wood(), light or dark wood
const grainOf = ([tone, late, fl], light) =>
  Math.min(1, tone * (1 - (light ? 0.17 : 0.3) * late - fl * (light ? 0.6 : 1)));
let stillSpr = null;
function sprite(fn, n = SPR) {
  const c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'); const im = g.createImageData(n, n);
  const nr = n / 2.2; // ball radius, as SPR_R
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const X = (x + 0.5 - n / 2) / nr, Y = (y + 0.5 - n / 2) / nr;
    const i = (y * n + x) * 4;
    const v = fn(X, Y, Math.hypot(X, Y), i >> 2); if (!v) continue;
    im.data[i] = im.data[i + 1] = im.data[i + 2] = 255 * v[0];
    im.data[i + 3] = 255 * v[1];
  }
  g.putImageData(im, 0, 0); return c;
}
function stillSprites() {
  if (stillSpr) return stillSpr;
  const t0 = performance.now();
  // grey grain multipliers per variant (seed 1..15) and colour, as discs
  // reaching 1.1 r (over black outside the ball, short of the
  // neighbours), so they can turn freely
  const disc = (f) => (X, Y, d, i) => (d < 1.1 ? [f(X, Y, i), 1] : null);
  // one wood evaluation per variant feeds both the light and dark sprite
  const grain = [[null], [null]];
  if (!GRAIN3D) for (let k = 1; k < 16; k++) {
    const raw = [];
    grain[0].push(sprite(disc((X, Y, i) => grainOf(raw[i] = woodAt(X, Y, k), true))));
    grain[1].push(sprite(disc((X, Y, i) => grainOf(raw[i], false))));
  }
  // GRAIN3D: the shader shows a ball turned by q quarters about its
  // radial axis, so q = 1, 3 show the end of the solid grain and q = 2
  // the q = 0 sprite mirrored (drawStill flips it); sprites in cell axes
  // (sprite y = outward). End-grain sprites at half size: the still is
  // on screen for well under a second and its build delays first paint.
  const grain3 = GRAIN3D ? [[null], [null]] : null;
  if (GRAIN3D) for (let k = 1; k < 16; k++) {
    const L4 = [], D4 = [];
    for (let q = 0; q < 4; q++) {
      if (q === 2) { L4.push(L4[0]); D4.push(D4[0]); continue; }
      const st = [0, 1, 0, -1][q]; const raw = [];
      const at3 = (X, Y) => { const z = Math.sqrt(Math.max(0, 1 - X * X - Y * Y));
        return woodAt(q ? -st * z : X, Y, k); };
      const n = q ? SPR / 2 : SPR;
      L4.push(sprite(disc((X, Y, i) => grainOf(raw[i] = at3(X, Y), true)), n));
      D4.push(sprite(disc((X, Y, i) => grainOf(raw[i], false)), n));
    }
    grain3[0].push(L4); grain3[1].push(D4);
  }

  const L = [-0.45, -0.6, 0.66]; const ln = Math.hypot(...L);
  const Lx = L[0] / ln, Ly = L[1] / ln, Lz = L[2] / ln;
  const hn = Math.hypot(Lx, Ly, Lz + 1);
  const ex = Math.max(30 * GLOSS, 1);
  const lit = (X, Y, d) => { const q = Math.min(d, 1); const k = d > 1 ? 1 / d : 1;
    const qx = X * k, qy = Y * k; const z = Math.sqrt(Math.max(0, 1 - q * q));
    return [qx * Lx + qy * Ly + z * Lz, qx * Lx + qy * Ly + z * (Lz + 1), z]; };
  const shade = sprite((X, Y, d) => { if (d >= 1.1) return null;
    const [dif, , z] = lit(X, Y, d);
    return [(0.62 + 0.38 * Math.max(dif, 0)) * (0.85 + 0.15 * z), 1]; });
  const hi = sprite((X, Y, d) => { if (d >= 1) return null;
    const [, h] = lit(X, Y, d);
    return [1, 0.22 * GLOSS * Math.pow(Math.max(h / hn, 0), ex)]; });
  stillSpr = { grain, grain3, shade, hi };
  window.tunnelStillSprMs = performance.now() - t0; // build cost probe
  return stillSpr;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t); };
// One 2D frame of the tunnel at zoom 1 (fill colours times FLAT_DIM,
// gain and the centre vignette per ball), wooden if STILL_WOOD.
function drawStill(T, g, gain) {
  const { w, h, dpr } = view;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  if (gain <= 0) return;
  const k = FLAT_DIM * gain;
  const LT = TLT, DK = TDK; // themes 12-11
  const css = (c, v) => `rgb(${c.map((x) => Math.round(255 * Math.min(1,
    x * v))).join(',')})`;
  const S = STILL_WOOD ? stillSprites() : null;
  const { N } = T;
  const lo = Math.floor(Math.log(0.02) * N / (2 * Math.PI) + T.trav);
  const hi = Math.ceil(Math.log(2.6) * N / (2 * Math.PI) + T.trav);
  for (let cy = lo; cy <= hi; cy++) {
    const b0 = ballAt(T, 0, cy);
    if (b0.rad * dpr < 0.3) continue;
    for (let cx = 0; cx < N; cx++) {
      const raw = at(T, cx, cy); if (raw === 255) continue; const c = raw & 3;
      const b = ballAt(T, cx, cy);
      const x = b.x * dpr, y = b.y * dpr, r = b.rad * dpr;
      const kb = k * b.bright / T.o.gain;
      g.fillStyle = css(c === 0 ? LT : DK, kb);
      g.beginPath(); g.arc(x, y, r, 0, 2 * Math.PI); g.fill();
      if (!S || r < 1) continue;
      const sz = r * 1.1 * 2; // sprite edge on screen
      // grain: turns with the cell (screen angle a + roll) and the
      // pearl's stored quarter turns; strength as the shader's gk
      const seed = TUNNEL_WOOD ? ((raw >> 2) & 15) + 1 : 0;
      const gk = 0.6 * sstep(0.07, 0.025, 1 / (b.s * dpr));
      if (seed && gk > 0.01) {
        const a = cx / N * 2 * Math.PI - T.roll;
        const q = S.grain3 ? 0 : (raw >> 6) * Math.PI / 2;
        g.save(); g.translate(x, y);
        // sprite axes = the grain's axes (sg); cell axes on the canvas:
        // tangent (-sin a, -cos a), outward (cos a, -sin a)
        const tx = -Math.sin(a), ty = -Math.cos(a), rx = Math.cos(a), ry = -Math.sin(a);
        const cq = Math.cos(q), sq = Math.sin(q);
        // s = R(-q) sg: s.x = cq u + sq v, s.y = -sq u + cq v
        g.transform(cq * tx - sq * rx, cq * ty - sq * ry,
          sq * tx + cq * rx, sq * ty + cq * ry, 0, 0);
        if (S.grain3 && raw >> 6 === 2) g.scale(-1, 1);  // q = 2: mirror of q = 0
        g.globalCompositeOperation = 'multiply'; g.globalAlpha = gk;
        g.drawImage(S.grain3 ? S.grain3[c === 0 ? 0 : 1][seed][raw >> 6]
          : S.grain[c === 0 ? 0 : 1][seed], -sz / 2, -sz / 2, sz, sz);
        g.restore();
      }
      g.globalCompositeOperation = 'multiply'; g.globalAlpha = 1;
      g.drawImage(S.shade, x - sz / 2, y - sz / 2, sz, sz);
      g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, kb);
      g.drawImage(S.hi, x - sz / 2, y - sz / 2, sz, sz);
      g.globalAlpha = 1;
    }
  }
}

export function startTunnelBg() {
  if (started) return started;
  const cv = document.createElement('canvas');
  cv.id = 'bgshader'; cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.style, { position: 'fixed', inset: '0', width: '100%',
    height: '100%', zIndex: '-1', pointerEvents: 'none' });
  const ocean = document.getElementById('ocean');
  if (ocean) ocean.after(cv); else document.body.prepend(cv);
  started = cv;
  // GL context creation can block the main thread for tens of ms: with
  // FAST_START it waits until the first paint (text and 2D still) is on
  // screen
  let gl = null; let par = null; let pr = null; let vsh = null; let fsh = null;
  const uloc = {};
  const U = (n) => (n in uloc ? uloc[n] : (uloc[n] = gl.getUniformLocation(pr, n)));
  const o = TUNNEL; const N = o.N;
  const T = { o, gl: null, pr: null, U, N, tex: null, data: new Uint8Array(N * D),
    rowOf: new Array(D).fill(null), turns: [], next: 1, dirty: true,
    vt: 0, sp: 1, trav: 0, roll: 0, ready: false, failed: false };
  function initGL() {
    gl = cv.getContext('webgl2');
    if (!gl) { T.failed = true; cv.remove(); return; }
    par = FAST_START && gl.getExtension('KHR_parallel_shader_compile');
    const mk = (type, src) => { const s = gl.createShader(type);
      gl.shaderSource(s, src); gl.compileShader(s); return s; };
    pr = gl.createProgram();
    vsh = mk(gl.VERTEX_SHADER, VS); fsh = mk(gl.FRAGMENT_SHADER, FS);
    gl.attachShader(pr, vsh); gl.attachShader(pr, fsh);
    gl.bindAttribLocation(pr, 0, 'v');
    gl.linkProgram(pr);
    T.gl = gl; T.pr = pr;
  }
  // everything that touches the program waits until it has linked
  function setup() {
    T.ready = true;
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
      console.error('tunnelbg', gl.getShaderInfoLog(fsh)
        || gl.getShaderInfoLog(vsh) || gl.getProgramInfoLog(pr));
    }
    window.tunnelOk = T.ready ? gl.getProgramParameter(pr, gl.LINK_STATUS) : null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
      gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(U('N'), N); gl.uniform1f(U('pal'), o.pal);
    gl.uniform1f(U('hl'), o.hl); gl.uniform1f(U('gain'), o.gain);
    gl.uniform1i(U('cols'), 0);
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    T.tex = tex; T.dirty = true;
    performance.mark('tunnel-shader-ready');
  }
  // the 2D stand-in, on its own canvas just above the shader canvas
  let still = null; let stillG = null; let fadeAt = 0;
  if (FAST_START) {
    still = document.createElement('canvas');
    still.id = 'tunnelstill'; still.setAttribute('aria-hidden', 'true');
    Object.assign(still.style, { position: 'fixed', inset: '0', width: '100%',
      height: '100%', zIndex: '-1', pointerEvents: 'none',
      transition: `opacity ${STILL_FADE_MS}ms cubic-bezier(.33,1,.68,1)` });
    cv.after(still); stillG = still.getContext('2d', { alpha: false });
    requestAnimationFrame(() => setTimeout(initGL, 0));
  } else {
    initGL(); if (!gl) return null;
    setup();
  }
  let firstDraw = false;
  const t0 = performance.now();
  // Adaptive resolution (polish 12-11): on a slow phone GPU the tunnel
  // shader at 2x density drops frames. While the tunnel is live, if the
  // mean frame interval over ~1 s exceeds 22 ms, step the density cap
  // down (2 -> 1.5 -> 1.25 -> 1); it never rises again in a visit.
  // ADAPTIVE_DPR = false restores the fixed cap of 2.
  const ADAPTIVE_DPR = true;
  const DPR_STEPS = [2, 1.5, 1.25, 1];
  const ad = { k: 0, n: 0, sum: 0 };
  function adapt(dtMs, live) {
    if (!ADAPTIVE_DPR || !live || dtMs > 100) { ad.n = 0; ad.sum = 0; return; }
    ad.n++; ad.sum += dtMs;
    if (ad.n < 60) return;
    if (ad.sum / ad.n > 22 && ad.k < DPR_STEPS.length - 1) ad.k++;
    ad.n = 0; ad.sum = 0;
  }
  window.tunnelDpr = () => DPR_STEPS[ad.k];
  function loop(now) {
    const dpr = Math.min(window.devicePixelRatio || 1, DPR_STEPS[ad.k]);
    const w = Math.round(innerWidth * dpr); const h = Math.round(innerHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; loop.dark = false; }
    const rawDt = now - (loop.last || now);
    const dt = Math.min(0.05, rawDt / 1000); loop.last = now;
    view.w = w; view.h = h; view.dpr = dpr;
    // poll the compile; without the extension, link on the second
    // frame, after the still has been painted once
    if (!T.ready && gl && loop.n > 0 && now - t0 >= SHADER_DELAY && (!par
      || gl.getProgramParameter(pr, par.COMPLETION_STATUS_KHR))) setup();
    loop.n = (loop.n || 0) + 1;
    dive += Math.sign(diveTo - dive) * Math.min(Math.abs(diveTo - dive), dt * 1000 / DIVE_MS);
    const e = ease(dive);
    diveExtra += dt * 6 * e;                       // rush in while diving
    // stop/start ramp and fade of the visible balls (level morph)
    run.u += Math.sign(run.to - run.u)
      * Math.min(Math.abs(run.to - run.u), dt * 1000 / run.ms);
    T.sp = ease(run.u);
    T.vt += dt * T.sp;
    fade.v += Math.sign(fade.to - fade.v)
      * Math.min(Math.abs(fade.to - fade.v), dt * 1000 / fade.ms);
    T.zoom = Math.exp(-3.2 * e);
    const gain = o.gain * (1 - e) * ease(fade.v);
    const live = (dive < 1 || diveTo < 1) && (fade.v > 0 || fade.to > 0 || T.sp > 0);
    adapt(rawDt, live && T.ready && dive === 0 && !document.hidden);
    // Perf (polish 12-11): fully dived (inside a level) the tunnel is
    // black; clear once and then skip all GL work until it lives again.
    if (T.ready && !live && loop.dark && !still) { loop.t = (now - t0) / 1000;
      requestAnimationFrame(loop); return; }
    loop.dark = T.ready && !live;
    if (T.ready) {
      gl.viewport(0, 0, w, h); gl.uniform2f(U('R'), w, h);
      gl.uniform1f(U('zoom'), T.zoom);   // the dark centre fills the screen
      gl.uniform1f(U('gain'), gain);
      if (live) frame(T, (now - t0) / 1000, diveExtra);
      else { gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT); }
      if (!firstDraw) { firstDraw = true; performance.mark('tunnel-first-draw');
        if (still) { fadeAt = now + 2 * 16; } }
    } else {
      // no turns yet: the still cannot draw them
      T.trav = travAt(o, T.vt) - diveExtra; T.roll = o.roll ? o.roll(T.vt) : 0;
      fillRows(T, T.trav);
    }
    if (still) {
      if (still.width !== w || still.height !== h) { still.width = w; still.height = h; }
      // the 2D still knows no zoom: hide it once a dive starts
      drawStill(T, stillG, dive > 0 ? 0 : gain);
      if (!loop.stillMark) { loop.stillMark = true; performance.mark('tunnel-still'); }
      // crossfade once the shader frame is on screen
      if (fadeAt && now >= fadeAt && still.style.opacity !== '0') still.style.opacity = '0';
      if (fadeAt && now >= fadeAt + STILL_FADE_MS + 50) { still.remove(); still = null; }
    }
    loop.t = (now - t0) / 1000;
    requestAnimationFrame(loop);
  }
  loop(t0);
  window.tunnelDive = (on) => { diveTo = on ? 1 : 0; };
  // Level morph hooks (Grigory 12-09): stop/start the flight, fade the
  // tunnel, list the visible balls, hide cells (drawn by the game
  // canvas meanwhile) and give them back with new colours.
  window.tunnelStop = (on, ms) => { run.to = on ? 0 : 1; run.ms = ms; };
  window.tunnelFade = (on, ms) => { fade.to = on ? 1 : 0; fade.ms = ms; };
  window.tunnelSpeed = () => T.sp;
  window.tunnelState = () => ({ sp: T.sp, fade: fade.v, fadeTo: fade.to,
    run: run.u, dive, trav: T.trav, extra: diveExtra, zoom: T.zoom });
  window.tunnelBallAt = (cx, cy) => ballAt(T, cx, cy);
  window.tunnelBalls = () => visibleBalls(T);
  window.tunnelHide = (cells) => {
    for (const [x, y] of cells) set(T, x, y, 255);
    T.dirty = true;
  };
  window.tunnelShow = (cells, ks) => {
    cells.forEach(([x, y], i) => set(T, x, y, ks[i]
      | (TUNNEL_WOOD ? woodBits() : 0)));
    T.dirty = true;
  };
  // Way back after a dive (Grigory 12-09): jump from the dark dive
  // straight to a stopped, unzoomed, invisible tunnel, ready for the
  // board's balls to fly back into it.
  window.tunnelFromDark = () => {
    dive = 0; diveTo = 0; run.u = 0; run.to = 0; T.sp = 0;
    fade.v = 0; fade.to = 0;
    T.zoom = 1;
    if (!T.ready) { T.trav = travAt(o, T.vt) - diveExtra; T.roll = o.roll ? o.roll(T.vt) : 0;
      fillRows(T, T.trav); return; }
    gl.uniform1f(U('zoom'), 1); gl.uniform1f(U('gain'), 0);
    frame(T, loop.t || 0, diveExtra);  // positions for tunnelBalls()
  };
  // Way back from a level (Grigory 12-11): no backward pull. While the
  // screen is dark, jump to the normal cruising state (dive 0, zoom 1)
  // and fade the tunnel in; diveExtra and the clock are untouched, so
  // the flight only ever moves forward. RETURN_SNAP = false in main.js
  // restores the old zoom-out (tunnelDive(false)).
  window.tunnelReturn = (ms) => {
    dive = 0; diveTo = 0; T.zoom = 1;
    run.u = 1; run.to = 1;
    fade.v = 0; fade.to = 1; fade.ms = ms;
    if (T.ready) gl.uniform1f(U('zoom'), 1);
  };
  window.tunnelDiveLevel = () => dive;
  window.tunnelOk = T.ready ? gl.getProgramParameter(pr, gl.LINK_STATUS) : null;
  window.tunnelTurns = () => T.turns.length;
  window.tunnelTurnSpots = () => T.turns.map((u) => ballAt(T, u.x, u.y)); // test hook
  return cv;
}
