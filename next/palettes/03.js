// Level palette option 03: Analogous glide.
// Neighbouring hues (60-90 degrees apart), pale vs deep: calm, sunset-like
// pairs that never clash; lightness keeps them apart.
// Drop-in for design/neon-game/palette.js. Each pair is [light, dark]
// as disc drive values (core shows 1 - exp(-1.68 * v)); the picture
// ball is light. Pairs are picked per level id, stable across order.
const PAIRS = [
  [[1.583, 1.485, 0.322], [1.109, 0.06, 0.019]], // #edea6b / #d71808
  [[0.712, 1.583, 0.442], [0.019, 0.421, 0.447]], // #b2ed86 / #088187
  [[0.485, 1.583, 1.583], [0.11, 0.257, 1.239]], // #8eeded / #2b59df
  [[0.809, 1.454, 1.583], [0.523, 0.119, 1.301]], // #bde9ed / #952ee2
  [[1.381, 1.156, 1.583], [0.913, 0.009, 0.433]], // #e6daed / #c80484
  [[1.583, 1.322, 0.824], [1.282, 0.154, 0.003]], // #ede3bf / #e13a01
];
export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed >>>= 0;
  const [light, dark] = PAIRS[seed % PAIRS.length];
  return { key: id, light, dark };
}
