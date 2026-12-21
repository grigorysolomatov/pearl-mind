// Level palette option 08: Menu neons.
// Built from the menu's own pink, cyan and amber tubes plus violet, so every
// level matches the title and buttons.
// Drop-in for design/neon-game/palette.js. Each pair is [light, dark]
// as disc drive values (core shows 1 - exp(-1.68 * v)); the picture
// ball is light. Pairs are picked per level id, stable across order.
const PAIRS = [
  [[0.596, 1.583, 1.583], [0.887, 0, 0.494]], // #a1eded / #c60090
  [[1.583, 1.58, 0.859], [1.583, 0.017, 0.701]], // #ededc3 / #ed07b0
  [[1.583, 1.58, 0.859], [0.491, 0.148, 1.575]], // #ededc3 / #8f38ed
  [[1.583, 1.195, 1.583], [0.019, 0.442, 0.701]], // #eddded / #0886b0
  [[0.596, 1.583, 1.583], [0.506, 0.16, 1.583]], // #a1eded / #923ced
];
export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed >>>= 0;
  const [light, dark] = PAIRS[seed % PAIRS.length];
  return { key: id, light, dark };
}
