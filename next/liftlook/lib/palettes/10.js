// Level palette option 10: Tonal glow.
// One hue per level: a pale tint and its own deep neon. The most restful
// option; lightness alone separates the balls.
// Drop-in for design/neon-game/palette.js. Each pair is [light, dark]
// as disc drive values (core shows 1 - exp(-1.68 * v)); the picture
// ball is light. Pairs are picked per level id, stable across order.
const PAIRS = [
  [[1.583, 1.424, 1.583], [1.031, 0.007, 0.34]], // #ede8ed / #d2036f
  [[1.583, 1.451, 1.392], [1.583, 0.01, 0.103]], // #ede9e6 / #ed0429
  [[1.003, 1.583, 1.203], [0.004, 0.545, 0.249]], // #d0eddd / #029957
  [[0.832, 1.583, 1.583], [0.024, 0.424, 0.425]], // #c0eded / #0a8282
  [[1.189, 1.583, 1.583], [0.017, 0.412, 0.642]], // #dceded / #077fa8
  [[1.413, 1.583, 1.583], [0.113, 0.284, 1.583]], // #e7eded / #2c61ed
  [[1.583, 1.513, 1.583], [0.491, 0.148, 1.575]], // #edebed / #8f38ed
  [[1.583, 1.368, 1.583], [0.807, 0.031, 0.756]], // #ede5ed / #bd0db7
];
export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed >>>= 0;
  const [light, dark] = PAIRS[seed % PAIRS.length];
  return { key: id, light, dark };
}
