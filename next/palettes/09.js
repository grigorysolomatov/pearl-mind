// Level palette option 09: Sunset over sea.
// Warm sunset lights (gold, apricot, rose) over cool sea darks (ocean, indigo,
// cyan blue): one landscape, many levels.
// Drop-in for design/neon-game/palette.js. Each pair is [light, dark]
// as disc drive values (core shows 1 - exp(-1.68 * v)); the picture
// ball is light. Pairs are picked per level id, stable across order.
const PAIRS = [
  [[1.583, 1.311, 0.478], [0.215, 0.236, 1.128]], // #ede38d / #4d53d9
  [[1.583, 1.074, 0.711], [0.008, 0.388, 0.834]], // #edd5b2 / #037ac0
  [[1.583, 1.016, 1.044], [0.019, 0.405, 0.558]], // #edd1d3 / #087e9b
  [[1.583, 1.119, 0.908], [0.143, 0.24, 0.975]], // #edd8c8 / #3655cd
  [[1.583, 1.583, 0.437], [0.377, 0.241, 1.23]], // #eded85 / #7855df
];
export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed >>>= 0;
  const [light, dark] = PAIRS[seed % PAIRS.length];
  return { key: id, light, dark };
}
