// Colour themes (Grigory 12-10): the single source for every colour
// that changes with the theme. Loaded as a plain (classic) script in
// index.html's head, before any module, so the CSS custom properties
// are set before the first paint; modules read window.PM_THEME.
// ?theme=<key> picks one and is remembered on this device (like
// ?best=1); Settings cycles through them. DEFAULT_THEME is the theme
// for a first visit.
//
// Per theme (colours as [r, g, b] 0..255 unless noted):
//   light, dark   board and thumbnail pearls (white / dark pearls)
//   tLight, tDark tunnel pearls (before its FLAT_DIM), default light/dark
//   glow          text glow, thumbnail frames, menu dots, panels, medals
//   solve         solved-picture glow: core, middle, edge
//   bg            level backdrops (levelbg/levelspace), 0..1: deep, mid,
//                 accent
// White and dark pearls must stay told apart at a glance on a phone:
// light is always near white, dark always a deep, saturated tone.
(() => {
  const DEFAULT_THEME = 'wood'; // 12-10 trial; was the purple look
  const THEMES = {
    wood: { name: 'Wood', note: 'walnut and maple, amber glow',
      light: [240, 226, 196], dark: [112, 66, 36],
      tLight: [240, 226, 196], tDark: [138, 84, 46],
      glow: [255, 168, 72],
      gem: [60, 200, 255], // 12-11 diamond cyan (Grigory); delete = amber
      solve: [[255, 246, 226], [255, 200, 130], [220, 130, 50]],
      bg: [[.10, .05, .02], [.40, .22, .10], [.85, .55, .25]] },
    purple: { name: 'Purple', note: 'the 12-10 look, green glow',
      gem: [255, 0, 136], // diamond stays pink (gem: else the glow)
      light: [244, 240, 248], dark: [74, 21, 116],
      tLight: [244, 240, 248], tDark: [107, 26, 184],
      glow: [0, 255, 136],
      solve: [[255, 235, 250], [255, 140, 220], [200, 60, 255]],
      bg: [[.05, .07, .32], [.40, .10, .72], [.88, .26, .66]] },
    slate: { name: 'Slate', note: 'chalk on slate, pale blue glow',
      light: [236, 234, 228], dark: [64, 78, 96],
      tLight: [236, 234, 228], tDark: [84, 100, 122],
      glow: [140, 186, 232],
      solve: [[246, 248, 252], [190, 214, 240], [110, 150, 200]],
      bg: [[.04, .06, .10], [.20, .26, .34], [.55, .65, .78]] },
    jade: { name: 'Jade', note: 'celadon and jade, mint glow',
      light: [232, 240, 224], dark: [34, 104, 82],
      tLight: [232, 240, 224], tDark: [46, 132, 104],
      glow: [110, 230, 176],
      solve: [[240, 252, 244], [170, 236, 204], [70, 180, 140]],
      bg: [[.02, .08, .06], [.10, .35, .27], [.45, .80, .62]] },
    ink: { name: 'Ink', note: 'paper and indigo ink, vermilion glow',
      light: [246, 238, 220], dark: [46, 60, 112],
      tLight: [246, 238, 220], tDark: [62, 80, 146],
      glow: [240, 104, 76],
      solve: [[255, 244, 232], [250, 180, 150], [210, 80, 60]],
      bg: [[.03, .04, .10], [.16, .20, .38], [.80, .38, .28]] },
    sea: { name: 'Night sea', note: 'foam on deep water, sea-blue glow',
      light: [218, 238, 244], dark: [16, 76, 120],
      tLight: [218, 238, 244], tDark: [22, 98, 150],
      glow: [70, 190, 255],
      solve: [[236, 250, 255], [160, 220, 250], [50, 140, 220]],
      bg: [[.01, .05, .12], [.05, .25, .42], [.30, .70, .90]] },
  };
  const ORDER = Object.keys(THEMES);
  let key = DEFAULT_THEME;
  try {
    const q = new URLSearchParams(location.search).get('theme');
    if (q && THEMES[q]) localStorage.setItem('pm-theme', q);
    const s = localStorage.getItem('pm-theme');
    if (s && THEMES[s]) key = s;
  } catch (e) { /* private mode: default theme */ }
  const T = { key, ...THEMES[key] };
  T.tLight = T.tLight || T.light; T.tDark = T.tDark || T.dark;
  window.PM_THEMES = THEMES; window.PM_THEME_ORDER = ORDER;
  window.PM_THEME = T;
  window.pmSetTheme = (k) => {
    if (!THEMES[k]) return;
    try { localStorage.setItem('pm-theme', k); } catch (e) { /* ignore */ }
  };
  const css = document.documentElement.style;
  const j = (c) => c.join(', ');
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  css.setProperty('--glow', j(T.glow));
  css.setProperty('--pl', j(T.light));   // light pearl
  css.setProperty('--pd', j(T.dark));    // dark pearl
  // histogram bars on the result card: the dark pearl, a little lifted
  css.setProperty('--bar', j(mix(T.dark, T.light, 0.18)));
  document.documentElement.dataset.theme = key;
})();
