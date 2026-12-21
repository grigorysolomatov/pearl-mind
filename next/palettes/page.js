// Options page: loads palettes.json and every NN.js, then paints the
// same six real levels with each palette using the game's own disc
// recipe (visuals.js), so the balls look exactly as in the game.
import { paintBall, thumb } from '../neon-game/visuals.js';
import { LEARN, PLAY } from '../neon-game/levels.js';

const SHOW = ['two-three', 'sleepy-sad-happy', 'padlock-open',
  'heart-mend', 'rocket-up', 'bulb-shine'];
const ALL = [...LEARN, ...PLAY];
const LEVELS = SHOW.map((id) => ALL.find((l) => l.id === id))
  .filter(Boolean);
const ARROW = '<svg viewBox="0 0 40 16" aria-hidden="true"><path '
  + 'd="M2 8H35M28 2L36 8L28 14" fill="none" stroke="currentColor" '
  + 'stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>'
  + '</svg>';
const el = (tag, cls, html) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (html != null) n.innerHTML = html;
  return n;
};

// One board as in play: 7x7 discs on black, ~phone width.
function board(level, pal) {
  const W = 330, dpr = Math.min(2, devicePixelRatio || 1);
  const cv = document.createElement('canvas');
  cv.width = cv.height = W * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, W);
  const cell = W / 7.4, off = (W - 6 * cell) / 2;
  const lit = new Set(level.start.map(([r, c]) => (r + 3) * 7 + c + 3));
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    paintBall(g, off + c * cell, off + r * cell, cell, lit.has(r * 7 + c), pal);
  }
  cv.setAttribute('aria-label', level.name);
  return cv;
}
function pairNode(level, pal, px) {
  const n = el('span', 'pair');
  n.append(thumb(level.start, px, pal), el('span', null, ARROW),
    thumb(level.target, px, pal));
  return n;
}

const meta = await (await fetch('palettes.json')).json();
const root = document.getElementById('opts');
for (const m of meta) {
  const mod = await import(`./${m.n}.js`);
  // Prefix keys so the shared sprite caches never mix palettes.
  const pal = (id) => ({ ...mod.paletteFor(id), key: m.n + ':' + id });
  const s = el('section', m.n === '01' ? 'ref' : null);
  s.id = 'p' + m.n;
  s.append(el('h2', null, `<b>${m.n}</b>${m.name}`), el('p', 'why', m.why));
  const w = m.worst;
  s.append(el('p', 'cvd', `smallest &Delta;E: normal ${w.normal} · protan `
    + `${w.protan} · deutan ${w.deutan} · tritan ${w.tritan}`));
  const sw = el('div', 'sw');
  for (const p of m.pairs) {
    sw.append(el('span', null,
      `<i style="background:${p.light}"></i><i style="background:${p.dark}"></i>`));
  }
  s.append(sw);
  const boards = el('div', 'boards');
  for (const lv of LEVELS) boards.append(board(lv, pal(lv.id)));
  s.append(boards);
  const lists = el('div', 'lists');
  for (const kind of ['black', 'menu']) {
    const list = el('div', 'list ' + kind);
    list.append(el('span', 'lab', kind === 'black' ? 'on black'
      : 'on the menu background'));
    for (const lv of LEVELS) list.append(pairNode(lv, pal(lv.id), 64));
    lists.append(list);
  }
  s.append(lists);
  root.append(s);
}
window.palettesReady = true;
