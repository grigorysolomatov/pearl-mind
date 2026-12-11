// Board balls in WebGL (12-11 experiment, main.js BOARD_SHADER): the
// level's balls are drawn by the same GLSL ball() as the tunnel
// (ballglsl.js) on an offscreen WebGL2 canvas, then copied into the
// game's 2D canvas in one drawImage, so the 2D layering (menu dots,
// peek discs, solve glow) and input stay as they were. Each ball is one
// instanced quad; its rim is antialiased analytically over ~1 device
// pixel. No WebGL2 or a shader error: create() returns null and main.js
// keeps the sprite path.
import { BALL_GLSL, BALLS3D } from './ballglsl.js?v=b3d1';

const VS = `#version 300 es
in vec2 corner;            // -1..1 quad corner
in vec4 a0;                // centre x, y (device px, y down), cell px, grain angle
in vec4 a1;                // grain seed (0 none), light 0/1, alpha, -
uniform vec2 R;            // canvas size, device px
out vec2 s; out float ang, seed, lt, al, fw;
void main() {
  float h = .5 * a0.z + 2.;                    // quad half size: cell/2 + 2 px
  vec2 p = a0.xy + corner * h;
  s = corner * h / a0.z;                       // offset in cells, y down
  ang = a0.w; seed = a1.x; lt = a1.y; al = a1.z; fw = 1. / a0.z;
  gl_Position = vec4(p.x / R.x * 2. - 1., 1. - p.y / R.y * 2., 0., 1.);
}`;
const FS = () => `#version 300 es
precision highp float;
#define SHADE
${window.PM_NO_GLOW ? '#define NOGLOW' : ''}
${BALLS3D ? '#define BALLS3D' : ''}
${BALL_GLSL}
in vec2 s; in float ang, seed, lt, al, fw;
uniform vec3 LT, DK;
out vec4 o;
void main() {
  // the grain turns with the ball (screen y down: +ang is clockwise);
  // the light stays at the screen's top left
  float c = cos(ang), sn = sin(ang);
  vec2 sg = vec2(c * s.x + sn * s.y, -sn * s.x + c * s.y);
  bool light = lt > .5;
#ifdef BALLS3D
  // BALLS3D (12-11): a board block turns about the axis towards the
  // viewer, so its balls do too: the variant's own pose, then every
  // quarter turn so far plus the live angle about z (ang)
  QB = qmul(qax(vec3(0., 0., 1.), ang), qbase(seed));
#endif
  vec4 b = ball(s, sg, light ? LT : DK, light, seed, vec2(-.6, -.8), fw, 1.);
  o = b * al;
}`;

const MAXI = 512;
export function createBoardGL(theme) {
  const cv = document.createElement('canvas');
  const gl = cv.getContext('webgl2', { premultipliedAlpha: true, alpha: true,
    antialias: false, preserveDrawingBuffer: false });
  if (!gl) return null;
  const sh = (type, src) => { const x = gl.createShader(type);
    gl.shaderSource(x, src); gl.compileShader(x);
    if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) {
      console.error('boardgl', gl.getShaderInfoLog(x)); return null; }
    return x; };
  const vs = sh(gl.VERTEX_SHADER, VS); const fs = sh(gl.FRAGMENT_SHADER, FS());
  if (!vs || !fs) return null;
  const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs);
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
    console.error('boardgl', gl.getProgramInfoLog(pr)); return null; }
  gl.useProgram(pr);
  const vao = gl.createVertexArray(); gl.bindVertexArray(vao);
  const qb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, qb);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW);
  const lc = gl.getAttribLocation(pr, 'corner');
  gl.enableVertexAttribArray(lc); gl.vertexAttribPointer(lc, 2, gl.FLOAT, false, 0, 0);
  const data = new Float32Array(MAXI * 8);
  const ib = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ib);
  gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW);
  for (const [name, off] of [['a0', 0], ['a1', 16]]) {
    const l = gl.getAttribLocation(pr, name); gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, off);
    gl.vertexAttribDivisor(l, 1);
  }
  const uR = gl.getUniformLocation(pr, 'R');
  const c3 = (c) => c.map((v) => v / 255);
  gl.uniform3fv(gl.getUniformLocation(pr, 'LT'), c3(theme.light));
  gl.uniform3fv(gl.getUniformLocation(pr, 'DK'), c3(theme.dark));
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  let n = 0; let lost = false;
  let bx0 = Infinity; let by0 = Infinity; let bx1 = -Infinity; let by1 = -Infinity;
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lost = true; });
  return {
    canvas: cv,
    get ok() { return !lost; },
    // one ball: centre (CSS px), cell size (CSS px), grain angle, seed
    // (variant + 1, 0 = plain), light, alpha; dpr maps CSS to device px
    push(cx, cy, cell, ang, seed, light, alpha, dpr) {
      if (n >= MAXI || alpha <= 0) return;
      const o = n * 8; // no temp array per ball (perf 12-11)
      data[o] = cx * dpr; data[o + 1] = cy * dpr; data[o + 2] = cell * dpr;
      data[o + 3] = ang; data[o + 4] = seed; data[o + 5] = light ? 1 : 0;
      data[o + 6] = alpha; data[o + 7] = 0; n++;
      const m = cell * dpr; const x = cx * dpr; const y = cy * dpr; // bbox
      if (x - m < bx0) bx0 = x - m; if (x + m > bx1) bx1 = x + m;
      if (y - m < by0) by0 = y - m; if (y + m > by1) by1 = y + m;
    },
    get count() { return n; },
    // render the queued balls and copy them into the 2D context
    flush(ctx, w, h) {
      if (!n) return;
      if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
      // dirty rect (perf 12-11): clear and copy only the balls' box
      const x0 = Math.max(0, Math.floor(bx0)); const y0 = Math.max(0, Math.floor(by0));
      const x1 = Math.min(w, Math.ceil(bx1)); const y1 = Math.min(h, Math.ceil(by1));
      bx0 = by0 = Infinity; bx1 = by1 = -Infinity;
      if (x1 <= x0 || y1 <= y0) { n = 0; return; }
      gl.viewport(0, 0, w, h); gl.clearColor(0, 0, 0, 0);
      gl.enable(gl.SCISSOR_TEST); gl.scissor(x0, h - y1, x1 - x0, y1 - y0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(uR, w, h);
      gl.bindBuffer(gl.ARRAY_BUFFER, ib);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, n * 8);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n);
      n = 0;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(cv, x0, y0, x1 - x0, y1 - y0, x0, y0, x1 - x0, y1 - y0);
      ctx.restore();
    },
  };
}
