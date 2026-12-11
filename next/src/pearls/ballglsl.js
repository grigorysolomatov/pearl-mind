// One ball look in GLSL (12-11, Grigory: board balls had jagged,
// "glued on" rims, the tunnel's were smooth). The tunnel background
// (tunnelbg.js) and the in-level board (boardgl.js, main.js
// BOARD_SHADER) both paste BALL_GLSL into their fragment shaders, so a
// board ball and a tunnel ball are the same function: flat theme disc,
// wood grain (same numbers as main.js grainParams()/woodGrain()),
// sphere shade from a fixed top-left light, analytic antialiased rim.
// Defines read here (set by the including shader before this text):
//   SHADE   sphere shading on
//   NOGLOW  no halo around light balls
export const BALL_R = 0.44; // ball radius in cells
// GLOSS (12-11, Grigory: balls looked too polished): one setting for the
// specular highlight everywhere (tunnel, board shader, sprite balls,
// thumbnails). 1 = the old look; 0.5 = half the strength and a wider,
// softer hotspot (exponent 30 * GLOSS); 0 = fully matte. Diffuse
// falloff (the roundness) is untouched.
export const GLOSS = 0.5;
// BALLS3D (12-11 experiment): true = real 3D spheres with a quaternion
// orientation and solid wood (see qbase()/wood3() below), on the board
// (boardgl.js) and in the tunnel (tunnelbg.js); false = the earlier
// grain (flat on the board, GRAIN3D extruded in the tunnel). ?balls=flat
// turns it off for one visit, to compare.
// 12-11: Grigory: off; balls turn about their own centre (axis toward
// the camera). ?balls=3d shows the experiment for one visit.
export const BALLS3D = false
  || new URLSearchParams(location.search).get('balls') === '3d';
export const BALL_GLSL = `
float hs(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(hs(i), hs(i + vec2(1., 0.)), u.x),
    mix(hs(i + vec2(0., 1.)), hs(i + vec2(1., 1.)), u.x), u.y); }
// grain per variant: as main.js grainParams() (one wood, one scale:
// ring spacing 12 and stretch 3.2 fixed; only direction, which part of
// the log, wobble and tone vary)
float gh(float seed, float k) { return fract(sin(seed * 12.9898 + k * 78.233) * 43758.5453); }
float wood(vec2 s, float seed, bool light) {
  vec2 P0 = s / .44; float an = gh(seed, 1.) * 6.2832;
  float ca = cos(an), sa = sin(an);
  vec2 P = vec2(ca * P0.x - sa * P0.y, sa * P0.x + ca * P0.y);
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
// BALLS3D (12-11 experiment, Grigory: "real rotation with 3D balls"):
// every ball is a sphere with a 3D orientation, a unit quaternion QB
// (ball axes -> lighting axes): its grain variant's own pose (qbase: the
// log tipped out of the screen plane by up to ~26 degrees, in a random
// direction) composed with every twist it has made, q = rot(twist axis,
// angle) * q. The wood is ONE solid block in the ball's axes: wood3()
// is the board's wood() extruded along the log axis (ball z), so the
// front face shows the familiar rings and a turned ball shows the
// grain running along its side. A pixel reads the wood at the sphere
// point under it turned back into the ball's axes; light and highlight
// stay in the lighting axes (shading uses the unturned sphere normal).
vec4 qmul(vec4 a, vec4 b) { return vec4(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz),
  a.w * b.w - dot(a.xyz, b.xyz)); }
vec4 qax(vec3 ax, float a) { return vec4(ax * sin(.5 * a), cos(.5 * a)); }
vec3 qrot(vec4 q, vec3 v) { vec3 t = 2. * cross(q.xyz, v); return v + q.w * t + cross(q.xyz, t); }
vec4 qbase(float seed) {
  float ph = gh(seed, 10.) * 6.2832;
  return qax(vec3(cos(ph), sin(ph), 0.), (gh(seed, 9.) - .5) * .9); }
float wood3(vec3 P, float seed, bool light) { return wood(P.xy * .44, seed, light); }
// One ball. s: offset from its centre in cells, in the lighting axes;
// sg: the same offset in the grain's axes (stored quarter turns plus the
// block's turn now); f: theme colour; seed: grain variant (0 = none);
// LS: light direction in s axes; fw: one device pixel in cells; gk:
// grain strength. Returns premultiplied colour + coverage.
vec4 QB = vec4(0., 0., 0., 1.); // BALLS3D: orientation of the ball drawn now
vec4 ball(vec2 s, vec2 sg, vec3 f, bool light, float seed, vec2 LS,
    float fw, float gk) {
  float d = length(s) - .44;
  // analytic rim: coverage ramps over about one device pixel
  float fill = smoothstep(.75 * fw, -.75 * fw, d);
#ifdef NOGLOW
  float halo = 0.;
#else
  float halo = light ? exp(-max(d, 0.) * 30.) * smoothstep(.06, .0, d) * .35 : 0.;
#endif
  vec3 f0 = f;
#ifdef BALLS3D
  // 3D sphere point under this pixel, into the ball's own axes by its
  // orientation QB (set by the caller via ballQ())
  if (seed > 0. && gk > 0.) { vec2 q2 = s / .44;
    vec3 P = qrot(vec4(-QB.xyz, QB.w), vec3(q2, sqrt(max(0., 1. - dot(q2, q2)))));
    f *= mix(1., wood3(P, seed, light), gk); }
#else
  if (seed > 0. && gk > 0.) f *= mix(1., wood(sg, seed, light), gk);
#endif
#ifdef SHADE
  vec2 q = s / .44; float z = sqrt(max(0., 1. - dot(q, q)));
  vec3 L3 = normalize(vec3(LS * .75, .66));
  float dif = max(dot(vec3(q, z), L3), 0.);
  float spc = pow(max(dot(vec3(q, z), normalize(L3 + vec3(0., 0., 1.))), 0.), ${(Math.max(30 * GLOSS, 1)).toFixed(1)});
  f = mix(f * (.62 + .38 * dif) * (.85 + .15 * z), vec3(1.), ${(0.22 * GLOSS).toFixed(3)} * spc);
#endif
  return vec4(f * fill + f0 * halo * (1. - fill), fill + halo * (1. - fill));
}
`;
