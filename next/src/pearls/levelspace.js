// Level space backdrop (polish 12-10, main.js LEVEL_SPACE): inside a
// level the black behind the board becomes a very faint, slowly
// drifting piece of space: two soft nebula clouds in the palette
// (violet and a touch of pink) and three layers of tiny stars that
// drift at different speeds and twinkle gently. Low contrast on
// purpose: the brightest star stays far below a light pearl. Drawn
// only while body.in-level (and not diving); fades in and out by CSS
// opacity. Original code. Reduced motion: a still frame.

const VS = `#version 300 es
in vec2 v; void main() { gl_Position = vec4(v, 0., 1.); }`;
// Themes 12-11: nebula tints from the theme's backdrop palette (mid,
// accent); purple was vec3(.30,.06,.55) / vec3(.55,.0,.30).
const TB = (window.PM_THEME && window.PM_THEME.bg) || null;
const n3 = (c, k, f) => (c ? `vec3(${c.map((x) => (x * k).toFixed(3))
  .join(', ')})` : f);
const FS = `#version 300 es
precision highp float;
uniform vec2 R; uniform float t;
out vec4 o;
float h21(vec2 p) { p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x),
    mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { float s = 0., a = .5;
  for (int k = 0; k < 5; k++) { s += a * noise(p); p = p * 2.03 + 17.1; a *= .5; }
  return s; }
// one layer of stars: a jittered point per cell, small and soft
float stars(vec2 p, float dens, float seed) {
  vec2 c = floor(p), f = fract(p) - .5;
  float r = h21(c + seed);
  if (r > dens) return 0.;
  vec2 j = vec2(h21(c + seed + 3.1), h21(c + seed + 7.7)) - .5;
  float d = length(f - j * .7);
  float tw = .65 + .35 * sin(t * (.4 + r * .8) + r * 40.);
  return smoothstep(.09, 0., d) * tw * (.4 + .6 * h21(c + seed + 1.3));
}
void main() {
  vec2 p = (gl_FragCoord.xy - .5 * R) / R.y;
  float tt = t * .012; // very slow drift
  // nebula: two warped fbm clouds, violet and pink, faint
  vec2 q = p * 1.6 + vec2(tt, -tt * .6);
  float w = fbm(q + fbm(q * .7 + tt * .5));
  float n1 = smoothstep(.38, .9, w);
  float n2 = smoothstep(.55, 1., fbm(p * 1.1 - vec2(tt * .7, tt * .3) + 9.));
  vec3 col = ${n3(TB && TB[1], .75, 'vec3(.30, .06, .55)')} * n1 * .30
    + ${n3(TB && TB[2], .62, 'vec3(.55, .0, .30)')} * n2 * .13;
  // stars: far (dense, dim, slow), mid, near (sparse, a bit brighter)
  float s = stars(p * 34. + vec2(tt * 6., tt * 2.), .30, 1.) * .22
    + stars(p * 20. + vec2(tt * 11., tt * 4.), .18, 5.) * .30
    + stars(p * 11. + vec2(tt * 18., tt * 7.), .10, 9.) * .38;
  col += vec3(.92, .86, 1.) * s;
  // calm centre: the board area stays darkest
  col *= .55 + .45 * smoothstep(.15, .75, length(p));
  o = vec4(col, 1.);
}`;

export function startLevelSpace() {
  const cv = document.createElement('canvas');
  cv.id = 'levelspace'; cv.setAttribute('aria-hidden', 'true');
  const tunnel = document.getElementById('bgshader');
  if (tunnel) tunnel.after(cv); else document.body.prepend(cv);
  const gl = cv.getContext('webgl2', { antialias: false });
  if (!gl) { cv.remove(); return null; }
  const sh = (type, src) => { const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS))
      console.error('levelspace', gl.getShaderInfoLog(s));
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
  const uR = gl.getUniformLocation(pr, 'R');
  const uT = gl.getUniformLocation(pr, 't');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const t0 = performance.now(); let still = -1;
  function loop(now) {
    requestAnimationFrame(loop);
    const b = document.body.classList;
    if (!b.contains('in-level')) { still = -1; return; } // idle in menus
    // Perf (polish 12-11): a level backdrop (levelbg.js, opaque) fully
    // covers this canvas once faded in; skip drawing while it does.
    const lb = document.getElementById('levelbg');
    const on = lb && lb.classList.contains('on');
    if (!on) loop.onAt = 0; else if (!loop.onAt) loop.onAt = now;
    if (on && now - loop.onAt > 1400) return; // its CSS fade is 1200 ms
    // sit just above the tunnel canvas (it may load after us), so the
    // dived, black tunnel never covers the backdrop
    const tn = document.getElementById('bgshader');
    if (tn && tn.nextElementSibling !== cv) tn.after(cv);
    // half resolution is plenty for soft clouds and tiny stars
    const dpr = Math.min(window.devicePixelRatio || 1, 2) * 0.5;
    const w = Math.round(innerWidth * dpr); const h = Math.round(innerHeight * dpr);
    const resized = cv.width !== w || cv.height !== h;
    if (resized) { cv.width = w; cv.height = h; }
    if (reduced.matches && still === w && !resized) return; // one still frame
    // ~30 fps: the drift is slow, no need for more
    if (!reduced.matches && now - (loop.last || 0) < 32 && !resized) return;
    loop.last = now; still = reduced.matches ? w : -1;
    gl.viewport(0, 0, w, h); gl.uniform2f(uR, w, h);
    gl.uniform1f(uT, reduced.matches ? 30 : 30 + (now - t0) / 1000);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  requestAnimationFrame(loop);
  return cv;
}
