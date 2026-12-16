// Result-screen mockups: shared scaffold (data, outcomes, helpers).
//
// A version is NN.html with <main id="app"></main> that imports this
// module and calls
//   boot({ bg, build(d, k) })
// bg:    'none' | 'wheel' (Turning-wheel background, see bgDim) | 'oval'
//        ('wheel' plus the menu's soft dark oval over it)
// bgDim: CSS brightness of the wheel (default .45)
// build: returns one element (the screen). Put data-i="k" on parts to
//        stagger their entrance (k = 0, 1, 2 ...; <= 0.8 s in total).
// d:     the outcome (see OUTCOMES below; same facts as the game's
//        receipt.js): level, n, seconds, undos, medal, best, bestMedal,
//        improved (best < n: 'your best' line), unlocked (level|null),
//        next (level|null), own (this device's counts), players (shared
//        counts or null), revealBest (designer-only optimum or null),
//        firstClear, label.
// k:     helpers: el, pair, thumb, medal, picture, hist, button, time,
//        plural, palette.
//
// URL: ?o=0|1|2 picks the outcome, ?tile=1 (gallery tile: no toggle,
// replays the entrance every 6 s), ?clean=1 (no toggle; posters),
// ?t=<s> freezes the background, ?best=1 shows the designer-only optimum.
// window.res: { ready, outcome, check() } — check() lists overflowing
// text and tap targets under 48 px (QA).
import { el, pair, thumb, medal, paintBall } from './visuals.js';
import { paletteFor } from './palette.js';
import { PLAY } from './levels.js';

const QS = new URLSearchParams(location.search);
const TILE = QS.get('tile') === '1', CLEAN = TILE || QS.get('clean') === '1';
const byId = id => PLAY.find(l => l.id === id);
const LEVEL = byId('two-three');           // Play, optimum 4 (exact)
const NEXT = byId('arrows');               // next open Play level
const NEW = byId('left-right');            // opened by a first clear

// Shared histogram of 'two-three' as the score service returned it on
// 2026-12-16 ({"4":3}, three players); the run shown here is added, as
// the service would after this player's submission.
const SHARED = { 4: 3 };
const withRun = (c, n) => ({ ...c, [n]: (c[n] || 0) + 1 });

export const OUTCOMES = [
  { label: 'Diamond · first clear', n: 4, seconds: 38, undos: 0,
    medal: 'diamond', best: 4, bestMedal: 'diamond', firstClear: true,
    unlocked: NEW, own: { 4: 1 } },
  { label: 'Silver · replay', n: 6, seconds: 71, undos: 2,
    medal: 'silver', best: 4, bestMedal: 'diamond', firstClear: false,
    unlocked: null, own: { 4: 1, 6: 1 } },
  { label: 'Bronze · first clear', n: 11, seconds: 142, undos: 5,
    medal: 'bronze', best: 11, bestMedal: 'bronze', firstClear: true,
    unlocked: NEW, own: { 11: 1 } },
].map(o => ({ ...o, level: LEVEL, next: NEXT, improved: o.best < o.n,
  players: withRun(SHARED, o.n),
  revealBest: QS.get('best') === '1' ? LEVEL.optimal : null }));

export const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export const time = s => {
  s = Math.round(s);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60)
    .padStart(2, '0')}`;
};
export const MEDAL_NAME = { bronze: 'Bronze', silver: 'Silver',
  gold: 'Gold', diamond: 'Diamond' };
// Medal material colours (fixed, never themed).
export const MEDAL_RGB = { bronze: '232,150,90', silver: '215,225,240',
  gold: '255,205,80', diamond: '150,235,255' };

// The picture drawn big with the game's glowing discs (canvas).
export function picture(pts, px, level = LEVEL) {
  const cv = document.createElement('canvas');
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = cv.height = Math.round(px * dpr);
  cv.style.width = cv.style.height = px + 'px';
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  const pal = paletteFor(level.id), cell = px / 7.5, off = (px - 6 * cell) / 2;
  const set = new Set(pts.map(([r, c]) => (r + 3) * 7 + c + 3));
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    paintBall(g, off + c * cell, off + r * cell, cell, set.has(r * 7 + c), pal);
  }
  cv.className = 'picture';
  return cv;
}
// Histogram rows [[n, count, mine]] sorted by n (at most 12 columns,
// as the game shows).
export function hist(counts, mine) {
  return Object.entries(counts).map(([n, v]) => [+n, +v])
    .filter(([n, v]) => Number.isFinite(n) && v > 0)
    .sort((a, b) => a[0] - b[0]).slice(0, 12)
    .map(([n, v]) => [n, v, n === mine]);
}
// Which histogram the game shows: shared when >= 3 OTHER players.
export function chart(d) {
  const others = Object.values(d.players).reduce((a, b) => a + b, 0) - 1;
  return others >= 3 ? { label: 'Players’ best runs', rows: hist(d.players, d.n) }
    : { label: 'Your runs', rows: hist(d.own, d.n) };
}
export function button(label, action, cls = '') {
  const b = el('button', 'btn ' + cls, label); b.dataset.action = action;
  return b;
}

// Line icons for buttons (rounded strokes, currentColor).
export const ICON = {
  next: '<path d="M5 12h13M13 6l6 6-6 6"/>',
  retry: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/>',
  levels: '<circle cx="6" cy="6" r="2"/><circle cx="12" cy="6" r="2"/>'
    + '<circle cx="18" cy="6" r="2"/><circle cx="6" cy="12" r="2"/>'
    + '<circle cx="12" cy="12" r="2"/><circle cx="18" cy="12" r="2"/>'
    + '<circle cx="6" cy="18" r="2"/><circle cx="12" cy="18" r="2"/>'
    + '<circle cx="18" cy="18" r="2"/>',
  share: '<path d="M12 15V4M7 9l5-5 5 5M5 14v5h14v-5"/>',
};
export function iconButton(label, action, icon, cls = '') {
  const b = button('', action, cls);
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[icon]}`
    + `</svg><span>${label}</span>`;
  b.setAttribute('aria-label', label);
  return b;
}
// Histogram element: label + bars (height h px for the tallest).
export function histEl(d, h = 36, label = true) {
  const c = chart(d), box = el('div', 'hist');
  if (label) box.append(el('p', 't-label', c.label));
  const bars = el('div', 'bars'), max = Math.max(...c.rows.map(r => r[1]));
  for (const [n, v, mine] of c.rows) {
    const col = el('div', 'col' + (mine ? ' mine' : '')), bar = el('i');
    bar.style.height = Math.max(5, h * v / max) + 'px';
    col.append(bar, el('span', '', String(n))); bars.append(col);
  }
  box.append(bars); return box;
}
// 'Your best' line with the best medal (only when best < n).
export function bestEl(d, text = 'Your best') {
  if (!d.improved && d.revealBest == null) return null;
  const p = el('p', 'best t-small');
  if (d.improved) {
    p.append(el('span', '', text), medal(d.bestMedal, 'mini-medal'),
      el('span', '', String(d.best)));
  }
  if (d.revealBest != null) p.append(el('span', 'reveal',
    `Best possible ${d.revealBest}`));
  return p;
}
// The newly opened level as a tappable pair (only on a first clear).
export function unlockEl(d, px = 40, text = 'A new picture awaits') {
  if (!d.unlocked) return null;
  const b = el('button', 'unlock'); b.dataset.action = 'unlocked';
  b.append(el('span', 'unlock-label', text), pair(d.unlocked, px));
  return b;
}
// Mark a part for the staggered entrance: at(node, k) -> node.
export const at = (node, i) => { if (node) node.dataset.i = i; return node; };
// Standard action block: Next (primary, when there is a next level),
// Retry + Levels side by side, Share as a quiet text button + status.
export function actionsEl(d, { share = true, cls = 'acts' } = {}) {
  const acts = el('div', cls);
  if (d.next) acts.append(iconButton('Next', 'next', 'next', 'primary'));
  const row = el('div', 'row');
  row.append(iconButton('Retry', 'retry', 'retry'),
    iconButton('Levels', 'back', 'levels'));
  acts.append(row);
  if (share) {
    acts.append(iconButton('Share', 'share', 'share', 'plain share'),
      el('p', 'share-status'));
  }
  return acts;
}
// Stat cells [{v, l}] for moves / time / undos.
export const STATS = d => [
  { v: String(d.n), l: d.n === 1 ? 'move' : 'moves' },
  { v: time(d.seconds), l: 'time' },
  { v: String(d.undos), l: d.undos === 1 ? 'undo' : 'undos' },
];
const helpers = { actionsEl, STATS, at, el, pair, thumb, medal, picture, hist, chart, button, time,
  plural, palette: paletteFor, MEDAL_NAME, MEDAL_RGB, iconButton, histEl,
  bestEl, unlockEl, ICON };

function enter(root) {
  const parts = [...root.querySelectorAll('[data-i]')];
  const max = Math.max(0, ...parts.map(p => +p.dataset.i));
  const step = max ? Math.min(90, 380 / max) : 0;   // total <= 800 ms
  for (const p of parts) {
    p.getAnimations().forEach(a => a.cancel());
    p.animate([{ opacity: 0, transform: 'translateY(12px)' },
      { opacity: 1, transform: 'none' }],
    { duration: 420, delay: +p.dataset.i * step,
      easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'backwards' });
  }
}

export async function boot({ bg = 'none', bgDim = .45, build }) {
  document.documentElement.dataset.bg = bg;
  document.documentElement.style.setProperty('--bg-dim', bgDim);
  if (bg !== 'none') await import('./bg.js');
  await document.fonts.load('400 20px "Tilt Neon"').catch(() => {});
  const app = document.getElementById('app');
  let o = Math.max(0, Math.min(2, +(QS.get('o') || 0)));
  const bar = el('nav', 'outcomes');
  if (!CLEAN) document.body.append(bar);
  function show(i, animate = true) {
    o = i;
    const scr = build(OUTCOMES[o], helpers);
    scr.classList.add('scr');
    app.replaceChildren(scr);
    bar.replaceChildren(...OUTCOMES.map((x, j) => {
      const b = el('button', j === o ? 'on' : '', x.label);
      b.onclick = () => show(j); return b;
    }));
    app.onclick = e => {
      const b = e.target.closest('[data-action]'); if (!b) return;
      if (b.dataset.action === 'share') {
        const s = app.querySelector('.share-status');
        if (s) s.textContent = 'Copied';
      }
    };
    if (animate && QS.get('clean') !== '1') enter(scr);
    window.res.outcome = o;
  }
  window.res = { ready: false, outcome: o, OUTCOMES, check, show };
  show(o);
  if (TILE) setInterval(() => show(o), 6000);
  window.res.ready = true;
}

// QA: text that overflows its box or leaves the screen, buttons < 48 px.
function check() {
  const out = [], W = innerWidth, H = innerHeight;
  for (const n of document.querySelectorAll('#app *')) {
    const r = n.getBoundingClientRect();
    if (!r.width && !r.height) continue;
    const own = [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim());
    if (own && (n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n)
      .overflow !== 'visible' || r.left < -1 || r.right > W + 1
      || r.top < -1 || r.bottom > H + 1)) {
      out.push(['text', n.className || n.tagName, n.textContent.trim()
        .slice(0, 30), Math.round(r.left), Math.round(r.right),
      Math.round(r.top), Math.round(r.bottom)]);
    }
    if (n.matches('button, [data-action]') && (r.width < 48 || r.height < 48)) {
      out.push(['tap', n.textContent.trim().slice(0, 20),
        Math.round(r.width), Math.round(r.height)]);
    }
  }
  return out;
}
