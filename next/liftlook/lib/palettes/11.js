// Level palette option 11: White and colour.
// The picture is always warm white; each level is named by one radiant colour.
// Clearest picture, simplest look.
// Drop-in for design/neon-game/palette.js. Each pair is [light, dark]
// as disc drive values (core shows 1 - exp(-1.68 * v)); the picture
// ball is light. Pairs are picked per level id, stable across order.
const PAIRS = [
  [[1.583, 1.583, 1.391], [1.274, 0.002, 0.52]], // #edede6 / #e10195
  [[1.583, 1.583, 1.391], [0.563, 0.184, 1.583]], // #edede6 / #9c44ed
  [[1.583, 1.583, 1.391], [0.167, 0.355, 1.583]], // #edede6 / #3e73ed
  [[1.583, 1.583, 1.391], [0.005, 0.472, 0.796]], // #edede6 / #028cbc
  [[1.583, 1.583, 1.391], [0.004, 0.542, 0.277]], // #edede6 / #02985f
  [[1.583, 1.583, 1.391], [1.583, 0.01, 0.047]], // #edede6 / #ed0413
  [[1.583, 1.583, 1.391], [0.977, 0.07, 0.904]], // #edede6 / #ce1cc7
];
export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed >>>= 0;
  const [light, dark] = PAIRS[seed % PAIRS.length];
  return { key: id, light, dark };
}
