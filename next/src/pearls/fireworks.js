// Victory fireworks (12-11): "Picture bursts" (gallery #7, design/
// fireworks/) wired into the game. Every white ball of the solved
// picture fires its own burst; the bursts come in WAVES that climb the
// medal ladder: bronze, then silver, gold, diamond, each a bit bigger,
// stopping at the medal earned. One transparent WebGL2 overlay canvas
// (premultiplied alpha) above the board; it exists only while a show
// runs (no GPU work at rest).
//
// Units: the shader works in board cells, y down, origin at the centre
// of the board's top-left pearl (same as main.js ox/oy/CELL).

// Wave rhythm: start of wave k after the show starts, and its life.
export const WAVE_GAP = 0.7; // s between waves
const LIFE0 = 0.8; const LIFE_K = 0.06; // wave k lives LIFE0 + k*LIFE_K
const FIN_T = 0.22; const FIN_LIFE = 1.0; // diamond finale (after wave 3)
export const waveLife = (k) => LIFE0 + LIFE_K * k;
// Seconds from the show start until the last wave of `waves` has peaked
// (its sparks are fully out): the victory card may follow from here.
export const lastPeak = (waves) => (waves - 1) * WAVE_GAP + 0.45;
export const showLength = (waves) => (waves - 1) * WAVE_GAP
  + Math.max(waveLife(waves - 1), waves === 4 ? FIN_T + FIN_LIFE : 0);
const MAXB = 49;

const VS = `#version 300 es
in vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }`;
const FS = `#version 300 es
precision highp float;
uniform vec2 R; uniform vec2 ORG; uniform float CP; uniform float T;
uniform int NW; uniform float SEED;
uniform vec3 PIC[${MAXB}]; uniform int PICN; uniform vec2 BC;
out vec4 O;
const float TAU = 6.2831853;
vec3 h31(float p){vec3 q=fract(vec3(p)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);return fract((q.xxy+q.yzz)*q.zyx);}
// medal-coloured sparks: copper, silver, gold, ice
vec3 tcol(int k,float m){vec3 a,b;
  if(k==0){a=vec3(1.,.55,.25);b=vec3(1.,.86,.66);}
  else if(k==1){a=vec3(.70,.77,.90);b=vec3(1.);}
  else if(k==2){a=vec3(1.,.66,.12);b=vec3(1.,.93,.6);}
  else {a=vec3(.25,.8,1.);b=vec3(.88,1.,1.);}
  return mix(a,b,m);}
// fewer sparks on low waves, so each one is a little bigger
float pt(vec2 d,float r){float q=dot(d,d)/(r*r);return exp(-q)+.04/(1.+q);}
void main(){
  vec2 p=(vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)-ORG)/CP;
  vec3 c=vec3(0);
  for(int w=0;w<4;w++){ if(w>=NW)break;
   float fw=float(w);
   float t0=fw*${WAVE_GAP.toFixed(3)}; float Lf=${LIFE0.toFixed(3)}+${LIFE_K.toFixed(3)}*fw;
   float tw=T-t0; if(tw<0.||tw>Lf+.25)continue;
   float n=fw==0.?14.:fw==1.?18.:fw==2.?22.:28.;
   float spk=.047*(fw==0.?1.6:fw==1.?1.45:fw==2.?1.32:1.22);
   float Rb0=1.05+.22*fw;
   for(int b=0;b<${MAXB};b++){ if(b>=PICN)break;
    vec3 P=PIC[b]; float tb=tw-P.z; if(tb<0.||tb>Lf)continue;
    vec2 C=P.xy; float u=tb/Lf;
    float drop=.8*tb*tb;
    if(length(p-C)>Rb0*1.2+.5+drop)continue;
    c+=vec3(1.,.96,.88)*pt(p-C,.42)*exp(-tb*10.)*.9;
    float ex=1.-exp(-6.*tb);
    for(int i=0;i<28;i++){ if(float(i)>=n)break;
     vec3 h=h31(float(i)*1.7+float(b)*13.+fw*71.+SEED);
     float a=TAU*(float(i)+h.x*.5)/n;
     vec2 q=C+vec2(cos(a),sin(a))*Rb0*(.75+.25*h.y)*ex+vec2(0.,drop);
     c+=mix(vec3(1.),tcol(w,h.z),smoothstep(0.,.15,tb))*pt(p-q,spk)
       *pow(1.-u,1.4);
    }}}
  if(NW==4){ float tb=T-3.*${WAVE_GAP.toFixed(3)}-${FIN_T.toFixed(3)};
   float Lf=${FIN_LIFE.toFixed(3)};
   if(tb>0.&&tb<Lf&&length(p-BC)<4.){ float u=tb/Lf; float ex=1.-exp(-5.*tb);
    float drop=1.*tb*tb;
    c+=vec3(.9,1.,1.)*pt(p-BC,.6)*exp(-tb*10.)*1.2;
    for(int i=0;i<56;i++){ vec3 h=h31(float(i)*2.3+500.+SEED);
     float a=TAU*(float(i)+h.x)/56.; float z=h.y*2.-1.;
     vec2 q=BC+vec2(cos(a),sin(a))*sqrt(1.-z*z)*2.7*ex+vec2(0.,drop);
     c+=mix(vec3(1.),tcol(3,h.z),smoothstep(0.,.2,tb))*pt(p-q,.06)
       *pow(1.-u,1.4);
   }}}
  c=1.-exp(-c*2.);
  O=vec4(c,max(c.r,max(c.g,c.b)));
}`;

let st = null; // { cv, gl, u, t0, raf, waves }
window.fwStats = { frames: 0, ms: [] };

function setup() {
  const cv = document.createElement('canvas');
  cv.id = 'fireworks'; cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl2', { premultipliedAlpha: true,
    alpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s);
    gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS))
      console.error('fireworks shader', gl.getShaderInfoLog(o));
    return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS));
  gl.bindAttribLocation(pr, 0, 'a');
  gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) {
    console.error('fireworks link', gl.getProgramInfoLog(pr)); return null;
  }
  gl.useProgram(pr);
  const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = {};
  for (const n of ['R', 'ORG', 'CP', 'T', 'NW', 'SEED', 'PIC', 'PICN', 'BC'])
    u[n] = gl.getUniformLocation(pr, n);
  return { cv, gl, u };
}

// Start a show. geo() -> { ox, oy, cell } in CSS px (re-read every frame
// so a resize keeps the bursts on the balls); pics = [[r, c], ...] white
// picture balls; waves 1..4 (bronze..diamond); delay s before wave 1.
export function startFireworks({ geo, pics, waves, delay = 0 }) {
  stopFireworks();
  if (!pics.length || waves < 1) return false;
  const s = setup(); if (!s) return false;
  document.body.appendChild(s.cv);
  const { gl, u } = s;
  // ripple: balls fire outward from the picture's centre, ~0.16 s spread
  const cr = pics.reduce((a, p) => a + p[0], 0) / pics.length;
  const cc = pics.reduce((a, p) => a + p[1], 0) / pics.length;
  const d = pics.map(([r, c]) => Math.hypot(r - cr, c - cc));
  const dm = Math.max(1e-6, ...d);
  const arr = new Float32Array(MAXB * 3);
  pics.slice(0, MAXB).forEach(([r, c], i) => {
    arr[i * 3] = c; arr[i * 3 + 1] = r; arr[i * 3 + 2] = 0.16 * d[i] / dm;
  });
  gl.uniform3fv(u.PIC, arr);
  gl.uniform1i(u.PICN, Math.min(MAXB, pics.length));
  gl.uniform2f(u.BC, cc, cr);
  gl.uniform1i(u.NW, waves);
  gl.uniform1f(u.SEED, Math.random() * 100);
  const len = showLength(waves) + 0.3;
  const t0 = performance.now() + delay * 1000;
  st = { ...s, t0, waves, raf: 0 };
  window.fwStats.waves = waves;
  let last = 0;
  const frame = (now) => {
    if (!st || st.gl !== gl) return;
    // test hook: window.fwHold = seconds freezes the show at that time
    const T = window.fwHold != null ? window.fwHold : (now - t0) / 1000;
    if (T > len) { stopFireworks(); return; }
    if (last) { window.fwStats.frames++; window.fwStats.ms.push(now - last); }
    last = now;
    const g = geo(); const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(innerWidth * dpr); const H = Math.round(innerHeight * dpr);
    if (s.cv.width !== W || s.cv.height !== H) { s.cv.width = W; s.cv.height = H; }
    gl.viewport(0, 0, W, H);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    if (T >= 0) {
      gl.uniform2f(u.R, W, H); gl.uniform1f(u.T, T);
      gl.uniform2f(u.ORG, g.ox * dpr, g.oy * dpr);
      gl.uniform1f(u.CP, g.cell * dpr);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    st.raf = requestAnimationFrame(frame);
  };
  st.raf = requestAnimationFrame(frame);
  return true;
}

export function stopFireworks() {
  if (!st) return;
  cancelAnimationFrame(st.raf);
  const ext = st.gl.getExtension('WEBGL_lose_context');
  st.cv.remove(); if (ext) ext.loseContext();
  st = null;
}
export const fireworksOn = () => !!st;
