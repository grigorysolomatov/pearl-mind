// Spiral background (Grigory 12-09, option 8 of bg-gallery.html,
// shader-investigation branch): soft purple and pink shapes on a
// log-polar spiral, slowly turning and flowing inward. Original code.
// A WebGL2 full-screen canvas behind everything.

const VS = `#version 300 es
in vec2 v; void main() { gl_Position = vec4(v, 0., 1.); }`;
const FS = `#version 300 es
precision highp float;
uniform vec2 R; uniform float T; out vec4 o;
const vec3 PU = vec3(.533, 0., 1.), PK = vec3(1., 0., .533), LA = vec3(.78, .62, 1.);
const float TAU = 6.2831853;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32);
  return fract(p.x * p.y); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x),
             mix(h21(i + vec2(0, 1)), h21(i + 1.), f.x), f.y); }
float eio(float x) { x = clamp(x, 0., 1.);  // in-out cubic
  return x < .5 ? 4. * x * x * x : 1. - pow(-2. * x + 2., 3.) / 2.; }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
// turns counted in quarters: move during the first 60%, then rest
float steps(float s) { return floor(s) + eio(fract(s) / .6); }
// a soft shape in a cell: circle (sq 0) to rounded square (sq 1),
// a bright inner rim and a faint glow outside
vec3 orb(vec2 s, float r, float sq, vec3 c) {
  float e = mix(2., 6., sq); vec2 a = abs(s);
  float d = pow(pow(a.x, e) + pow(a.y, e), 1. / e) - r;
  float fw = fwidth(d) + 1e-4;
  float fill = smoothstep(fw, -fw, d);
  float rim = smoothstep(fw, -fw, abs(d + .06) - .022);
  return c * (fill * .5 + rim * .6 + exp(-max(d, 0.) * 14.) * .3);
}
void main() {
  vec2 p = (gl_FragCoord.xy - .5 * R) / R.x * 7.; float t = T;
  vec3 col = vec3(0.);
  float r = length(p), th = atan(p.y, p.x);
    vec2 z = vec2(log(r + 1e-3) * 1.6 - t * .25, th / TAU * 10.);
    z.y += z.x * .6 - t * .3;
    vec2 cell = floor(z + .5), s = z - cell;
    float n = vn(vec2(cell.x, mod(cell.y, 10.)) * .7 + t * .1);
    col = orb(s, .15 + .25 * n, .6, mix(PU, PK, n)) * smoothstep(0., .8, r);

  vec2 vg = gl_FragCoord.xy / R - .5;
  col *= 1. - .6 * dot(vg, vg);
  o = vec4(min(col, 1.), 1.);
}`;

export function startSpiralBg() {
  const cv = document.createElement('canvas');
  cv.id = 'bgshader'; cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.style, { position: 'fixed', inset: '0', width: '100%',
    height: '100%', zIndex: '-1', pointerEvents: 'none' });
  const ocean = document.getElementById('ocean');
  if (ocean) ocean.after(cv); else document.body.prepend(cv);
  const gl = cv.getContext('webgl2');
  if (!gl) return null;
  const sh = (type, src) => { const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      console.error('spiralbg', gl.getShaderInfoLog(s));
    return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
    gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'v');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const uR = gl.getUniformLocation(pr, 'R'); const uT = gl.getUniformLocation(pr, 'T');
  const t0 = performance.now();
  (function loop(now) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.round(innerWidth * dpr); const h = Math.round(innerHeight * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h); gl.uniform2f(uR, w, h);
    gl.uniform1f(uT, ((now - t0) / 1000) % 600);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    requestAnimationFrame(loop);
  })(t0);
  window.spiralOk = gl.getProgramParameter(pr, gl.LINK_STATUS);
  return cv;
}
