// Level palette option 04: Jewel tones.
// Deep gemstones (sapphire, amethyst, ruby, emerald) against pale gem light
// (citrine, aquamarine, rose quartz): rich, never neon-cheap.
// Drop-in for design/neon-game/palette.js. Each pair is [light, dark]
// as disc drive values (core shows 1 - exp(-1.68 * v)); the picture
// ball is light. Pairs are picked per level id, stable across order.
const PAIRS = [
  [[1.583, 1.335, 0.404], [0.078, 0.273, 1.139]], // #ede47e / #1f5ed9
  [[0.493, 1.583, 1.583], [0.459, 0.119, 0.998]], // #90eded / #892ecf
  [[1.583, 1.126, 1.382], [0.013, 0.501, 0.277]], // #edd9e6 / #06915f
  [[1.583, 1.356, 0.694], [0.957, 0.039, 0.163]], // #ede5b0 / #cc103d
  [[1.019, 1.583, 0.441], [0.387, 0.126, 0.939]], // #d1ed85 / #7a31ca
  [[1.21, 1.583, 1.583], [0.961, 0.019, 0.329]], // #deeded / #cc086c
];
export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed >>>= 0;
  const [light, dark] = PAIRS[seed % PAIRS.length];
  return { key: id, light, dark };
}
