// Stable level identity, independent of screen, order and saved progress.
export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  const h = (seed >>> 0) / 4294967296;
  const hue = v => [0, 2 / 3, 1 / 3].map(k =>
    Math.max(0, Math.min(1, Math.abs(((v + k) % 1) * 6 - 3) - 1)));
  // White lift keeps even blue bright; the opposing hue stays saturated.
  return {
    key: id,
    light: hue(h).map(v => .55 + .65 * v),
    dark: hue((h + .42 + ((seed >>> 8) & 255) / 2550) % 1)
      .map(v => .018 + .21 * v),
  };
}
