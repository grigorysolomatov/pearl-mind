// Level palette option 12: Cool night.
// Only the cool half of the wheel (ice, aqua, lilac, mint vs blue, violet,
// magenta): a calm nocturnal set without warm clashes.
// Drop-in for design/neon-game/palette.js. Each pair is [light, dark]
// as disc drive values (core shows 1 - exp(-1.68 * v)); the picture
// ball is light. Pairs are picked per level id, stable across order.
const PAIRS = [
  [[0.761, 1.583, 1.583], [1.286, 0.014, 0.8]], // #b8eded / #e206bc
  [[0.386, 1.583, 1.583], [0.491, 0.148, 1.575]], // #7aeded / #8f38ed
  [[1.539, 1.202, 1.583], [0.086, 0.285, 1.196]], // #ecdded / #2261dd
  [[0.595, 1.583, 1.093], [0.31, 0.176, 1.569]], // #a1edd6 / #6841ed
  [[0.761, 1.583, 1.583], [1.181, 0.008, 0.364]], // #b8eded / #dc0375
  [[0.386, 1.583, 1.583], [1.007, 0.024, 0.932]], // #7aeded / #d00aca
];
export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed >>>= 0;
  const [light, dark] = PAIRS[seed % PAIRS.length];
  return { key: id, light, dark };
}
