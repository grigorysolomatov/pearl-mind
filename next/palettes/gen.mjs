// Writes the palette options 02..12 (01 = the game's current
// palette.js, copied verbatim) and palettes.json with the names,
// rationales, display colours and colour-blind checks of all twelve.
// Run: node gen.mjs   (from design/palettes)
//
// Every option is specified in OKLCH ([L, C, h]) per ball: light =
// picture ball, dark = the other ball. Colours are gamut-mapped to
// sRGB by lowering chroma, then turned into the disc 'drive' values
// that visuals.js expects: its core shows 1 - exp(-1.68 * drive), so
// drive = -ln(1 - v) / 1.68 makes the core show the sRGB value v.
import { writeFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CORE = 1.68, CAP = .93;

// ---------- colour maths ----------
const lin = (v) => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
const gam = (v) => v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055;
function oklchToLinear([L, C, h]) {
  const a = C * Math.cos(h * Math.PI / 180), b = C * Math.sin(h * Math.PI / 180);
  const l = (L + .3963377774 * a + .2158037573 * b) ** 3;
  const m = (L - .1055613458 * a - .0638541728 * b) ** 3;
  const s = (L - .0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s,
    -.0041960863 * l - .7034186147 * m + 1.7076147010 * s];
}
function toSrgb([L, C, h]) {
  for (let c = C; c >= 0; c -= .002) {
    const rgb = oklchToLinear([L, c, h]);
    if (rgb.every((v) => v >= -1e-4 && v <= 1.0001)) {
      return rgb.map((v) => gam(Math.min(1, Math.max(0, v))));
    }
  }
  return oklchToLinear([L, 0, h]).map((v) => gam(Math.min(1, Math.max(0, v))));
}
const drive = (rgb) => rgb.map((v) => +(-Math.log(1 - Math.min(v, CAP)) / CORE)
  .toFixed(3));
const shown = (d) => d.map((c) => 1 - Math.exp(-CORE * c));
const hex = (rgb) => '#' + rgb.map((v) => Math.round(Math.max(0, Math.min(1, v))
  * 255).toString(16).padStart(2, '0')).join('');

// Machado et al. 2009, severity 1, linear RGB.
const CVD = {
  protan: [[.152286, 1.052583, -.204868], [.114503, .786281, .099216],
    [-.003882, -.048116, 1.051998]],
  deutan: [[.367322, .860646, -.227968], [.280085, .672501, .047413],
    [-.01182, .04294, .968881]],
  tritan: [[1.255528, -.076749, -.178779], [-.078411, .930809, .147602],
    [.004733, .691367, .3039]],
};
function lab(rgbLin) {
  const [r, g, b] = rgbLin.map((v) => Math.max(0, Math.min(1, v)));
  const X = (.4124 * r + .3576 * g + .1805 * b) / .95047;
  const Y = .2126 * r + .7152 * g + .0722 * b;
  const Z = (.0193 * r + .1192 * g + .9505 * b) / 1.08883;
  const f = (t) => t > .008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
  return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))];
}
const dE = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
function checks(lightShown, darkShown) {
  const A = lightShown.map(lin), B = darkShown.map(lin);
  const out = { normal: dE(lab(A), lab(B)) };
  for (const [k, M] of Object.entries(CVD)) {
    const mul = (v) => M.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);
    out[k] = dE(lab(mul(A)), lab(mul(B)));
  }
  out.darkL = lab(B)[0];       // how well the dark ball reads on black
  for (const k in out) out[k] = Math.round(out[k]);
  return out;
}

// ---------- the eleven new directions ----------
const P = (l, d) => [l, d];
const OPTIONS = [
  { n: '02', name: 'Curated duos',
    why: 'Eight hand-picked neon-sign pairs, each tuned by eye in OKLCH so '
      + 'both balls glow and no pair is muddy.',
    pairs: [
      P([.92, .17, 98], [.60, .25, 300]),   // lemon / violet
      P([.89, .13, 205], [.64, .26, 352]),  // ice cyan / hot pink
      P([.89, .15, 75], [.56, .22, 268]),   // amber / royal blue
      P([.92, .17, 128], [.54, .22, 280]),  // lime / indigo
      P([.91, .09, 355], [.57, .17, 238]),  // blush / deep sky
      P([.91, .13, 170], [.57, .24, 305]),  // mint / purple
      P([.89, .11, 55], [.55, .2, 255]),    // peach / cobalt
      P([.93, .08, 225], [.62, .23, 22]),   // frost / coral red
    ] },
  { n: '03', name: 'Analogous glide',
    why: 'Neighbouring hues (60-90 degrees apart), pale vs deep: calm, '
      + 'sunset-like pairs that never clash; lightness keeps them apart.',
    pairs: [
      P([.93, .16, 100], [.60, .22, 30]),   // gold -> vermilion
      P([.92, .17, 135], [.58, .13, 200]),  // lime -> teal
      P([.92, .10, 195], [.52, .21, 265]),  // aqua -> blue
      P([.91, .09, 230], [.55, .25, 305]),  // sky -> violet
      P([.91, .08, 300], [.60, .26, 350]),  // lavender -> pink
      P([.93, .10, 75], [.60, .22, 35]),    // apricot cream -> orange red
    ] },
  { n: '04', name: 'Jewel tones',
    why: 'Deep gemstones (sapphire, amethyst, ruby, emerald) against pale '
      + 'gem light (citrine, aquamarine, rose quartz): rich, never neon-cheap.',
    pairs: [
      P([.92, .14, 95], [.52, .2, 262]),    // citrine / sapphire
      P([.92, .1, 190], [.52, .23, 305]),   // aquamarine / amethyst
      P([.92, .07, 355], [.58, .15, 160]),  // rose quartz / emerald
      P([.93, .08, 85], [.54, .21, 18]),    // champagne / ruby
      P([.93, .15, 125], [.50, .22, 300]),  // peridot / amethyst
      P([.94, .05, 250], [.55, .22, 0]),    // moonstone / garnet
    ] },
  { n: '05', name: 'Pastel neon',
    why: 'A near-white pastel picture ball over one saturated neon ball: '
      + 'airy and soft, the colour lives in one ball only.',
    pairs: [
      P([.95, .06, 205], [.63, .27, 352]),
      P([.96, .07, 98], [.58, .26, 298]),
      P([.95, .05, 350], [.58, .18, 235]),
      P([.96, .08, 130], [.62, .28, 330]),
      P([.96, .06, 70], [.54, .22, 266]),
      P([.95, .05, 300], [.62, .14, 190]),
    ] },
  { n: '06', name: 'Limited six',
    why: 'Only six colours in the whole game (ice, gold, mint vs magenta, '
      + 'violet, blue), mixed into six pairs: a coherent signature set.',
    pairs: (() => {
      const ice = [.93, .09, 210], gold = [.91, .15, 92], mint = [.92, .13, 162];
      const mag = [.62, .27, 342], vio = [.57, .25, 298], blu = [.54, .21, 262];
      return [P(ice, mag), P(gold, vio), P(mint, vio), P(gold, blu),
        P(ice, vio), P(mint, mag)];
    })() },
  { n: '07', name: 'OKLCH uniform',
    why: 'Every light ball at one perceptual lightness and chroma, every '
      + 'dark ball at another: only hue changes, so no level looks heavier.',
    pairs: [[75, 265], [100, 298], [130, 255], [165, 285], [200, 330],
      [230, 355]].map(([a, b]) => P([.91, .14, a], [.60, .22, b])) },
  { n: '08', name: 'Menu neons',
    why: 'Built from the menu\'s own pink, cyan and amber tubes plus '
      + 'violet, so every level matches the title and buttons.',
    pairs: [
      P([.92, .11, 205], [.66, .27, 345]),  // cyan tube / pink tube
      P([.95, .08, 88], [.64, .27, 345]),   // amber / pink
      P([.95, .08, 88], [.56, .25, 300]),   // amber / violet
      P([.93, .07, 345], [.60, .15, 230]),  // pink white / deep cyan
      P([.92, .11, 205], [.57, .25, 300]),  // cyan / violet
    ] },
  { n: '09', name: 'Sunset over sea',
    why: 'Warm sunset lights (gold, apricot, rose) over cool sea darks '
      + '(ocean, indigo, cyan blue): one landscape, many levels.',
    pairs: [
      P([.92, .15, 92], [.52, .2, 275]),    // gold / indigo
      P([.90, .12, 62], [.56, .17, 245]),   // apricot / ocean
      P([.90, .09, 15], [.58, .14, 222]),   // rose / sea blue
      P([.91, .10, 45], [.50, .19, 268]),   // peach / night blue
      P([.94, .13, 105], [.56, .2, 290]),   // lemon / dusk violet
    ] },
  { n: '10', name: 'Tonal glow',
    why: 'One hue per level: a pale tint and its own deep neon. The most '
      + 'restful option; lightness alone separates the balls.',
    pairs: [0, 25, 155, 195, 230, 265, 300, 330].map((h) =>
      P([.95, .06, h], [h === 25 || h === 155 ? .60 : .56, .25, h])) },
  { n: '11', name: 'White and colour',
    why: 'The picture is always warm white; each level is named by one '
      + 'radiant colour. Clearest picture, simplest look.',
    pairs: [350, 300, 265, 232, 158, 28, 330].map((h) =>
      P([.97, .02, 85], [.60, .26, h])) },
  { n: '12', name: 'Cool night',
    why: 'Only the cool half of the wheel (ice, aqua, lilac, mint vs blue, '
      + 'violet, magenta): a calm nocturnal set without warm clashes.',
    pairs: [
      P([.93, .09, 210], [.62, .27, 338]),
      P([.92, .12, 185], [.56, .25, 300]),
      P([.92, .07, 305], [.53, .2, 262]),
      P([.93, .12, 165], [.53, .24, 285]),
      P([.93, .09, 210], [.64, .25, 0]),
      P([.92, .12, 185], [.60, .27, 330]),
    ] },
];

// ---------- writers ----------
const SEED = `export function paletteFor(id) {
  let seed = 2166136261;
  for (const c of id) seed = Math.imul(seed ^ c.charCodeAt(0), 16777619);
  seed >>>= 0;
  const [light, dark] = PAIRS[seed % PAIRS.length];
  return { key: id, light, dark };
}
`;
function wrap(text, w = 76) {
  const words = text.split(' '), lines = []; let cur = '';
  for (const x of words) {
    if ((cur + ' ' + x).trim().length > w) { lines.push(cur); cur = x; }
    else cur = (cur + ' ' + x).trim();
  }
  if (cur) lines.push(cur);
  return lines.map((l) => '// ' + l).join('\n');
}
const meta = [];
async function current() {
  const mod = await import(pathToFileURL('./01.js').href + '?' + Date.now());
  const src = readFileSync('./01.js', 'utf8');
  const PAIRS = eval(src.match(/const PAIRS = (\[[\s\S]*?\]);/)[1]);
  const hue = (deg) => [0, 2 / 3, 1 / 3].map((k) => {
    const f = ((deg / 360 + k) % 1 + 1) % 1;
    const x = Math.max(0, Math.min(1, Math.abs(f * 6 - 3) - 1));
    return x * x * (3 - 2 * x);
  });
  const pairs = PAIRS.map(([hl, hd]) => {
    const l = hue(hl).map((v) => .12 + v), d = hue(hd).map((v) => .02 + .62 * v);
    return { light: hex(shown(l)), dark: hex(shown(d)),
      check: checks(shown(l), shown(d)) };
  });
  void mod;
  meta.push({ n: '01', name: 'Current (reference)',
    why: 'Today\'s palette.js: 14 hue pairs >= 128 degrees apart on a '
      + 'smoothstep rainbow, dark ball at 62 % brightness.', pairs });
}
await current();
// Colour-blind floor: every pair keeps CIELAB distance >= MIN_CVD under
// simulated protan, deutan and tritan vision; where it does not, the dark
// ball is lowered in OKLCH lightness (hue and chroma kept) until it does.
const MIN_CVD = 40;
function settle(l, d) {
  let dd = [...d];
  for (;;) {
    const c = checks(shown(drive(toSrgb(l))), shown(drive(toSrgb(dd))));
    if (Math.min(c.protan, c.deutan, c.tritan) >= MIN_CVD || dd[0] <= .4) {
      return dd;
    }
    dd[0] -= .01;
  }
}
for (const o of OPTIONS) {
  const rows = o.pairs.map(([l, d0]) => {
    const d = settle(l, d0);
    const L = drive(toSrgb(l)), D = drive(toSrgb(d));
    return { L, D, light: hex(shown(L)), dark: hex(shown(D)),
      check: checks(shown(L), shown(D)) };
  });
  const body = rows.map((r) => `  [[${r.L.join(', ')}], [${r.D.join(', ')}]],`
    + ` // ${r.light} / ${r.dark}`).join('\n');
  const src = `// Level palette option ${o.n}: ${o.name}.\n${wrap(o.why)}\n`
    + '// Drop-in for design/neon-game/palette.js. Each pair is [light, dark]\n'
    + '// as disc drive values (core shows 1 - exp(-1.68 * v)); the picture\n'
    + '// ball is light. Pairs are picked per level id, stable across order.\n'
    + `const PAIRS = [\n${body}\n];\n${SEED}`;
  writeFileSync(`./${o.n}.js`, src);
  meta.push({ n: o.n, name: o.name, why: o.why,
    pairs: rows.map(({ light, dark, check }) => ({ light, dark, check })) });
}
for (const m of meta) {
  const worst = {};
  for (const k of ['normal', 'protan', 'deutan', 'tritan', 'darkL']) {
    worst[k] = Math.min(...m.pairs.map((p) => p.check[k]));
  }
  m.worst = worst;
  console.log(m.n, m.name.padEnd(20), JSON.stringify(worst));
}
writeFileSync('./palettes.json', JSON.stringify(meta, null, 1) + '\n');
