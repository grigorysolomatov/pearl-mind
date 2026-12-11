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
// One ball. s: offset from its centre in cells, in the lighting axes;
// sg: the same offset in the grain's axes (stored quarter turns plus the
// block's turn now); f: theme colour; seed: grain variant (0 = none);
// LS: light direction in s axes; fw: one device pixel in cells; gk:
// grain strength. Returns premultiplied colour + coverage.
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
  if (seed > 0. && gk > 0.) f *= mix(1., wood(sg, seed, light), gk);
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
