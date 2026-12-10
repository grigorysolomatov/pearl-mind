// Colour palettes: water, the two pearl colours and the ring glow.
// The pink of the text bubble (#ff0088) is fixed; each palette is a
// try at water and pearls that sit well with it. Pick one with ?p=N
// in the link (palettes.html shows them all); DEFAULT is used without.

export const PALETTES = [
  { name: 'Ocean (current)', water: [13, 59, 79],
    light: [146, 138, 126], dark: [28, 21, 17], glow: [255, 255, 255] },
  { name: 'Turquoise', water: [0, 150, 160],
    light: [225, 240, 238], dark: [10, 50, 58], glow: [255, 255, 255] },
  { name: 'Mint', water: [120, 205, 180],
    light: [245, 250, 246], dark: [20, 70, 60], glow: [255, 255, 255] },
  { name: 'Aqua sky', water: [90, 180, 220],
    light: [240, 246, 252], dark: [20, 50, 80], glow: [255, 255, 255] },
  { name: 'Lavender', water: [170, 150, 215],
    light: [248, 244, 252], dark: [50, 30, 80], glow: [255, 255, 255] },
  { name: 'Deep purple', water: [60, 20, 110],
    light: [220, 205, 235], dark: [25, 8, 45], glow: [255, 210, 240] },
  { name: 'Navy', water: [18, 32, 90],
    light: [215, 220, 240], dark: [8, 12, 40], glow: [0, 200, 235] },
  { name: 'Ivory sand', water: [236, 224, 200],
    light: [255, 252, 245], dark: [90, 70, 55], glow: [255, 140, 200] },
  { name: 'Peach', water: [245, 180, 150],
    light: [255, 246, 238], dark: [110, 50, 40], glow: [255, 255, 255] },
  { name: 'Black', water: [10, 10, 12],
    light: [200, 200, 205], dark: [45, 45, 50], glow: [255, 255, 255] },
  { name: 'Emerald', water: [0, 110, 80],
    light: [225, 240, 230], dark: [5, 40, 30], glow: [255, 255, 255] },
  { name: 'Coral sea', water: [235, 110, 100],
    light: [255, 240, 232], dark: [100, 30, 30], glow: [255, 255, 255] },
  { name: 'Dark cyan', water: [6, 44, 54],
    light: [215, 220, 240], dark: [8, 12, 40], glow: [0, 200, 235] },
  { name: 'Warm teal', water: [12, 46, 42],
    light: [222, 210, 188], dark: [30, 22, 18], glow: [60, 215, 190] },
  { name: 'Black and pink', water: [0, 0, 0],
    light: [160, 152, 146], dark: [38, 30, 36], glow: [255, 0, 136] },
];
export const DEFAULT = 14; // Black and pink (Warm teal was 13, Dark cyan 12, Navy 6)

export function palette() {
  const n = parseInt(new URLSearchParams(location.search).get('p'), 10);
  return PALETTES[n >= 1 && n <= PALETTES.length ? n - 1 : DEFAULT];
}
