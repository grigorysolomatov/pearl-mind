// Drifting glow colour: wanders very slowly and gently between neon
// colours in the family of Sleipnyr pink: fully saturated and bright
// (one channel off, one full), never washed out (no salmon, no
// pastels). Colours are hues on the colour wheel, and the drift moves
// along the wheel, so every in-between colour is neon too. Every HOLD
// seconds it picks another hue from NEON at random and eases there.
// glowColor() is the colour now, [r, g, b] 0..255; everything that
// glows (rings, rims, text) reads it. CYCLE = false keeps the
// palette's fixed glow (Sleipnyr pink).

// Grigory 12-09: no drift, one fixed purple #8800ff for all glow (gold tried, rejected).
export const CYCLE = false;
// Grigory 12-10: green; was [136, 0, 255] #8800ff.
// Themes 12-11: the theme's glow (src/pearls/themes.js); green fallback.
export const FIXED = (window.PM_THEME && window.PM_THEME.glow)
  || [0, 255, 136]; // #00ff88
const HOLD = 25; // seconds per transition (slow and gentle)
const NEON = [ // hue in degrees; all within 276..348, so a drift
  // never passes through pure blue (cyan was dropped for that reason)
  328, // Sleipnyr pink #ff0088 (start)
  346, // neon raspberry
  314, // hot magenta
  298, // electric violet
  282, // electric purple
];

let h0 = NEON[0]; let h1 = NEON[0]; let t0 = -HOLD;

function rgbOfHue(h) { // HSV with s = v = 1
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return 255 * (1 - Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return [f(5), f(3), f(1)].map(Math.round);
}

export function glowColor(fixed, now = performance.now() / 1000) {
  if (!CYCLE) return FIXED;
  if (now - t0 >= HOLD) {
    h0 = h1; t0 = now;
    let n; do { n = NEON[Math.floor(Math.random() * NEON.length)]; }
    while (n === h0);
    h1 = n;
  }
  const u = (now - t0) / HOLD;
  const e = u * u * (3 - 2 * u); // ease in and out
  return rgbOfHue(h0 + (h1 - h0) * e);
}
