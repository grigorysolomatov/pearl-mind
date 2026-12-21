// Ball Twister start-menu mockups: shared background.
// Tile 2 'Turning wheel' of design/neon-grid2 as a full-screen layer:
// flat neon discs on black on a square grid (7 columns across a phone),
// a real 3x3 quarter turn about every 2 s (often taken back), the whole
// diagonal rainbow slowly turning its hue; every ball keeps its own
// colour through moves. All code is original.
//
// Use: <script type="module" src="bg.js"></script> anywhere in a page.
// It inserts <canvas id="bg"> as the first child of <body> (fixed,
// inset 0, z-index -1) and runs on its own. URL: ?t=<s> freezes time
// (deterministic), ?toff=<s> offsets it. Hooks on window.bg:
//   canvas            the WebGL canvas (preserveDrawingBuffer: true, so
//                     pages may drawImage() it, e.g. for blurred panels)
//   ok                program linked
//   time()            current background time in seconds
//   motion(ms)        Promise of the mean pixel change over ms (0..255)
//   onframe(fn)       call fn(T) after every drawn frame
// Pages style it with CSS only (#bg { filter: ... }); never edit here.

const QS = new URLSearchParams(location.search);
const FREEZE = QS.has('t') ? +QS.get('t') : null;
const TOFF = QS.has('toff') ? +QS.get('toff') : 0;
const WRAP = 7200, START = 3, G = 64, MAXU = 8, COLS = 7;

const FS = `#version 300 es
precision highp float;
uniform vec2 R; uniform float T;
uniform highp usampler2D S;
uniform vec4 U[8]; uniform int NU;
uniform float CS;
uniform float SZ;
out vec4 O;
const float PI = 3.1415927;
const int G = 64;
float PX;
vec3 hue(float h){vec3 k=clamp(abs(fract(h+vec3(0.,2./3.,1./3.))*6.-3.)-1.,
  0.,1.);return k*k*(3.-2.*k);}
vec2 wrapd(vec2 d){return d-float(G)*floor(d/float(G)+.5);}
float fall(float d){return smoothstep(1.45,.9,d);}
float disc(float d,float r){return smoothstep(PX,-PX,d-r);}
vec3 look(vec2 q,vec3 c,float e){float d=length(q);float r=.31*SZ;
  return c*(disc(d,r)*(.85+.5*e)+.55*SZ*(1.+e)*exp(-max(d-r,0.)*6./max(SZ,.05)))*fall(d);}
vec3 bcol(vec4 v,float t){
  return hue(v.r+.016*t+.06*sin(.11*t)+.03*sin(.173*t));}
vec4 cellv(ivec2 c){ivec2 w=(c+G*256)%G;return vec4(texelFetch(S,w,0))/255.;}
bool inturn(ivec2 c){for(int k=0;k<8;k++){if(k>=NU)break;
  vec2 d=abs(wrapd(vec2(c)-U[k].xy));if(max(d.x,d.y)<1.5)return true;}
  return false;}
vec3 compose(vec2 g,float t){
  vec3 acc=vec3(0.);ivec2 ic=ivec2(floor(g+.5));
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 c=ic+ivec2(x,y);
    vec2 q=g-vec2(c);if(dot(q,q)>2.2)continue;
    if(inturn(c))continue;
    acc+=look(q,bcol(cellv(c),t),0.);}
  for(int k=0;k<8;k++){if(k>=NU)break;
    vec2 dq=wrapd(g-U[k].xy);if(dot(dq,dq)>9.)continue;
    float a=U[k].z,e=U[k].w,ca=cos(a),sa=sin(a);
    ivec2 cc=ivec2(floor(U[k].xy+.5));
    for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
      vec2 o=vec2(x,y),ps=vec2(ca*o.x-sa*o.y,sa*o.x+ca*o.y);
      vec2 q=dq-ps;if(dot(q,q)>2.2)continue;
      acc+=look(q,bcol(cellv(cc+ivec2(x,y)),t),e);
    }}
  return acc;}
void main(){PX=2./min(R.x,R.y)/CS;
  vec2 p=(2.*gl_FragCoord.xy-R)/min(R.x,R.y);
  vec3 c=max(compose(p/CS,T),0.);
  float m=max(c.r,max(c.g,c.b));c+=max(m-1.,0.)*.3;
  c=1.-exp(-c*1.2);
  O=vec4(c,1.);}
`;
const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;

const cv = document.createElement('canvas');
cv.id = 'bg';
cv.setAttribute('aria-hidden', 'true');
cv.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;' +
  'height:100dvh;z-index:-1;display:block;background:#000;';
document.documentElement.style.background = '#000';
// the body must not paint a background, or it covers the z-index -1
// canvas; the page's black comes from <html>
const mount = () => { document.body.style.background = 'transparent';
  document.body.prepend(cv); };
if (document.body) mount();
else addEventListener('DOMContentLoaded', mount);

const gl = cv.getContext('webgl2', { antialias: false, alpha: false,
  preserveDrawingBuffer: true });
const api = { canvas: cv, ok: false, errs: [], time: () => 0,
  motion: null, onframe: null };
window.bg = api;

function sh(t, s) {
  const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o);
  if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) {
    api.errs.push(gl.getShaderInfoLog(o));
    console.error('bg.js shader', gl.getShaderInfoLog(o));
  }
  return o;
}
let P = null;
if (gl) {
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr);
  api.ok = !!gl.getProgramParameter(pr, gl.LINK_STATUS);
  const u = n => gl.getUniformLocation(pr, n);
  P = { pr, R: u('R'), T: u('T'), S: u('S'), U: u('U'), NU: u('NU'),
    CS: u('CS'), SZ: u('SZ') };
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
} else {
  api.errs.push('no webgl2');
}

// ---- moves: seeded schedule on a 64x64 torus of balls (as the gallery)
function rng(seed) { let a = seed >>> 0; return () => {
  a = (a + 0x6D2B79F5) >>> 0; let t = a;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const wrap = x => ((x % G) + G) % G;
const wd = d => d - G * Math.round(d / G);
const fr = x => x - Math.floor(x);
const CFG = { gap: [1.6, 2.8], dur: 1.2, undo: .5 };
function newSim() {
  const r = rng(1013 * 2), d = new Uint8Array(G * G * 4);
  for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) {
    const k = (y * G + x) * 4;
    d[k] = Math.min(255, Math.round(fr((x + y) / 32) * 255));
    d[k + 1] = Math.floor(r() * 256);
  }
  return { r, data: d, t: 0, act: [], last: null, next: .4 + r() * .8,
    dirty: true, moves: 0 };
}
let sim = newSim(), tex = null;
let half = [2.3, 5.1]; // visible half extents in cells, set per frame
function free(cx, cy) {
  for (const b of sim.act)
    if (Math.max(Math.abs(wd(cx - b.cx)), Math.abs(wd(cy - b.cy))) < 3)
      return false;
  return true;
}
function apply(b) {
  const d = sim.data, old = new Uint8Array(36);
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
    const k = (wrap(b.cy + y) * G + wrap(b.cx + x)) * 4,
      j = ((y + 1) * 3 + x + 1) * 4;
    for (let c = 0; c < 4; c++) old[j + c] = d[k + c]; }
  for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) {
    const nx = b.dir > 0 ? -y : y, ny = b.dir > 0 ? x : -x;
    const k = (wrap(b.cy + ny) * G + wrap(b.cx + nx)) * 4,
      j = ((y + 1) * 3 + x + 1) * 4;
    for (let c = 0; c < 4; c++) d[k + c] = old[j + c]; }
  sim.dirty = true; sim.moves++;
}
function spawn(T) {
  // as the gallery: block centres keep 1.2 cells inside the view
  const r = sim.r, hw = Math.max(1, half[0] - 1.2),
    hh = Math.max(1, half[1] - 1.2);
  let got = null;
  if (sim.last && r() < CFG.undo && free(sim.last.cx, sim.last.cy)) {
    got = { cx: sim.last.cx, cy: sim.last.cy, dir: -sim.last.dir };
  } else for (let tries = 0; tries < 30 && !got; tries++) {
    const cx = wrap(Math.round((r() * 2 - 1) * hw)),
      cy = wrap(Math.round((r() * 2 - 1) * hh));
    if (free(cx, cy) && sim.act.length < MAXU)
      got = { cx, cy, dir: r() < .5 ? -1 : 1 };
  }
  if (got) { got.t0 = T; got.dur = CFG.dur; sim.act.push(got);
    sim.last = got; }
  sim.next = T + CFG.gap[0] + r() * (CFG.gap[1] - CFG.gap[0]);
}
function finish(upTo) {
  sim.act.sort((a, b) => a.t0 + a.dur - b.t0 - b.dur);
  while (sim.act.length && sim.act[0].t0 + sim.act[0].dur <= upTo)
    apply(sim.act.shift());
}
function advance(T) {
  if (T < sim.t) sim = Object.assign(newSim(), { dirty: true });
  while (sim.next <= T) { finish(sim.next); spawn(sim.next); }
  finish(T); sim.t = T;
}
const ease = u => u < .5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2;

const t0 = performance.now();
const clock = now => FREEZE !== null ? FREEZE
  : (START + TOFF + (now - t0) / 1000) % WRAP;
api.time = () => clock(performance.now());

function render(T) {
  const d = Math.min(devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(cv.clientWidth * d)),
    h = Math.max(1, Math.round(cv.clientHeight * d));
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  // 7 columns across a phone; on wide screens 7 cells across the
  // shorter side's phone-equivalent (as the gallery's CS rule)
  const CSv = 2 / COLS * Math.min(1, (w / h) * (860 / 412));
  const m = Math.min(w, h);
  half = [w / m / CSv, h / m / CSv];
  advance(T);
  if (!tex) { tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8UI, G, G, 0, gl.RGBA_INTEGER,
      gl.UNSIGNED_BYTE, sim.data); sim.dirty = false; }
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
  if (sim.dirty) { gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, G, G,
    gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, sim.data); sim.dirty = false; }
  const u = new Float32Array(MAXU * 4); let n = 0;
  for (const b of sim.act) { const s = (T - b.t0) / b.dur; if (s <= 0) continue;
    u.set([b.cx, b.cy, b.dir * Math.PI / 2 * ease(Math.min(s, 1)),
      Math.sin(Math.PI * Math.min(s, 1))], n * 4); n++; }
  gl.viewport(0, 0, w, h);
  gl.useProgram(P.pr); gl.uniform2f(P.R, w, h); gl.uniform1f(P.T, T);
  gl.uniform1i(P.S, 0); gl.uniform4fv(P.U, u); gl.uniform1i(P.NU, n);
  gl.uniform1f(P.CS, CSv); gl.uniform1f(P.SZ, 1); // levels fade (game.css)
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

// Level timer only: the canvas fades out in levels (game.css) and stops
// rendering once hidden; it resumes when a menu returns.
// The result screen shows the background again, dimmed (game.css).
const PLAY = new Set(['level']);
const SHRINK_MS = 650;
let sz = { from: 1, to: 1, t0: 0 };
const cubic = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
const at = now => sz.from + (sz.to - sz.from)
  * cubic(Math.min(1, (now - sz.t0) / SHRINK_MS));
function size(now) {
  const want = PLAY.has(document.documentElement.dataset.screen) ? 0 : 1;
  if (want !== sz.to) sz = { from: at(now), to: want, t0: now };
  return at(now);
}
const settled = now => now - sz.t0 > SHRINK_MS + 50;
api.size = size;

let last = -1;
function frame(now) {
  requestAnimationFrame(frame);
  if (!api.ok || document.hidden || !cv.isConnected) return;
  size(now);
  if (sz.to === 0 && settled(now) && last === -2) return;
  if (document.documentElement.classList.contains('reduced') && last >= 0
    && settled(now)) return;
  const T = clock(now);
  if (FREEZE !== null && T === last && cv.width) return;
  render(T); last = sz.to === 0 && settled(now) ? -2 : T;
  if (api.onframe) api.onframe(T);
}
requestAnimationFrame(frame);

function grab() {
  const c = document.createElement('canvas'); c.width = 24; c.height = 50;
  const g = c.getContext('2d'); g.drawImage(cv, 0, 0, 24, 50);
  return g.getImageData(0, 0, 24, 50).data;
}
api.motion = (ms = 500) => new Promise(res => {
  const a = grab();
  setTimeout(() => { const b = grab(); let s = 0;
    for (let j = 0; j < b.length; j += 4)
      for (let c = 0; c < 3; c++) s += Math.abs(b[j + c] - a[j + c]);
    res(+(s / (b.length / 4 * 3)).toFixed(2)); }, ms);
});
api.moves = () => sim.moves;
