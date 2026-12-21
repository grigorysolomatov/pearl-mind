// Level palette option 02: Curated duos.
// Eight hand-picked neon-sign pairs, each tuned by eye in OKLCH so both balls
// glow and no pair is muddy.
// Drop-in for design/neon-game/palette.js. Each pair is [light, dark]
// as disc drive values (core shows 1 - exp(-1.68 * v)); the picture
// ball is light. Pairs are picked per level id, stable across order.
const PAIRS = [
  [[1.583, 1.365, 0.304], [0.557, 0.196, 1.583]], // #ede566 / #9b48ed
  [[0.35, 1.583, 1.583], [0.825, 0.009, 0.382]], // #71eded / #bf0479
  [[1.583, 1.04, 0.526], [0.17, 0.289, 1.583]], // #edd396 / #3f62ed
  [[0.867, 1.583, 0.373], [0.273, 0.226, 1.448]], // #c4ed77 / #5e51e9
  [[1.583, 1.055, 1.313], [0.004, 0.416, 0.763]], // #edd4e3 / #0280b8
  [[0.396, 1.583, 1.061], [0.549, 0.161, 1.358]], // #7cedd4 / #9a3ce5
  [[1.583, 1.007, 0.711], [0.006, 0.34, 1.1]], // #edd0b2 / #036fd7
  [[0.931, 1.583, 1.583], [1.583, 0.103, 0.175]], // #caeded / #ed2941
];
export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed >>>= 0;
  const [light, dark] = PAIRS[seed % PAIRS.length];
  return { key: id, light, dark };
}
