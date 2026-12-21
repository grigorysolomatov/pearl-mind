// Level palette option 05: Pastel neon.
// A near-white pastel picture ball over one saturated neon ball: airy and
// soft, the colour lives in one ball only.
// Drop-in for design/neon-game/palette.js. Each pair is [light, dark]
// as disc drive values (core shows 1 - exp(-1.68 * v)); the picture
// ball is light. Pairs are picked per level id, stable across order.
const PAIRS = [
  [[0.916, 1.583, 1.583], [0.987, 0, 0.426]], // #c8eded / #ce0082
  [[1.583, 1.583, 0.806], [0.508, 0.162, 1.583]], // #ededbd / #923ded
  [[1.583, 1.413, 1.583], [0.011, 0.435, 0.758]], // #ede7ed / #0584b8
  [[1.258, 1.583, 0.879], [1.143, 0.019, 1.047]], // #e0edc5 / #da08d3
  [[1.583, 1.583, 1.219], [0.13, 0.271, 1.539]], // #ededde / #325dec
  [[1.583, 1.513, 1.583], [0.009, 0.444, 0.419]], // #edebed / #048681
];
export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed >>>= 0;
  const [light, dark] = PAIRS[seed % PAIRS.length];
  return { key: id, light, dark };
}
