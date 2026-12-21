// Level palette option 07: OKLCH uniform.
// Every light ball at one perceptual lightness and chroma, every dark ball at
// another: only hue changes, so no level looks heavier.
// Drop-in for design/neon-game/palette.js. Each pair is [light, dark]
// as disc drive values (core shows 1 - exp(-1.68 * v)); the picture
// ball is light. Pairs are picked per level id, stable across order.
const PAIRS = [
  [[1.583, 1.166, 0.659], [0.167, 0.355, 1.583]], // #eddbab / #3e73ed
  [[1.583, 1.322, 0.332], [0.514, 0.243, 1.583]], // #ede36d / #9355ed
  [[0.855, 1.583, 0.485], [0.01, 0.403, 1.583]], // #c2ed8e / #047ded
  [[0.387, 1.583, 0.936], [0.384, 0.282, 1.583]], // #7aedca / #7960ed
  [[0.391, 1.583, 1.583], [0.832, 0.151, 0.774]], // #7beded / #c039ba
  [[0.809, 1.454, 1.583], [0.926, 0.035, 0.378]], // #bde9ed / #c90f78
];
export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed >>>= 0;
  const [light, dark] = PAIRS[seed % PAIRS.length];
  return { key: id, light, dark };
}
