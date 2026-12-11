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
const VS = `#version 300 es
in vec2 v; void main() { gl_Position = vec4(v, 0., 1.); }`;
// Flat tunnel pearls (Grigory 12-10), matching the board's
// PREVIEW_LOOK discs. false: the rimmed glowing orbs.
const FLAT_TUNNEL = true;
const FLAT_DIM = 0.8;
// Wood grain (12-11 experiment, with main.js WOOD_GRAIN): each tunnel
// pearl carries a random grain variant (texel bits 2..5, colour in bits
// 0..1); the grain fades out on small, deep pearls. false: plain discs.
const TUNNEL_WOOD = true; // tunnel brightness, so the menu text stays readable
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
float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hs(i), hs(i + vec2(1., 0.)), u.x),
    mix(hs(i + vec2(0., 1.)), hs(i + vec2(1., 1.)), u.x), u.y); }
// same grain as main.js woodGrain()/grainParams(), seeded per pearl
float gh(float seed, float k) { return fract(sin(seed * 12.9898 + k * 78.233) * 43758.5453); }
float wood(vec2 s, float seed, bool light) {
  vec2 P0 = s / .44; float an = gh(seed, 1.) * 6.2832;
  float ca = cos(an), sa = sin(an);
  vec2 P = vec2(ca * P0.x - sa * P0.y, sa * P0.x + ca * P0.y);
  // one wood, one scale (12-11 v3, as main.js grainParams)
  float cd = 2.4 + .6 * gh(seed, 2.), st = 3.2;
  float fq = 12., wob = .25 + .25 * gh(seed, 5.);
  float tone = .95 + .1 * gh(seed, 6.), o = gh(seed, 7.) * 50.;
  float cy = (gh(seed, 8.) - .5) * 1.2;
  float w = vn(P * 2.2 + vec2(o, 0.)) * wob + vn(P * 7. + vec2(0., o)) * .08;
  float d = length(vec2(P.x + cd, (P.y + cy) * st)) + w;
  float ring = .5 + .5 * sin(d * fq + o); float late = ring * ring * ring;
  float fl = vn(vec2(P.x * 30. + o, P.y * 4.)) * .12;
  return tone * (1. - (light ? .17 : .3) * late - fl * (light ? .6 : 1.));
}
// Sphere shading (12-11 experiment): light from the screen's top left,
// in the pearl's own cell axes (LS, set per pixel in main)
#define SHADE
vec2 LS;
// a round pearl in its cell; its glow fades to nothing at the cell edge,
// so a turning cell never shows a square
float FW;  // one screen pixel in grid units, computed once per pixel
vec3 orb(vec2 s, vec4 c4, float ta) {
  vec3 c = c4.rgb;
#ifdef FLAT
  // flat discs like the board and thumbnails (12-10): solid fill,
  // radius .44, a soft halo only around the light pearls
  float d = length(s) - .44; float fw = FW;
  float fill = smoothstep(fw, -fw, d);
  bool light = c.g > .5;
  vec3 f = light ? ${v3(TLT)} : ${v3(TDK)}; // 12-10: livelier purple (was .29,.082,.455)
#ifdef NOGLOW
  float halo = 0.;
#else
  float halo = light ? exp(-max(d, 0.) * 30.) * smoothstep(.06, .0, d) * .35 : 0.;
#endif
  vec3 f0 = f;
  // ta: the block's turn now; sl = the pearl's offset in unturned axes
  float cn = cos(ta), sn = sin(ta);
  vec2 sl = vec2(cn * s.x + sn * s.y, -sn * s.x + cn * s.y);
#ifdef WOOD
  // the grain turns with the pearl: its stored quarter turns (in c4.a)
  // plus the block's turn now (s is already turned by ta)
  float qa = floor(c4.a / 16.) * 1.5707963; float cq = cos(qa), sq = sin(qa);
  vec2 sg = vec2(cq * s.x - sq * s.y, sq * s.x + cq * s.y);
  // grain only where a pearl is big enough to show it (FW: grid units
  // per pixel; radius .44)
  f *= mix(1., wood(sg, mod(c4.a, 16.) + 1., light), .6 * smoothstep(.07, .025, FW)); // .6: subtler behind the menu
#endif
#ifdef SHADE
  vec2 q = sl / .44; float z = sqrt(max(0., 1. - dot(q, q)));
  vec3 L3 = normalize(vec3(LS * .75, .66));
  float dif = max(dot(vec3(q, z), L3), 0.);
  float spc = pow(max(dot(vec3(q, z), normalize(L3 + vec3(0., 0., 1.))), 0.), 30.);
  f = f * (.62 + .38 * dif) * (.85 + .15 * z) + .22 * spc;
#endif
  return (f * fill + f0 * halo * (1. - fill)) * FLAT_DIM;
#else
  float d = length(s) - .36; float fw = FW;
  float fill = smoothstep(fw, -fw, d);
  float rim = smoothstep(fw, -fw, abs(d + .07) - .025);
  float glow = exp(-max(d, 0.) * 12.) * smoothstep(.13, .0, d);
  return c * (fill * .45 + rim * .65 + glow * .3);
#endif
}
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
  vec3 col = vec3(0.);
  vec2 cell = floor(w + .5);
  bool moving = false;
  for (int k = 0; k < 3; k++) {
    if (tw[k].w < 0.) continue;
    vec2 q = w - tw[k].xy; q.x = wrapx(q.x);
    vec2 qc = cell - tw[k].xy; qc.x = wrapx(qc.x);
    if (max(abs(qc.x), abs(qc.y)) < 1.5) moving = true;  // its pearl is turning
    float a = tw[k].z, c = cos(a), s = sin(a);
    vec2 qr = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
    vec2 cc = floor(qr + .5);
    if (max(abs(cc.x), abs(cc.y)) < 1.5)
      col = max(col, orb(qr - cc, colour(tw[k].xy + cc), a) * (1. + hl * tw[k].w));
  }
  if (!moving) col = max(col, orb(w - cell, colour(cell), 0.));
  col *= smoothstep(0., .45, r) * gain;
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
    const x = (t - u.t0) / turnS;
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
    if (t - u.t0 < turnS) return true;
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
// One flat 2D frame of the tunnel, matching the shader's FLAT look at
// zoom 1 (fill colours times FLAT_DIM, gain and the centre vignette).
function drawStill(T, g, gain) {
  const { w, h, dpr } = view;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  if (gain <= 0) return;
  const k = FLAT_DIM * gain;
  const LT = TLT, DK = TDK; // themes 12-11
  const css = (c, v) => `rgb(${c.map((x) => Math.round(255 * Math.min(1,
    x * v))).join(',')})`;
  const { N } = T;
  const lo = Math.floor(Math.log(0.02) * N / (2 * Math.PI) + T.trav);
  const hi = Math.ceil(Math.log(2.6) * N / (2 * Math.PI) + T.trav);
  for (let cy = lo; cy <= hi; cy++) {
    const b0 = ballAt(T, 0, cy);
    if (b0.rad * dpr < 0.3) continue;
    for (let cx = 0; cx < N; cx++) {
      let c = at(T, cx, cy); if (c === 255) continue; c &= 3;
      const b = ballAt(T, cx, cy);
      g.fillStyle = css(c === 0 ? LT : DK, k * b.bright / T.o.gain);
      g.beginPath();
      g.arc(b.x * dpr, b.y * dpr, b.rad * dpr, 0, 2 * Math.PI); g.fill();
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
  function loop(now) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(innerWidth * dpr); const h = Math.round(innerHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const dt = Math.min(0.05, (now - (loop.last || now)) / 1000); loop.last = now;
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
    run: run.u, dive });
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
  window.tunnelDiveLevel = () => dive;
  window.tunnelOk = T.ready ? gl.getProgramParameter(pr, gl.LINK_STATUS) : null;
  window.tunnelTurns = () => T.turns.length;
  return cv;
}
