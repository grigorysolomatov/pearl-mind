// Lift-look harness: the neon game's Play screen in isolation. Builds the
// page (Turning-wheel background, dark shade, Tilt Neon title, Back), a
// tiny router with the game's Vertical passage, the real campaign
// (lib/levels.js = neon-game levels, LEARN + PLAY, same unlock rule),
// simulated progress presets and a placeholder level / shop screen.
//
//   import { run } from './lib/harness.js';
//   import look from './NN.look.js';   // or inline
//   run(look, { name: 'Glass vaults' });
//
// URL: ?p=early|mid|late (default mid), ?tile=1 (gallery tile: no demo
// bar, no sound, slow idle), ?clean=1 (no demo bar), ?t=<s> (frozen
// clock for posters), ?mute.
// window.demo = { preset(p), unlockNext(), state() } for tests.
import { LEARN, PLAY } from './levels.js';
import { buildLift, floorName, pairImage, PAIR0 } from './lift.js';
import { env } from './env.js';
import { settings } from './sfx.js';

const QS = new URLSearchParams(location.search);
const CAMPAIGN = [...LEARN, ...PLAY], LEAD = LEARN.length;
const MEDALS = ['bronze', 'silver', 'gold', 'diamond'];
function medalFor(n, opt) {
  if (n <= opt) return 'diamond';
  if (n <= opt + Math.max(1, Math.round(.25 * opt))) return 'gold';
  if (n <= opt + Math.max(3, Math.round(.75 * opt))) return 'silver';
  return 'bronze';
}
// engine.js available(), verbatim rule
function available(solved) {
  const S = (lv) => solved.has(lv.id);
  const anyLater = CAMPAIGN.slice(LEAD).some(S);
  return CAMPAIGN.filter((lv, i) => {
    if (S(lv)) return true;
    if (i < LEAD) return i === 0 || S(CAMPAIGN[i - 1]);
    if (i - LEAD < 3) return anyLater || S(CAMPAIGN[LEAD - 1]);
    return S(CAMPAIGN[i - 3]);
  });
}
// presets: how many campaign levels (in order) are solved
const PRESETS = { early: 2, mid: 9, late: 24 };
const SIM = 'bt-liftlook.sim';
function bestFor(lv, i) {           // deterministic medal spread
  const k = (i * 7 + 3) % 5;        // 0 diamond, 1-2 gold, 3 silver, 4 bronze
  const o = lv.optimal || 3;
  return o + [0, 1, 1, Math.max(2, Math.round(.6 * o)), 4 + o][k];
}
let sim;
function load() {
  const p = QS.get('p');
  if (p && PRESETS[p] != null) return fromPreset(p);
  try { const s = JSON.parse(localStorage.getItem(SIM));
    if (s && s.solved) return s; } catch (_) { /* */ }
  return fromPreset('mid');
}
function fromPreset(p) {
  const solved = {};
  CAMPAIGN.slice(0, PRESETS[p]).forEach((lv, i) => {
    solved[lv.id] = bestFor(lv, i); });
  return { preset: p, solved };
}
const save = () => { try { localStorage.setItem(SIM, JSON.stringify(sim)); }
  catch (_) { /* */ } };

// ---- page shell --------------------------------------------------------
function shell(look, meta) {
  document.documentElement.dataset.look = meta.n ?? '';
  const st = document.createElement('style');
  st.textContent = BASE_CSS + (look.css || '');
  document.head.append(st);
  for (const href of ['lib/base.css']) {
    const l = document.createElement('link'); l.rel = 'stylesheet';
    l.href = href; document.head.prepend(l);
  }
  const shade = document.createElement('div'); shade.id = 'shade';
  const stage = document.createElement('main'); stage.id = 'stage';
  document.body.append(shade, stage);
  const s = document.createElement('script'); s.type = 'module';
  s.src = 'lib/bg.js'; document.body.append(s);
  if (!env.tile && !env.clean) {
    const bar = document.createElement('nav'); bar.id = 'demo';
    bar.innerHTML = ['early', 'mid', 'late'].map((p) =>
      `<button data-p="${p}">${p}</button>`).join('')
      + '<button data-unlock>+1</button>';
    bar.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.p) demo.preset(b.dataset.p); else demo.unlockNext();
    });
    document.body.append(bar);
  }
  if (env.tile) document.documentElement.classList.add('tile');
  return stage;
}
const BASE_CSS = `
:root { --cyan:#dcfdff; --pink:#ffe6fb; --amber:#fff0c8; }
.screen { height:100dvh; }
.screen h2.title { font-size:clamp(42px,12vw,64px); }
.screen.liftscreen { justify-content:flex-start; padding:0; }
.liftscreen h2.title { position:relative; z-index:2; margin:4.2vh 0 0;
  pointer-events:none; }
.lifthost { position:absolute; inset:0; z-index:1; overflow:hidden;
  touch-action:none; }
.liftcanvas { position:absolute; left:0; top:0; display:block; }
.liftlayer, .liftunder { position:absolute; left:0; top:0; right:0;
  height:0; will-change:transform; }
.liftunder { pointer-events:none; }
.liftunder .uroom { position:absolute; }
.vault, .shopdoor { position:absolute; border-radius:14px; }
.screen .vault:focus-visible { outline-offset:-3px; }
.screen .vault.pressed, .screen .vault:active,
.screen .shopdoor.pressed, .screen .shopdoor:active { opacity:1; }
.liftscreen .back { z-index:3; }
.placeholder { gap:22px; }
.placeholder .floor { font-size:28px; color:#fff0c8;
  text-shadow:0 0 6px rgba(255,190,60,.8); }
.placeholder canvas { width:min(84vw,340px); height:auto; }
.placeholder p { margin:0; color:#9fc6d2; font-size:17px; }
#demo { position:fixed; left:6px; top:6px; z-index:9; display:flex; gap:4px; }
#demo button { font:12px/1 system-ui,sans-serif; color:#9ab; padding:5px 7px;
  border-radius:7px; background:#000a; box-shadow:inset 0 0 0 1px #345; }
#demo button[aria-pressed=true] { color:#fff; box-shadow:inset 0 0 0 1px #ff0088; }
`;

// ---- Vertical passage (neon-game app.js, verbatim timings) ------------
const anim = (node, frames, opts) => node ? node.animate(frames,
  { fill: 'both', ...opts }).finished.catch(() => {}) : Promise.resolve();
const easeOut = 'cubic-bezier(.22, .8, .24, 1)';
const content = (s) => [...s.children].filter((n) => !n.matches('.back'));
const pose = (y, opacity) => ({ transform: `translate3d(0,${y}px,0)`, opacity });
async function passage(from, to, dir) {
  const distance = Math.min(96, innerHeight * .12);
  const out = content(from).map((n) => anim(n,
    [pose(0, 1), pose(-dir * distance, 0)],
    { duration: 190, easing: 'cubic-bezier(.4,0,.8,.4)' }));
  const inn = content(to).map((n) => anim(n,
    [pose(dir * distance, 0), pose(0, 1)],
    { duration: 250, delay: 170, easing: easeOut }));
  from.querySelector('.back').style.visibility = 'hidden';
  await Promise.all([...out, ...inn]);
}

// ---- screens -----------------------------------------------------------
let LOOK, stage, cur = null, busy = false, park = null;
const el = (t, c, x) => { const n = document.createElement(t);
  if (c) n.className = c; if (x != null) n.textContent = x; return n; };
function backBtn() {
  const b = el('button', 'back', 'Back'); b.dataset.back = '';
  b.addEventListener('click', () => nav.back()); return b;
}
function buildPlay() {
  const s = el('section', 'screen liftscreen'); s.dataset.screen = 'play';
  s.append(el('h2', 'title', 'Play'));
  const solved = new Set(Object.keys(sim.solved));
  const open = available(solved);
  buildLift(s, { levels: open, list: 'play',
    index: (lv) => CAMPAIGN.indexOf(lv), solved: (lv) => solved.has(lv.id),
    best: (lv) => sim.solved[lv.id] ?? null,
    medal: (lv) => solved.has(lv.id) ? medalFor(sim.solved[lv.id], lv.optimal)
      : null,
    park, ground: true }, LOOK);
  s.append(backBtn()); return s;
}
function buildPlaceholder(kind, arg) {
  const s = el('section', 'screen placeholder');
  s.dataset.screen = kind;
  if (kind === 'shop') {
    s.append(el('h2', 'title', env.shopName),
      el('p', null, 'The shop would open here'));
  } else {
    const i = +String(arg).split(':')[1], lv = CAMPAIGN[i];
    s.append(el('div', 'floor', floorName(i)));
    const P = pairImage(lv, 120, PAIR0);
    const c = el('canvas'); c.width = P.cv.width; c.height = P.cv.height;
    c.getContext('2d').drawImage(P.cv, 0, 0); s.append(c);
    s.append(el('p', null, 'The level would start here'));
  }
  s.append(backBtn()); return s;
}
const nav = {
  stack: [],
  state: () => ({ busy, screen: cur?.dataset.screen, depth: nav.stack.length }),
  async go(id, arg) {
    if (busy) return; busy = true;
    if (id === 'level') park = arg; else if (id === 'shop') park = 'shop';
    const to = buildPlaceholder(id, arg);
    nav.stack.push(cur); stage.append(to);
    await passage(cur, to, 1); cur.remove(); cur = to; busy = false;
  },
  async back() {
    if (busy || !nav.stack.length) return; busy = true;
    nav.stack.pop();
    const to = buildPlay(); stage.append(to);
    await passage(cur, to, -1); cur.remove(); cur = to; busy = false;
  },
};
function rebuild() {
  park = null; nav.stack = [];
  const s = buildPlay();
  if (cur) cur.remove();
  stage.append(s); cur = s; syncBar();
}
function syncBar() {
  document.querySelectorAll('#demo [data-p]').forEach((b) =>
    b.setAttribute('aria-pressed', String(b.dataset.p === sim.preset)));
}
const demo = {
  preset(p) { sim = fromPreset(p); save();
    try { localStorage.removeItem(env.seenKey); } catch (_) { /* */ }
    rebuild(); },
  unlockNext() {           // solve the current floor: a new one is revealed
    const solved = new Set(Object.keys(sim.solved));
    const i = CAMPAIGN.findIndex((lv) => !solved.has(lv.id));
    if (i < 0) return;
    sim.solved[CAMPAIGN[i].id] = bestFor(CAMPAIGN[i], i);
    sim.preset = 'custom'; save(); rebuild();
  },
  state: () => ({ preset: sim.preset, solved: Object.keys(sim.solved).length,
    open: available(new Set(Object.keys(sim.solved))).length }),
};

export function run(look, meta = {}) {
  LOOK = look; env.coins = 1240;
  addEventListener('keydown', (e) => { if (e.key === 'Escape') nav.back(); });
  stage = shell(look, meta);
  sim = load();
  // reveals: every preset starts 'seen'; unlockNext draws the new floor in
  try { localStorage.removeItem(env.seenKey); } catch (_) { /* */ }
  rebuild();
  window.nav = nav; window.demo = demo; window.settings = settings;
  window.liftlook = { n: meta.n, name: meta.name };
}
export { MEDALS };
