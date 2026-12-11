// Level backdrops: each group of levels gets its own slow backdrop
// shader, so reaching a new group shows a new sky. Bolder than the
// faint level space (levelspace.js), which stays the default and the
// fallback: a group mapped to 'space' (or a failed program) simply
// hides this canvas and the level space shows through.
//
// One WebGL2 context, all programs compiled up front without blocking
// (KHR_parallel_shader_compile when present); a program is used only
// once it has linked. Group changes crossfade inside the canvas;
// menus fade it out by CSS opacity. Half resolution, dpr <= 1,
// ~30 fps, paused when hidden, a still frame for reduced motion.
// Every backdrop dims itself over the board and stays far below a
// light pearl. Original code.
//
// Switches:
// - LEVEL_BG_SET: which backdrop each group shows. Any entry may be
//   'space' (the faint default) to revert that group.
// - PLAY_GROUP: Play levels per group (by Play list position).
// - BACKDROPS: one entry per shader; delete an entry to drop it (its
//   groups fall back to 'space').
// - URL ?bg=<name> forces one backdrop everywhere (comparison);
//   ?bg=space forces the default.

export const LEVEL_BG_SET = {
  learn: 'aurora',
  daily: 'nebula', // calmer than 'warp' (streaks read as busy); revert: 'warp'
  play: ['bokeh', 'caustics', 'lattice', 'nebula', 'ripples', 'ink'],
};
export const PLAY_GROUP = 5;
const FADE_MS = 1600; // crossfade between two backdrops
const FPS_MS = 32;    // ~30 fps
const T_WRAP = 300;   // seconds; keeps highp time precise

const VS = `#version 300 es
in vec2 v; void main() { gl_Position = vec4(v, 0., 1.); }`;

// Themes 12-11: backdrop palette from src/pearls/themes.js (bg: deep,
// mid, accent); fallback = the purple look's blue/violet/pink.
const TBG = (window.PM_THEME && window.PM_THEME.bg)
  || [[.05, .07, .32], [.40, .10, .72], [.88, .26, .66]];
const g3 = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(', ')})`;
// shared head: uniforms, hash/noise, palette and the board calm mask
const HEAD = `#version 300 es
precision highp float;
uniform vec2 R; uniform float t; uniform vec3 B;
out vec4 o;
#define PI 3.14159265
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x),
    mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5;
  for (int k = 0; k < 5; k++) { s += a * vn(p); p = p * 2.03 + 17.1;
    a *= .5; }
  return s; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
// 0 deep blue, .5 violet, 1 pink
vec3 pal(float x) {
  vec3 a = mix(${g3(TBG[0])}, ${g3(TBG[1])},
    smoothstep(0., .5, x));
  return mix(a, ${g3(TBG[2])}, smoothstep(.5, 1., x)); }
`;

// shared tail: board calm mask (rounded box around the board), clamp
const TAIL = `
void main() {
  vec2 pz = (gl_FragCoord.xy - .5 * R) / R.y;
  vec3 cz = body(pz);
  vec2 dz = abs(gl_FragCoord.xy - B.xy) - B.z;
  float ez = length(max(dz, 0.)) + min(max(dz.x, dz.y), 0.);
  cz *= mix(.34, 1., smoothstep(-.25 * B.z, .3 * B.z, ez));
  o = vec4(min(cz, vec3(.5)), 1.);
}`;

// One entry per backdrop: { name, note, body }. body defines
// vec3 body(vec2 p), p = pixel from the screen centre in units of the
// screen height.
export const BACKDROPS = [
  { name: 'aurora', note: 'Aurora curtains: slow folded light hanging '
    + 'from above, rays drifting sideways.', body: `
vec3 body(vec2 p) {
  float tt = t * .05; vec3 c = vec3(0., 0., .012);
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float x = p.x * (1.1 + fi * .35) + fi * 1.9;
    float y0 = .16 + .1 * fi + .09 * sin(x * 1.6 + tt * (1. + fi * .4))
      + .07 * vn(vec2(x * 1.7 + tt * .6, fi * 3.));
    float d = p.y - y0;
    float band = smoothstep(-.42, 0., d) * exp(-max(d, 0.) * 22.);
    float ray = vn(vec2(x * 16. + tt * 1.5, fi * 9.));
    ray = .25 + .75 * ray * ray;
    c += pal(.2 + .32 * fi + .5 * clamp(d + .4, 0., .6))
      * band * ray * (.42 - .08 * fi);
    // a faint reflection below the board
    float d2 = -p.y - (.34 + .06 * fi) + .05 * sin(x * 1.3 - tt);
    c += pal(.15 + .3 * fi) * smoothstep(-.25, 0., d2)
      * exp(-max(d2, 0.) * 30.) * ray * .12;
  }
  return c;
}` },
  { name: 'bokeh', note: 'Pearl bokeh: out-of-focus pearls drifting '
    + 'upward in three depths, breathing slowly.', body: `
vec3 body(vec2 p) {
  vec3 c = vec3(.004, .0, .02) + pal(.1) * .05 * (1. - p.y);
  for (int l = 0; l < 3; l++) {
    float fl = float(l); float sc = 2.4 + fl * 2.2;
    vec2 q = p * sc + vec2(t * .012 * (1. + fl), -t * .03 * (1. + fl * .7))
      + fl * 7.31;
    vec2 id = floor(q), f = fract(q) - .5;
    float r = h21(id + fl * 13.);
    if (r < .42) {
      vec2 j = (vec2(h21(id + 3.1), h21(id + 5.7)) - .5) * .28;
      float rad = .16 + .16 * h21(id + 9.2);
      float d = length(f - j);
      float disc = smoothstep(rad, rad - .05 - .04 * (2. - fl), d);
      disc *= .55 + .45 * smoothstep(rad * .3, rad, d);
      float pulse = .55 + .45 * sin(t * .35 + r * 40.);
      c += pal(.3 + .65 * h21(id + 2.4)) * disc * pulse * (.3 + .08 * fl);
    }
  }
  return c;
}` },
  { name: 'caustics', note: 'Soft caustics: light netting on a pool '
    + 'floor, deep blue and violet, slowly shifting.', body: `
float cvor(vec2 q, float tt) {
  vec2 i = floor(q), f = fract(q); float d1 = 9., d2 = 9.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y); vec2 hh = vec2(h21(i + g), h21(i + g + 7.3));
    vec2 pt = g + .5 + .4 * sin(tt + 6.28 * hh) - f;
    float d = dot(pt, pt);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
  }
  return sqrt(d2) - sqrt(d1);
}
vec3 body(vec2 p) {
  float tt = t * .16;
  vec2 q = p * 3.2 + .25 * vec2(vn(p * 2. + tt * .3), vn(p * 2. - tt * .3));
  float a = exp(-cvor(q, tt) * 9.);
  float b = exp(-cvor(q * 1.6 + 4.1, tt * 1.3) * 11.);
  vec3 c = vec3(.0, .01, .05) + pal(.05) * .08;
  c += pal(.3) * a * .3 + pal(.75) * a * b * .32;
  return c * (.75 + .25 * sin(p.x * 2. + p.y * 3. + tt));
}` },
  { name: 'lattice', note: 'Twist lattice: a field of rounded tiles '
    + 'whose 3x3 blocks make slow quarter turns and glow while turning.',
  body: `
vec3 body(vec2 p) {
  float n = 15.; vec2 q = (p + vec2(.017, .043)) * n;
  vec2 bid = floor(q / 3.); vec2 bc = bid * 3. + 1.5;
  float per = 11., ph = mod(t + 37. * h21(bid), per);
  float u = clamp((ph - 1.) / 2.4, 0., 1.);
  float e = u < .5 ? 4. * u * u * u : 1. - pow(-2. * u + 2., 3.) / 2.;
  float dir = h21(bid + 4.4) < .5 ? 1. : -1.;
  float on = sin(PI * u); // light while turning
  vec2 l = rot(dir * e * PI * .5) * (q - bc);
  vec2 f = fract(l + 1.5) - .5;
  vec2 dd = abs(f) - .3;
  float sd = length(max(dd, 0.)) - .09 + min(max(dd.x, dd.y), 0.);
  float inBlock = step(max(abs(l.x), abs(l.y)), 1.5);
  float rim = smoothstep(.06, 0., abs(sd)) * inBlock;
  float fill = smoothstep(.02, -.06, sd) * inBlock;
  float glow = exp(-max(sd, 0.) * 9.) * inBlock;
  float shade = .5 + .5 * h21(bid + 1.7);
  vec3 c = vec3(.004, 0., .016);
  c += pal(.35 + .15 * shade) * (fill * .06 + rim * .2 + glow * .04);
  c += pal(.8) * on * (rim * .2 + glow * .07 + fill * .04);
  return c;
}` },
  { name: 'nebula', note: 'Deep nebula: layered violet and pink clouds '
    + 'with stars, near layers drifting faster (parallax).', body: `
float st(vec2 p, float dens, float seed) {
  vec2 c = floor(p), f = fract(p) - .5; float r = h21(c + seed);
  if (r > dens) return 0.;
  vec2 j = vec2(h21(c + seed + 3.1), h21(c + seed + 7.7)) - .5;
  return smoothstep(.08, 0., length(f - j * .7))
    * (.6 + .4 * sin(t * (.5 + r) + r * 50.));
}
vec3 body(vec2 p) {
  float tt = t * .02; vec3 c = vec3(.006, 0., .02);
  for (int l = 0; l < 3; l++) {
    float fl = float(l);
    vec2 q = p * (1.3 + fl * .7) + vec2(tt * (1. + fl * 1.2), tt * .4)
      + fl * 5.2;
    float w = fbm(q + 1.4 * fbm(q * .8 - tt * .6 + fl));
    float cl = smoothstep(.42 - fl * .03, .95, w);
    c += pal(.12 + .38 * fl) * cl * (.42 - .08 * fl);
  }
  c += vec3(.92, .86, 1.) * (st(p * 30. + tt * 3., .3, 1.) * .22
    + st(p * 14. + tt * 9., .12, 6.) * .38);
  return c;
}` },
  { name: 'ripples', note: 'Light ripples: very slow concentric rings '
    + 'from two hidden sources, crossing into soft moire.', body: `
vec3 body(vec2 p) {
  vec2 s1 = (B.xy - .5 * R) / R.y; // the board centre
  vec2 s2 = vec2(.45 + .05 * sin(t * .03), -.62 + .04 * cos(t * .025));
  float d1 = length(p - s1), d2 = length(p - s2);
  float w1 = .5 + .5 * cos(d1 * 22. - t * .4);
  float w2 = .5 + .5 * cos(d2 * 26. - t * .33);
  w1 = pow(w1, 5.) * smoothstep(1.2, .3, d1);
  w2 = pow(w2, 5.) * exp(-d2 * 1.6);
  vec3 c = vec3(.004, 0., .02);
  c += pal(.25 + .35 * smoothstep(.2, .9, d1)) * w1 * .34;
  c += pal(.7 + .2 * sin(d2 * 3.)) * w2 * .3;
  c += pal(1.) * w1 * w2 * .25;
  return c;
}` },
  { name: 'ink', note: 'Ink in water: glowing violet ink folding into '
    + 'itself, curling up from below.', body: `
vec3 body(vec2 p) {
  float tt = t * .03;
  vec2 q = p * 1.5 + vec2(0., -tt);
  vec2 w = vec2(fbm(q + vec2(0., tt)), fbm(q + vec2(5.2, 1.3) - tt * .7));
  float f = fbm(q + 2.2 * w + vec2(tt * .4, 0.));
  float edge = exp(-abs(f - .52) * 26.);
  float inkb = smoothstep(.45, .7, f);
  float low = smoothstep(.55, -.5, p.y); // more ink near the bottom
  vec3 c = vec3(.004, 0., .02);
  c += pal(.25 + .5 * w.x) * inkb * .14 * (.4 + low);
  c += pal(.55 + .45 * w.y) * edge * .34 * (.35 + .65 * low);
  return c;
}` },
  { name: 'warp', note: 'Frozen warp: a starfield caught mid-jump, '
    + 'streaks creeping outward from the centre.', body: `
vec3 body(vec2 p) {
  float a = atan(p.y, p.x) / (2. * PI) + .5; float r = length(p);
  vec3 c = vec3(.004, 0., .02) + pal(.1) * .06 * smoothstep(.2, .9, r);
  for (int l = 0; l < 3; l++) {
    float fl = float(l); float n = 70. + 50. * fl;
    float id = floor(a * n); float fa = fract(a * n) - .5;
    float h = h21(vec2(id, fl * 3.7));
    if (h > .6) continue;
    float z = fract(h * 7.3 + t * (.009 + .004 * fl));
    float r0 = .05 + 1.1 * z * z; float len = .04 + .25 * z * z;
    float along = smoothstep(r0, r0 + len * .3, r)
      * smoothstep(r0 + len, r0 + len * .4, r);
    float across = smoothstep(.5, .0, abs(fa) * (1. + 4. * (1. - z)));
    across *= across;
    c += pal(.35 + .6 * h21(vec2(id, 9. + fl))) * along * across
      * (.3 + .9 * z);
  }
  return c;
}` },
];

const reduced = matchMedia('(prefers-reduced-motion: reduce)');

function pickName(det) {
  const forced = new URLSearchParams(location.search).get('bg');
  if (forced) return forced;
  if (!det || !det.id) return null;
  if (det.index >= 0) {
    const g = LEVEL_BG_SET.play;
    return g[Math.min(g.length - 1, Math.floor(det.index / PLAY_GROUP))];
  }
  if (pickName.learn && pickName.learn.has(det.id)) return LEVEL_BG_SET.learn;
  return LEVEL_BG_SET.daily; // not in Play or Learn: the daily list
}

export function startLevelBg() {
  if (startLevelBg.cv) return startLevelBg.cv;
  const cv = document.createElement('canvas');
  cv.id = 'levelbg'; cv.setAttribute('aria-hidden', 'true');
  const css = document.createElement('style');
  css.textContent = `#levelbg { position: fixed; inset: 0; width: 100%;
    height: 100%; z-index: -1; pointer-events: none; opacity: 0;
    transition: opacity 1200ms cubic-bezier(.33,1,.68,1); }
  body.in-level:not(.diving):not(.leaving) #levelbg.on { opacity: 1; }
  body.result-dim #levelbg.on, body.result #levelbg.on { opacity: .35; }`;
  document.head.append(css);
  const place = () => { // just above the level space / tunnel canvas
    const ref = document.getElementById('levelspace')
      || document.getElementById('bgshader');
    if (ref) { if (ref.nextElementSibling !== cv) ref.after(cv); }
    else if (!cv.isConnected) document.body.prepend(cv);
  };
  place();
  const probe = new URLSearchParams(location.search).has('bgprobe');
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false,
    preserveDrawingBuffer: probe });
  if (!gl) { cv.remove(); return null; }
  startLevelBg.cv = cv;
  // Learn ids, to tell Learn from Daily (both report index -1); keep
  // ?v equal to main.js's levels.js import, or the module loads twice
  import('./levels.js?v=lv24').then((m) => {
    pickName.learn = new Set((m.LEARN || []).map((l) => l.id));
    retarget(); }).catch(() => {});

  const par = gl.getExtension('KHR_parallel_shader_compile');
  const vsh = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(vsh, VS); gl.compileShader(vsh);
  const progs = {}; // name -> { pr, uR, uT, uB, ok }
  for (const b of BACKDROPS) {
    const fs = gl.createShader(gl.FRAGMENT_SHADER);
    gl.shaderSource(fs, HEAD + b.body + TAIL); gl.compileShader(fs);
    const pr = gl.createProgram();
    gl.attachShader(pr, vsh); gl.attachShader(pr, fs);
    gl.bindAttribLocation(pr, 0, 'v');
    gl.linkProgram(pr);
    progs[b.name] = { pr, fs, ok: null };
  }
  const ready = (name) => { // null = still compiling, false = failed
    const P = progs[name]; if (!P) return false;
    if (P.ok !== null) return P.ok;
    if (par && !gl.getProgramParameter(P.pr, par.COMPLETION_STATUS_KHR))
      return null;
    P.ok = !!gl.getProgramParameter(P.pr, gl.LINK_STATUS);
    if (!P.ok) {
      console.error('levelbg', name, gl.getShaderInfoLog(P.fs)
        || gl.getProgramInfoLog(P.pr));
      return false;
    }
    P.uR = gl.getUniformLocation(P.pr, 'R');
    P.uT = gl.getUniformLocation(P.pr, 't');
    P.uB = gl.getUniformLocation(P.pr, 'B');
    return true;
  };
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA);

  let want = null; // backdrop the open level asks for
  let cur = null; let prev = null; let fade0 = 0; let lastDet = null;
  function retarget() {
    want = pickName(lastDet);
    if (want === 'space' || !progs[want]) want = null;
  }
  window.addEventListener('pm-level', (e) => {
    lastDet = e.detail; retarget(); kick(); });
  // levels opened before this module loaded
  const lv0 = document.body.dataset.level;
  if (lv0) lastDet = { id: lv0, index: -2 };

  const t0 = performance.now(); let last = 0; let still = '';
  let running = false; let lastOn = 0; let frames = 0;
  function kick() { if (!running) { running = true;
    requestAnimationFrame(loop); } }
  function draw(name, w, h, tt, k) {
    const P = progs[name];
    gl.useProgram(P.pr);
    gl.uniform2f(P.uR, w, h); gl.uniform1f(P.uT, tt);
    // board box (square, centred) in canvas pixels; GL y is up
    const s = w / innerWidth;
    let cx = innerWidth / 2; let cy = innerHeight * .52;
    let half = Math.min(innerWidth * .47, innerHeight * .3);
    const pd = window.pearlsDebug; // box(): no per-frame allocation
    const g = pd && (pd.box ? pd.box() : pd.board && pd.board());
    if (g && g.CELL > 0) { // the real board: 7 cells from (ox, oy)
      cx = g.ox + 3 * g.CELL; cy = g.oy + 3 * g.CELL; half = 3.5 * g.CELL;
    }
    gl.uniform3f(P.uB, cx * s, h - cy * s, half * s);
    if (k < 1) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, k); }
    else gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function loop(now) {
    const b = document.body.classList;
    const inLevel = b.contains('in-level');
    if (inLevel) lastOn = now;
    if (document.hidden || (!inLevel && now - lastOn > 1500)) {
      running = false; still = ''; return; // asleep; pm-level wakes it
    }
    requestAnimationFrame(loop);
    if (lastDet && lastDet.index === -2 && pickName.learn) {
      lastDet = null; retarget();
    }
    // switch target once its program is ready (keep the old meanwhile)
    if (want !== cur && want !== null) {
      const r = ready(want);
      if (r === true) { prev = cur; cur = want; fade0 = now; }
      else if (r === false) want = null;
    }
    if (want === null && cur !== null && !inLevel) { /* fade by CSS */ }
    const on = inLevel && want !== null && cur !== null;
    if (on !== loop.on) { loop.on = on; cv.classList.toggle('on', on); place(); }
    if (cur === null) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 1) * 0.5;
    const w = Math.round(innerWidth * dpr);
    const h = Math.round(innerHeight * dpr);
    const resized = cv.width !== w || cv.height !== h;
    if (resized) { cv.width = w; cv.height = h; }
    const k = Math.min(1, (now - fade0) / FADE_MS);
    const key = cur + w + 'x' + h + (k < 1 ? k : '');
    if (reduced.matches && still === key) return; // one still frame
    if (!reduced.matches && now - last < FPS_MS && !resized) return;
    last = now; still = reduced.matches ? key : ''; frames++;
    gl.viewport(0, 0, w, h);
    const tt = reduced.matches ? 40 : 40 + ((now - t0) / 1000) % T_WRAP;
    const e = k * k * (3 - 2 * k);
    if (prev && k < 1 && ready(prev)) { draw(prev, w, h, tt, 1);
      draw(cur, w, h, tt, e); }
    else draw(cur, w, h, tt, 1);
  }
  document.addEventListener('visibilitychange', kick);
  kick();
  // test hooks
  window.levelBg = {
    names: BACKDROPS.map((x) => x.name),
    status: () => Object.fromEntries(BACKDROPS.map((x) =>
      [x.name, ready(x.name)])),
    current: () => cur, wanted: () => want, frames: () => frames,
  };
  return cv;
}
