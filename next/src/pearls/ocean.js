// Ocean background (a shaderLayer): deep blue, still. ripple(x, y) in
// CSS pixels sends out one glowing ring of light from that point (energy
// radiating, not water: light is only ever added, never darkened);
// the pearl grid calls it when a twist starts. GLOW is the light's
// colour: white now; e.g. [1, 0.85, 0.4] gold, [0.75, 0.55, 1] violet.

import { shaderLayer } from './shader.js';
import { palette } from './palettes.js';
import { glowColor } from './hue.js?v=purple2';

const BASE = palette().water.map((v) => (v / 255).toFixed(4));
const FIXED_GLOW = palette().glow; // ring colour (when not cycling)
const RIPPLE = 2.4; // ring brightness
const SPEED = 140; // ripple spread, CSS px per second
const LIFE = 3.5; // seconds until a ripple has faded
const MAX = 8; // ripples at once (shader array size)
// Ring shape: true = square rings (distance = the larger of the x and
// y offsets, so the ring is a square aligned with the grid), false =
// round rings.
const SQUARE = false;

const FRAG = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
const vec3 BASE = vec3(${BASE.join(', ')});
uniform vec3 GLOW; // ring colour, set every frame (hue.js)
uniform vec2 res; uniform float t; uniform float dpr;
uniform float amp;
uniform float speed; uniform float life;
uniform vec4 rip[${MAX}]; // x, y (canvas px, y up), start time, on

float glow(vec2 p) {
  float h = 0.0;
  for (int i = 0; i < ${MAX}; i++) {
    vec4 r = rip[i];
    if (r.w < 0.5) continue;
    float age = t - r.z;
    if (age < 0.0 || age > life) continue;
    // Measure in hundreds of px first: squaring big pixel distances
    // overflows half-precision floats on phones (NaN = black screen).
    vec2 q = abs(p - r.xy) / (100.0 * dpr);
    float d = ${SQUARE ? 'max(q.x, q.y)' : 'length(q)'} * 100.0; // CSS px
    float front = age * speed;
    float x = d - front;
    if (abs(x) > 120.0) continue;           // outside the ring band
    float fade = (1.0 - age / life) * (1.0 - age / life);
    float env = fade / (1.0 + d / 160.0);
    // One ring per twist: a thin bright line inside a soft halo, plus
    // a short flash at the source.
    h += (exp(-x * x / 50.0) + 0.55 * exp(-x * x / 900.0)) * env;
    h += exp(-d * d / 400.0) * exp(-age * 4.0) * 0.8;
  }
  return h;
}

void main() {
  vec2 p = gl_FragCoord.xy;
  float g = glow(p) * amp;
  g = g / (1.0 + g);                        // soft ceiling, never clips
  float depth = p.y / res.y;
  vec3 c = BASE * (0.95 + 0.2 * depth);
  c = c + (1.0 - c) * GLOW * g;             // add light, never darken
  gl_FragColor = vec4(c, 1.0);
}`;

export function startOcean() {
  const layer = shaderLayer({ id: 'ocean', frag: FRAG, scale: 0.5 });
  if (!layer) return { ripple() {}, clear() {}, glowAt: () => 0, live: () => false };
  layer.set('amp', RIPPLE);
  layer.set('speed', SPEED);
  layer.set('life', LIFE);
  const rips = new Float32Array(MAX * 4);
  const css = []; // the same ripples in CSS px, for glowAt()
  let next = 0;
  layer.onFrame(() => {
    layer.set('rip', rips, 4);
    layer.set('GLOW', glowColor(FIXED_GLOW).map((v) => v / 255));
  });
  return {
    ripple(x, y) {
      const k = layer.scale();
      const i = next++ % MAX;
      const t0 = performance.now() / 1000;
      rips.set([x * k, (window.innerHeight - y) * k, t0, 1], i * 4);
      css[i] = { x, y, t0 };
    },
    // The shader's glow (0..1, same maths) at CSS point (x, y): lets
    // things drawn over the water light up where the ripples are.
    glowAt(x, y, now = performance.now() / 1000) {
      let h = 0;
      for (const r of css) {
        if (!r) continue;
        const age = now - r.t0;
        if (age < 0 || age > LIFE) continue;
        const d = SQUARE ? Math.max(Math.abs(x - r.x), Math.abs(y - r.y))
          : Math.hypot(x - r.x, y - r.y);
        const xx = d - age * SPEED;
        if (Math.abs(xx) > 120) continue;
        const fade = (1 - age / LIFE) ** 2;
        const env = fade / (1 + d / 160);
        h += (Math.exp(-xx * xx / 50) + 0.55 * Math.exp(-xx * xx / 900)) * env;
        h += Math.exp(-d * d / 400) * Math.exp(-age * 4) * 0.8;
      }
      const g = h * RIPPLE;
      return g / (1 + g);
    },
    // Remove every ripple at once (e.g. while the screen is black).
    clear() { rips.fill(0); css.length = 0; },
    live(now = performance.now() / 1000) {
      return css.some((r) => r && now - r.t0 < LIFE);
    },
  };
}
