// Level palette option 06: Limited six.
// Only six colours in the whole game (ice, gold, mint vs magenta, violet,
// blue), mixed into six pairs: a coherent signature set.
// Drop-in for design/neon-game/palette.js. Each pair is [light, dark]
// as disc drive values (core shows 1 - exp(-1.68 * v)); the picture
// ball is light. Pairs are picked per level id, stable across order.
const PAIRS = [
  [[0.761, 1.583, 1.583], [1.025, 0.012, 0.601]], // #b8eded / #d105a2
  [[1.583, 1.235, 0.395], [0.486, 0.166, 1.583]], // #eddf7c / #8e3eed
  [[0.509, 1.583, 0.95], [0.486, 0.166, 1.583]], // #93edcb / #8e3eed
  [[1.583, 1.235, 0.395], [0.08, 0.291, 1.378]], // #eddf7c / #2063e6
  [[0.761, 1.583, 1.583], [0.486, 0.166, 1.583]], // #b8eded / #8e3eed
  [[0.509, 1.583, 0.95], [1.362, 0.007, 0.709]], // #93edcb / #e503b2
];
export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed >>>= 0;
  const [light, dark] = PAIRS[seed % PAIRS.length];
  return { key: id, light, dark };
}
