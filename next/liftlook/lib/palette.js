// Stable level identity, independent of screen, order and saved progress.
// Both balls are radiant neon like the background's discs. The picture
// (light) ball takes a high-luminance hue (yellow, amber, lime, mint,
// cyan), the other ball a deep saturated hue (blue, violet, magenta,
// red) at least 128 degrees away and clearly darker, so the two stay
// apart for common colour-vision deficiencies too (simulated deutan /
// protan CIELAB distance >= 55 for every pair).
const PAIRS = [
  [55, 240], [186, 0], [96, 288], [40, 232], [160, 350], [48, 262],
  [192, 352], [78, 300], [62, 276], [140, 268], [30, 250], [100, 312],
  [170, 355], [70, 226],
];
const hue = (deg) => [0, 2 / 3, 1 / 3].map((k) => {
  const f = ((deg / 360 + k) % 1 + 1) % 1;
  const x = Math.max(0, Math.min(1, Math.abs(f * 6 - 3) - 1));
  return x * x * (3 - 2 * x);
});
export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed >>>= 0;
  const [hl, hd] = PAIRS[seed % PAIRS.length];
  const j = (((seed >>> 8) & 255) / 255 - .5) * 12;
  return {
    key: id,
    light: hue(hl + j).map((v) => .12 + v),
    dark: hue(hd - j).map((v) => .02 + .62 * v),
  };
}
