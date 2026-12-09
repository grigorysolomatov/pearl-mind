// Shader layer: a full-screen WebGL canvas running one fragment
// shader. This is the base for the shader look: every background or
// effect is a fragment shader plus a few uniforms.
//
//   const layer = shaderLayer({ id, frag, scale, fps, z });
//   layer.set('name', value)     // float, or vec2/3/4 as an array
//   layer.set('name', arr, 4)    // array of vec4 (size 1..4)
//   layer.onFrame((tSeconds) => { ... set uniforms ... })
//
// Built-in uniforms: res (canvas pixels), t (seconds), dpr (canvas
// pixels per CSS pixel). Paused while the tab is hidden. Returns null
// when WebGL is missing (the page colour shows instead).

const VERT = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }';

export function shaderLayer({ id, frag, scale = 0.5, fps = 30, z = -1 }) {
  const cv = document.createElement('canvas');
  cv.id = id;
  cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.style, { position: 'fixed', inset: '0', width: '100%',
    height: '100%', zIndex: String(z), pointerEvents: 'none' });
  document.body.prepend(cv);
  const gl = cv.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) { cv.remove(); return null; }
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(id, gl.getShaderInfoLog(s));
    }
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { cv.remove(); return null; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

  const locs = {};
  const where = (n) => (n in locs ? locs[n]
    : (locs[n] = gl.getUniformLocation(prog, n)));
  function set(name, v, n = 0) {
    const l = where(name);
    if (!l) return;
    if (typeof v === 'number') { gl.uniform1f(l, v); return; }
    const c = n || v.length;
    if (c === 2) gl.uniform2fv(l, v);
    else if (c === 3) gl.uniform3fv(l, v);
    else if (c === 4) gl.uniform4fv(l, v);
    else gl.uniform1fv(l, v);
  }
  let k = 1;
  function size() {
    const d = Math.min(window.devicePixelRatio || 1, 2) * scale;
    cv.width = Math.max(1, Math.round(window.innerWidth * d));
    cv.height = Math.max(1, Math.round(window.innerHeight * d));
    k = cv.width / window.innerWidth;
    gl.viewport(0, 0, cv.width, cv.height);
    set('res', [cv.width, cv.height]);
    set('dpr', k);
  }
  const hooks = [];
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    if (document.hidden || now - last < 1000 / fps - 2) return;
    last = now;
    const t = now / 1000;
    set('t', t);
    for (const h of hooks) h(t);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  window.addEventListener('resize', size);
  size();
  requestAnimationFrame(frame);
  return { set, onFrame: (f) => hooks.push(f), canvas: cv,
    scale: () => k };
}
