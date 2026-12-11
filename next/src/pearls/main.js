// Minimal build: a full-screen grid of pearls that now and then
// twists a 3x3 block (the eight outer pearls rotate a quarter turn
// around the centre one). Nothing else yet. The full game is still in
// full.html and src/ui/; this file uses none of it.

import { startOcean } from './ocean.js?v=rd1';
import { startStars } from './stars.js?v=st1';
import { warp } from './warp.js?v=w2';
import { startWarpFx, frameWarpFx } from './warpfx.js?v=fx1';
import { palette } from './palettes.js';
import { startMenu } from './menu.js?v=fx2';
import { glowColor, CYCLE } from './hue.js?v=th1';
import * as LV from './levels.js?v=lv27';
import { initSound, soundOn, setSound, click, undoTick, chime, tap,
  shrug } from './sound.js?v=s2';
import { record, isSolved, bestOf, localCounts, submitSolve, medalFor,
  MEDALS } from './scores.js?v=sc6';
import { showResult, hideResult, medalArt, pairMark } from './result.js?v=ma1';
import { createBoardGL } from './boardgl.js?v=b3d1';
import { GLOSS } from './ballglsl.js?v=b3d1';
import { startFireworks, stopFireworks, lastPeak } from './fireworks.js?v=fw1';
import { woodTexture } from './woodboard.js?v=wb1';
// WOOD_BOARD (12-11): dark wooden board under thumbnails and the level
// grid (index.html #woodboard, html.wood-board CSS). false = the old
// black boxes, no board.
const WOOD_BOARD = true;
if (WOOD_BOARD) { document.documentElement.classList.add('wood-board');
  document.documentElement.style.setProperty('--wood',
    `url(${woodTexture()})`); }
function placeWoodBoard() {
  const b = document.getElementById('woodboard'); if (!b) return;
  const m = CELL * 0.7; // margin around the outer ball centres
  b.style.left = `${ox - m}px`; b.style.top = `${oy - m}px`;
  b.style.width = `${(N - 1) * CELL + 2 * m}px`;
  b.style.height = `${(N - 1) * CELL + 2 * m}px`;
  b.style.borderRadius = `${CELL * 0.35}px`;
}

// Level lists. PLAY may be missing while the level set is rebuilt:
// the Play screen then falls back to the parked pictures.
const LEARN = LV.LEARN || [];
const PLAY = LV.PLAY || LV.PARKED || [];
const ALL = [...LEARN, ...PLAY, ...(LV.PARKED || []),
  ...(Array.isArray(LV.DAILY) ? LV.DAILY : [])];
// ?dev=1: god mode (everything unlocked; nothing is locked yet, the
// hook stays for later) plus pearlsDebug.solveNow().
const DEV = new URLSearchParams(location.search).get('dev') === '1';
// Designer reveal (Grigory 12-10): players never see the optimum (a
// mystery that invites replay; medals hint at it). ?best=1 shows it on
// the receipt and remembers that on this device; ?best=0 hides it.
const REVEAL_BEST = (() => {
  const q = new URLSearchParams(location.search).get('best');
  try {
    if (q === '1') localStorage.setItem('pm-reveal-best', '1');
    if (q === '0') localStorage.removeItem('pm-reveal-best');
    return localStorage.getItem('pm-reveal-best') === '1';
  } catch { return q === '1'; }
})();
// God mode (12-10): a setting (Settings panel, localStorage 'pm-god')
// that unlocks every level, shows the perfect count in the level and
// on the receipt, and offers Watch (a perfect solution played on the
// board). ?dev=1 turns it on for this visit only; ?best=1 keeps its own
// receipt reveal. GOD_MODE = false: ?dev=1 and ?best=1 alone, as before.
const GOD_MODE = true;
try { if (DEV) sessionStorage.setItem('pm-god-visit', '1'); } catch { /* */ }
const godOn = () => (!GOD_MODE ? DEV : (() => {
  try {
    return localStorage.getItem('pm-god') === '1'
      || sessionStorage.getItem('pm-god-visit') === '1';
  } catch { return DEV; }
})());
function setGod(on) {
  try {
    if (on) localStorage.setItem('pm-god', '1');
    else {
      localStorage.removeItem('pm-god');
      sessionStorage.removeItem('pm-god-visit');
    }
  } catch { /* */ }
  document.documentElement.classList.toggle('god', godOn());
}
document.documentElement.classList.toggle('god', GOD_MODE && godOn());
const revealOn = () => REVEAL_BEST || (GOD_MODE && godOn());
// Gentle unlock (12-10): in Play the first GENTLE_OPEN unsolved levels
// (list order) are open; solving one opens the next. Solved levels stay
// open; Learn and Daily are always open; the list shows the open ones
// and one quiet veiled pair as a hint that more exists. false: all open.
const GENTLE_UNLOCK = true;
const GENTLE_OPEN = 3;
function gentleLocked(lv) {
  const i = PLAY.indexOf(lv);
  if (i < 0 || isSolved(lv.id) || lv === dailyLevel()) return false;
  let before = 0; // unsolved levels earlier in the list
  for (let k = 0; k < i; k++) if (!isSolved(PLAY[k].id)) before++;
  return before >= GENTLE_OPEN;
}
// Branch unlock (12-11): Play is dealt round-robin into UNLOCK_BRANCHES
// branches in difficulty order (level k is on branch k % 3); the first
// level of each branch starts open and beating a level (any medal)
// opens the next one on its branch, so about three unsolved levels are
// open at a time. Level data is untouched. false: GENTLE_UNLOCK's rule
// (the first three unsolved levels in list order) as before.
const BRANCH_UNLOCK = true;
const UNLOCK_BRANCHES = 3;
function branchLocked(lv) {
  const i = PLAY.indexOf(lv);
  if (i < UNLOCK_BRANCHES || isSolved(lv.id) || lv === dailyLevel()) {
    return false;
  }
  return !isSolved(PLAY[i - UNLOCK_BRANCHES].id);
}
const isLocked = (lv) => !godOn() && !!lv
  && (!!lv.locked || (GENTLE_UNLOCK
    && (BRANCH_UNLOCK ? branchLocked(lv) : gentleLocked(lv))));
// Unlock as a reward (12-11): a solve that opens new levels says so on
// the receipt ("You unlocked a new level" + its start = target pair;
// tap the pair to play it) and the next time the Play list shows, the
// new pair fades in once with a soft swell of its frames (menus only).
// Pending reveals survive a reload (localStorage 'pm-unlock-new').
// false: levels open silently, as before.
const UNLOCK_REWARD = true;
const openPlay = () => PLAY.filter((l) => !isLocked(l) && !isSolved(l.id));
function pendingReveal() {
  try { return JSON.parse(localStorage.getItem('pm-unlock-new')) || []; }
  catch { return []; }
}
function setPendingReveal(ids) {
  try {
    if (ids.length) localStorage.setItem('pm-unlock-new', JSON.stringify(ids));
    else localStorage.removeItem('pm-unlock-new');
  } catch { /* */ }
}
// Daily: one Play pair per UTC date, picked by a hash of the day number.
// Easier daily (12-10): only from the easier two thirds of Play (by
// best possible count, list order on ties). false: the whole list.
const DAILY_EASY = true;
// Light daily (12-10): rank by best possible count AND white pearls
// (sum of the two ranks; a plain (optimal, whites) sort still kept
// near-full boards) and keep the easier half, so dailies are short and
// readable. false: the two thirds by best possible count alone.
const DAILY_LIGHT = true;
// Daily third (12-10): the light rank keeps the easiest third, not
// half. false: the easier half.
const DAILY_THIRD = true;
function dailyPool() {
  if (!DAILY_EASY) return PLAY;
  const opt = (l) => l.optimal || 99;
  const wh = (l) => (l.start || l.pattern || []).length;
  const rank = (f, l) => PLAY.filter((m) => f(m) < f(l)).length;
  const k = PLAY.map((l, i) => [DAILY_LIGHT ? rank(opt, l) + rank(wh, l)
    : opt(l), opt(l), i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]
    || a[2] - b[2]).map((x) => PLAY[x[2]]);
  return k.slice(0, Math.max(1, Math.ceil(k.length
    * (DAILY_LIGHT ? (DAILY_THIRD ? 1 / 3 : 1 / 2) : 2 / 3))));
}
// Own daily list (12-10): when levels.js exports DAILY (pairs never in
// Learn or Play), day N shows DAILY[N % length], a fixed cycle with no
// repeat inside it. false (or no DAILY): the hashed pick from Play.
const DAILY_OWN = true;
const DAILY = DAILY_OWN && Array.isArray(LV.DAILY) ? LV.DAILY : [];
function dailyLevel() {
  const d = new Date();
  const day = Math.floor(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(),
    d.getUTCDate()) / 864e5);
  if (DAILY.length) return DAILY[day % DAILY.length];
  if (!PLAY.length) return null;
  const pool = dailyPool();
  let h = Math.imul(day ^ 0x5bd1e995, 2654435761) >>> 0;
  h ^= h >>> 15;
  return pool[(h >>> 0) % pool.length]; // >>> 0: ^ yields int32
}
const SCREENS = { ...(LV.SCREENS || {}), learn: LEARN,
  play: (LV.SCREENS && LV.SCREENS.play) || PLAY,
  get daily() { const l = dailyLevel(); return l ? [l] : []; } };
let screenNow = null; // the open start-menu screen ('learn', ...)
initSound();

const PAL = palette();
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
document.documentElement.style.background = hex(PAL.water);
document.querySelector('meta[name=theme-color]')
  ?.setAttribute('content', hex(PAL.water));

const MENU_CELL = 46; // cell size in CSS pixels on the menus
let CELL = MENU_CELL; // a level's 7x7 board uses bigger cells
const N = 7; // a level's board is N x N
// Par up front (12-10): the counter shows from the start and reads
// "0 moves \u00b7 best 4"; false restores it showing only once moved.
const PAR_UPFRONT = true;
// No par in play (12-10): the counter shows only the plain move count,
// faint, and only once there is a move; the optimum is never shown in
// play or in the share text (medal tiers imply it). false restores
// "0 moves \u00b7 best 4" and "best possible N" in the share text.
const NO_PAR_IN_PLAY = true;
let level = null; // the open level, or null on the menus
let dailyDirect = false; // the open level came straight from the menu
// Solve celebration state (see checkSolved).
const WAVE_MS = 900;
// The solved picture lights up in place: one smooth purple/pink glow
// on the picture pearls, no moving front (12-10). false restores the
// glow wave running out from the last pivot.
const PICTURE_GLOW = true;
const GLOW_MS = 1500; // length of the picture glow
// Glow size (cells) and strength. 12-10: 2.4 / 1.0 (was 1.7 / 0.8,
// which hid under the bigger flat pearls and barely showed on phones).
// CALM_SOLVE 12-11: gain 0.7 (was 1.0) for a gentler solve glow.
const GLOW_SIZE = 2.4; const GLOW_GAIN = 0.7;
const waveMs = () => (PICTURE_GLOW ? GLOW_MS : WAVE_MS);
// After a real solve the result card opens on its own once the glow
// ends, as if Submit were tapped (12-10). false: Submit only.
const AUTO_RESULT = true;
let autoPending = false; // this visit's solve still owes its card
// Solve hold (12-10): after the glow the solved picture stays fully lit
// for HOLD_MS (Submit hidden meanwhile) before the level layer fades
// and the card opens; the card shows the target picture small above
// the move count. false: the card follows the glow at once, no picture.
const SOLVE_HOLD = true;
const HOLD_MS = 1200;
// Solve bloom (12-10): at the solve moment the picture's glow swells
// once, wider and brighter, and settles over BLOOM_MS (drawn inside the
// picture glow; twists and input untouched). false: the glow alone.
const SOLVE_BLOOM = true;
const BLOOM_MS = 800;
const BLOOM_SWELL = 0.4; const BLOOM_ALPHA = 0.5; // 12-11, was 0.8 / 1
const HOLD_K = 0.45; // glow strength the picture keeps through the hold
// FIREWORKS 12-11 (Grigory picked gallery #7 'Picture bursts'): on a
// solve every white picture ball fires a burst, in waves climbing the
// medal ladder (bronze; +silver; +gold; +diamond with a centre finale),
// stopping at the medal earned. Wave 1 starts as the glow pulse peaks
// (FW_DELAY); the hold before the card stretches until the last wave
// has opened. false (or ?fw=off for one visit) = glow pulse only.
const FIREWORKS = true
  && new URLSearchParams(location.search).get('fw') !== 'off';
const FW_DELAY = 0.45; // s after the solve = glow peak (0.3 * GLOW_MS)
let fwHoldMs = HOLD_MS; // this solve's hold (longer for more waves)
// Wheel closes at the solve (12-10): the wheel and pivot ring shrink
// away (hideSteer) the moment the picture is solved, so the solved board
// stands clean. false: they stay until the hold.
const WHEEL_CLOSE_SOLVE = true;
let holdT = 0; let holdLit = false;
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)');
let wave = null; // { t0, r, c }
let noopPulse = null; // free-turn dim pulse, see NOOP_CUE
let celebrated = false; // this level visit already had its wave
let lastPivot = null; // { r, c } of the last move or undo
let waveSpr = null;
let ring = null; // white pivot rim: { r, c, t0, t1 (hide time) }
let swap = null; // a running Release: { t0, pairs: [[r1,c1,r2,c2]], target }
// pearl sprite size as a share of the cell; 0.94 leaves room for the
// preview-look discs (PREVIEW_LOOK), 0.84 before (12-10)
const SCALE = 0.94;
const DARK_SHARE = 0.5; // half the menu dots are invisible (was 0.75)
const RATE = 1; // twists per second on average (random waits)
const TWIST_MS = 900;
const MAX_ACTIVE = 4;

// Pearl body colours, from the chosen palette (palettes.js).
const PEARLS = [
  { body: PAL.light },
  { body: PAL.dark },
];

// Perf (polish 12-11): the ocean shader layer only draws colour ripples;
// with COLOR_RIPPLES off it ran unseen at 30 fps under the tunnel. The
// stub keeps every ocean.* call a no-op; COLOR_RIPPLES = true starts it.
const OCEAN_STUB = { ripple() {}, clear() {}, glowAt: () => 0, live: () => false };
let ocean = OCEAN_STUB; // started below COLOR_RIPPLES when it is true
// startStars(); // stars off for now (Grigory 12-09)
// Background shader trial (Grigory 12-09). bgshader.js is local only
// (third-party licence, not in git); a missing file just means no
// background. BG_SHADER = false turns it off.
const BG_SHADER = true;
// BG = 'spiral' (option 8, Grigory 12-09) or 'iq' (his pasted shader)
const BG = 'tunnel'; // 'tunnel' (tunnel options 4, no. 2, calmed; 12-09)
if (BG_SHADER && BG === 'tunnel') import('./tunnelbg.js?v=rv2')
  .then((m) => m.startTunnelBg());
if (BG_SHADER && BG === 'spiral') import('./spiralbg.js?v=sp1')
  .then((m) => m.startSpiralBg());
if (BG_SHADER && BG === 'iq') import('./bgshader.js?v=bg1')
  .then((m) => m.startBgShader()).catch(() => {});
// Level space (polish 12-10): a very faint, slowly drifting space
// backdrop (soft violet/pink nebula, tiny stars) behind a level's
// board, src/pearls/levelspace.js + index.html #levelspace.
// false: levels on plain black again.
const LEVEL_SPACE = true;
if (LEVEL_SPACE) import('./levelspace.js?v=p1')
  .then((m) => m.startLevelSpace()).catch(() => {});
// Level backdrops (eve 12-10): per-level / per-group backdrop shaders
// in src/pearls/levelbg.js (listens to the 'pm-level' event). Missing
// file or false: only the level space above.
const LEVEL_BG = true;
if (LEVEL_BG) import('./levelbg.js?v=p1')
  .then((m) => m.startLevelBg && m.startLevelBg()).catch(() => {});
startWarpFx();
window.pearlsDebug = { ocean }; // for console experiments
const cv = document.getElementById('pearls');
const ctx = cv.getContext('2d');
let W = 0; let H = 0; let dpr = 1; let rows = 0; let cols = 0;
let ox = 0; let oy = 0; let sprites = [];
let grid = []; let active = []; let raf = 0; let timer = 0;

const easeOutQuint = (t) => 1 - (1 - t) ** 5;
const rgb = (c, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// One pearl sprite, polished: a smooth shaded body (lit from the top
// left, deep at the lower right), a pink bounce light along the lower
// rim (the glow colour reflected from below), and a small crisp
// specular highlight with a soft sheen around it. SHINE sets the
// highlight strength, BOUNCE the pink reflection (0 = none).
const SHINE = 0.95 * GLOSS;
const BOUNCE = 0.45;
// Tunnel balls (Grigory 12-09): board pearls drawn exactly like the
// tunnel background's balls (tunnelbg.js orb(): dim flat fill, bright
// inner rim, soft round glow; light = pale pink-white, dark = deep
// purple). TUNNEL_BALLS = false brings the polished pearls back.
const TUNNEL_BALLS = true;
// Pearl radius in cells (Grigory 12-10: as big as in the thumbnails,
// which read better). The rim scales with it. 0.36 = the old size,
// matching the tunnel's balls.
const BALL_R = 0.36;
// Preview look (Grigory 12-10): board pearls drawn like the thumbnail
// pearls: flat solid discs (#f4f0f8 white with a soft glow, #4a1574
// purple), no rim, nearly touching. false: the rimmed tunnel balls.
const PREVIEW_LOOK = true;
const PREVIEW_R = 0.44; // radius in cells, as in the thumbnails
const THEME_HALO = true;
// NO_GLOW 12-11: index.html's window.PM_NO_GLOW (true) drops every canvas halo
const NO_GLOW = !!window.PM_NO_GLOW;
// Colour theme (12-11, src/pearls/themes.js, loaded by index.html);
// the fallback is the purple look.
const THEME = window.PM_THEME || { key: 'purple', light: [244, 240, 248],
  dark: [74, 21, 116], solve: [[255, 235, 250], [255, 140, 220],
    [200, 60, 255]] };
function previewBall(p, d) {
  const px = Math.max(2, Math.round(d * dpr));
  const s = document.createElement('canvas');
  s.width = s.height = px;
  const g = s.getContext('2d');
  const k = px / SCALE; // sprite pixels per cell
  const r = PREVIEW_R * k; const light = p !== PEARLS[1];
  // THEME_HALO 12-11: the light pearl's halo in its own colour (was
  // white rgba(255,255,255,.5)), so cream pearls do not look grey-edged
  if (light && !NO_GLOW) { g.shadowColor = THEME_HALO ? rgb(THEME.light, 0.5)
    : 'rgba(255,255,255,.5)'; g.shadowBlur = 0.12 * k; }
  g.fillStyle = rgb(light ? THEME.light : THEME.dark); // themes 12-11
  g.beginPath(); g.arc(px / 2, px / 2, Math.min(r, px / 2 - 0.03 * k), 0,
    2 * Math.PI); g.fill();
  if (WOOD_GRAIN) woodGrain(g, px, Math.min(r, px / 2 - 0.03 * k), light,
    grainSeed);
  return s;
}
// Wood grain (12-11 experiment, Grigory: walnut and maple pearls,
// likely too busy): procedural rings with a wobble, cut along the
// grain, painted over the board pearls' flat discs (dark = walnut,
// light = maple). Board only; tunnel and thumbnails stay flat.
// false restores the plain discs.
const WOOD_GRAIN = true;
// 12-11: each pearl gets one of WOOD_VARS grain variants at random
// (Grigory: identical pearls looked weird); the variant travels with
// the pearl when it turns (vgrid, rotated in commit()).
const WOOD_VARS = 16;
let grainSeed = 0; let woodVars = null; let vgrid = null;
function vAt(r, c) {
  if (!WOOD_GRAIN || !level || !woodVars) return undefined;
  if (!vgrid || vgrid.length !== rows || vgrid[0].length !== cols)
    vgrid = Array.from({ length: rows }, () => Array.from({ length: cols },
      () => Math.floor(Math.random() * WOOD_VARS)
        | (Math.floor(Math.random() * 4) << 4))); // bits 4..5: quarter turns
  return vgrid[r] ? vgrid[r][c] : undefined;
}
function makeWoodVars() {
  if (!WOOD_GRAIN) { woodVars = null; return; }
  woodVars = PEARLS.map((p) => Array.from({ length: WOOD_VARS }, (_, k) => {
    grainSeed = k + 1; const sp = pearl(p, CELL * SCALE); grainSeed = 0;
    sp.bv = PEARLS.indexOf(p); sp.seed = k + 1; // BOARD_SHADER: which ball
    return sp; }));
  makeShade();
}
const spr = (v, vv) => (vv !== undefined && woodVars ? woodVars[v][vv & 15]
  : sprites[v]);
// Sphere shading (12-11 experiment, Grigory: less flat): over each board
// pearl a fixed light from the top left (multiplied shade + a faint
// highlight) that does not turn with the grain. false: flat discs.
const SPHERE_SHADE = true;
let shadeSpr = null; let hiSpr = null;
function makeShade() {
  if (!SPHERE_SHADE) { shadeSpr = hiSpr = null; return; }
  const px = Math.max(2, Math.round(CELL * SCALE * dpr)); const k = px / SCALE;
  const r = Math.min(PREVIEW_R * k, px / 2 - 0.03 * k); const c = px / 2;
  const mk = () => { const cv = document.createElement('canvas');
    cv.width = cv.height = px; return cv; };
  const a = mk(); const b = mk();
  const ga = a.getContext('2d'); const gb = b.getContext('2d');
  const ia = ga.createImageData(px, px); const ib = gb.createImageData(px, px);
  const L = [-0.45, -0.6, 0.66]; const ln = Math.hypot(...L);
  L[0] /= ln; L[1] /= ln; L[2] /= ln;
  const H = [L[0], L[1], L[2] + 1]; const hn = Math.hypot(...H);
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const qx = (x + 0.5 - c) / r; const qy = (y + 0.5 - c) / r;
    const q2 = qx * qx + qy * qy; const edge = (1 - Math.sqrt(q2)) * r;
    // BALL_EDGE (12-11): the shade is opaque a little past the rim and
    // the ball is cut by one clean mask afterwards (see blit), so the
    // rim pixels get the full shade (was: a bright, dotted outline)
    const al = BALL_EDGE ? (edge > -2 ? 1 : 0)
      : Math.max(0, Math.min(1, edge + 0.5)); if (!al) continue;
    const z = Math.sqrt(Math.max(0, 1 - Math.min(1, q2)));
    const dif = Math.max(0, qx * L[0] + qy * L[1] + z * L[2]);
    const m = (0.62 + 0.38 * dif) * (0.85 + 0.15 * z);
    const sp = Math.pow(Math.max(0, (qx * H[0] + qy * H[1] + z * H[2]) / hn), Math.max(30 * GLOSS, 1));
    const i = (y * px + x) * 4;
    ia.data[i] = ia.data[i + 1] = ia.data[i + 2] = 255 * m;
    ia.data[i + 3] = 255 * al;
    ib.data[i] = ib.data[i + 1] = ib.data[i + 2] = 255;
    ib.data[i + 3] = 255 * al * 0.22 * GLOSS * sp;
  }
  ga.putImageData(ia, 0, 0); gb.putImageData(ib, 0, 0);
  shadeSpr = a; hiSpr = b;
  // the mask: one antialiased disc, and a scratch canvas per frame-ball
  maskSpr = mk(); const gm = maskSpr.getContext('2d');
  gm.fillStyle = '#fff'; gm.beginPath(); gm.arc(c, c, r, 0, 2 * Math.PI);
  gm.fill(); scratch = mk();
}
// Board balls by shader (12-11 experiment, Grigory: the sprite balls'
// rims looked jagged and "glued on", the tunnel's smooth): in a level,
// every ball that goes through blit() (board, turning blocks, swap,
// peek, the flight in and out) is queued and drawn by WebGL with the
// tunnel's own GLSL ball() (ballglsl.js, boardgl.js): same wood grain
// numbers, sphere shade and an analytic rim ~1 device px wide. The
// queue is copied into this canvas at flushBalls(), so glows, peek
// discs and input stay in the 2D path. false: the sprite balls
// (?balls=sprite does the same for one visit, for comparing).
const BOARD_SHADER = true
  && new URLSearchParams(location.search).get('balls') !== 'sprite';
let boardGL = null; let boardGLTried = false;
function boardBall(img, x, y, d, ang) {
  if (!BOARD_SHADER || !level || !img || img.bv === undefined) return false;
  if (!boardGLTried) { boardGLTried = true;
    try { boardGL = createBoardGL(THEME); } catch (e) { console.error(e); } }
  if (!boardGL || !boardGL.ok) return false;
  const cell = d / SCALE; // sprite = SCALE of a cell; ball radius .44 cell
  boardGL.push(x + d / 2, y + d / 2, cell, ang || 0, img.seed || 0,
    img.bv === 0, ctx.globalAlpha, dpr);
  return true;
}
function flushBalls() {
  if (boardGL && boardGL.count) boardGL.flush(ctx, cv.width, cv.height);
}
const BALL_EDGE = true; let maskSpr = null; let scratch = null;
function blit(img, x, y, d, ang) {
  if (boardBall(img, x, y, d, ang)) return;
  if (BALL_EDGE && SPHERE_SHADE && level && shadeSpr && img !== sprites[0]
    && img !== sprites[1] && scratch.width === img.width) {
    // grain (turned) x shade, cut by the mask, highlight on top; then one
    // draw onto the board, so the edge is antialiased exactly once
    const g = scratch.getContext('2d'); const n = scratch.width;
    g.globalCompositeOperation = 'copy';
    if (ang) { g.save(); g.translate(n / 2, n / 2); g.rotate(ang);
      g.scale(1.04, 1.04); // cover the mask's rim after turning
      g.drawImage(img, -n / 2, -n / 2, n, n); g.restore();
    } else { g.drawImage(img, -n * 0.02, -n * 0.02, n * 1.04, n * 1.04); }
    g.globalCompositeOperation = 'multiply'; g.drawImage(shadeSpr, 0, 0);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(maskSpr, 0, 0);
    g.globalCompositeOperation = 'source-atop'; g.drawImage(hiSpr, 0, 0);
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(scratch, x, y, d, d); return;
  }
  if (ang) { ctx.save(); ctx.translate(x + d / 2, y + d / 2); ctx.rotate(ang);
    ctx.drawImage(img, -d / 2, -d / 2, d, d); ctx.restore();
  } else ctx.drawImage(img, x, y, d, d);
  if (SPHERE_SHADE && level && shadeSpr) {
    const op = ctx.globalCompositeOperation;
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(shadeSpr, x, y, d, d);
    ctx.globalCompositeOperation = op;
    ctx.drawImage(hiSpr, x, y, d, d);
  }
}
// grain parameters per variant (12-11 v2: much wider spread, Grigory:
// the variants looked nearly alike): angle, ring centre distance (near
// = curved arcs, far = straight stripes), stretch, ring spacing,
// wobble, tone
function grainParams(seed) {
  const h = (k) => { const v = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
    return v - Math.floor(v); };
  // 12-11 v3 (Grigory: one wood, one scale): ring spacing, stretch and
  // curvature fixed at the first version's values; only the direction,
  // which part of the log, the wobble and the tone vary
  return { an: h(1) * 6.2832, cd: 2.4 + 0.6 * h(2), st: 3.2,
    fq: 12, wob: 0.25 + 0.25 * h(5), tone: 0.95 + 0.1 * h(6),
    o: h(7) * 50, cy: (h(8) - 0.5) * 1.2 };
}
// thumbnail dots (12-11): small grain tiles, cached as data URLs
const woodDots = new Map();
function woodDot(light, seed) {
  const key = `${light ? 1 : 0}:${seed}`;
  if (woodDots.has(key)) return woodDots.get(key);
  const px = 32; const s = document.createElement('canvas');
  s.width = s.height = px; const g = s.getContext('2d');
  g.fillStyle = rgb(light ? THEME.light : THEME.dark); g.fillRect(0, 0, px, px);
  woodGrain(g, px, px / 2, light, seed);
  const u = s.toDataURL(); woodDots.set(key, u); return u;
}
function woodGrain(g, px, r, light, seed = 0) {
  const img = g.getImageData(0, 0, px, px); const a = img.data;
  const h = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5;
    return v - Math.floor(v); };
  const noise = (x, y) => { const ix = Math.floor(x), iy = Math.floor(y);
    const fx = x - ix, fy = y - iy; const u = fx * fx * (3 - 2 * fx);
    const v = fy * fy * (3 - 2 * fy);
    return (h(ix, iy) * (1 - u) + h(ix + 1, iy) * u) * (1 - v)
      + (h(ix, iy + 1) * (1 - u) + h(ix + 1, iy + 1) * u) * v; };
  const c = px / 2; const P = grainParams(seed);
  const ca = Math.cos(P.an), sa = Math.sin(P.an);
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const i = (y * px + x) * 4; if (!a[i + 3]) continue;
    const X0 = (x - c) / r, Y0 = (y - c) / r; // -1..1 over the disc
    const X = ca * X0 - sa * Y0, Y = sa * X0 + ca * Y0;
    // rings around a centre off to one side (P.cd away)
    const w = noise(X * 2.2 + P.o, Y * 2.2) * P.wob
      + noise(X * 7, Y * 7 + P.o) * 0.08;
    const d = Math.hypot(X + P.cd, (Y + P.cy) * P.st) + w;
    const ring = 0.5 + 0.5 * Math.sin(d * P.fq + P.o);
    const late = Math.pow(ring, 3); // thin dark latewood lines
    const fleck = noise(X * 30 + P.o, Y * 4) * 0.12; // fibres along the grain
    // (lighting now comes from SPHERE_SHADE, so the grain can turn)
    const m = P.tone * (1 - (light ? 0.17 : 0.3) * late
      - fleck * (light ? 0.6 : 1));
    a[i] = Math.min(255, a[i] * m); a[i + 1] = Math.min(255, a[i + 1] * m);
    a[i + 2] = Math.min(255, a[i + 2] * m);
  }
  g.putImageData(img, 0, 0);
}
function tunnelBall(p, d) {
  if (PREVIEW_LOOK) return previewBall(p, d);
  const px = Math.max(2, Math.round(d * dpr));
  const s = document.createElement('canvas');
  s.width = s.height = px;
  const g = s.getContext('2d'); const img = g.createImageData(px, px);
  const dark = p === PEARLS[1];
  const c = dark ? [0.533 * 0.55, 0, 0.55] : [0.9, 0.837, 0.9];
  const u = (SCALE / px);            // grid (cell) units per sprite pixel
  const fw = u;                      // one pixel, as in the shader
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
    return t * t * (3 - 2 * t); };
  for (let y = 0; y < px; y++) for (let x = 0; x < px; x++) {
    const dx = (x + 0.5 - px / 2) * u; const dy = (y + 0.5 - px / 2) * u;
    const k0 = BALL_R / 0.36;
    const dd = Math.hypot(dx, dy) - BALL_R;
    const fill = sm(fw, -fw, dd);
    const rim = sm(fw, -fw, Math.abs(dd + 0.07 * k0) - 0.025 * k0);
    const glowK = Math.exp(-Math.max(dd, 0) * 12) * sm(0.13, 0, dd)
      * sm(SCALE / 2, SCALE / 2 - 0.03, Math.hypot(dx, dy)); // stay inside the sprite
    const k = fill * 0.45 + rim * 0.65 + glowK * 0.3;
    const v = c.map((ch) => Math.min(1, ch * k));
    const a = Math.max(...v); const i = (y * px + x) * 4;
    if (a > 0) { img.data[i] = v[0] / a * 255; img.data[i + 1] = v[1] / a * 255;
      img.data[i + 2] = v[2] / a * 255; img.data[i + 3] = a * 255; }
  }
  g.putImageData(img, 0, 0);
  return s;
}
function pearl(p, d) {
  if (TUNNEL_BALLS) return tunnelBall(p, d);
  const px = Math.max(2, Math.round(d * dpr));
  const s = document.createElement('canvas');
  s.width = s.height = px;
  const g = s.getContext('2d');
  const r = px / 2;
  const body = p.body;
  const dark = (body[0] + body[1] + body[2]) / 3 < 100;
  g.save();
  g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.clip();
  // Body: light core near the top left, deep edge at the lower right.
  let gr = g.createRadialGradient(r * 0.72, r * 0.62, 0, r, r, r * 1.05);
  gr.addColorStop(0, rgb(mix(body, [255, 255, 255], dark ? 0.16 : 0.22)));
  gr.addColorStop(0.5, rgb(body));
  gr.addColorStop(0.85, rgb(mix(body, [0, 0, 0], dark ? 0.5 : 0.28)));
  gr.addColorStop(1, rgb(mix(body, [0, 0, 0], dark ? 0.7 : 0.45)));
  g.fillStyle = gr; g.fillRect(0, 0, px, px);
  // Bounce light: the glow colour reflected along the lower rim.
  gr = g.createRadialGradient(r * 1.1, r * 1.45, r * 0.55, r, r * 1.2, r * 1.1);
  gr.addColorStop(0, rgb(glow, 0));
  gr.addColorStop(1, rgb(glow, BOUNCE * (dark ? 1 : 0.6)));
  g.globalCompositeOperation = 'lighter';
  g.fillStyle = gr; g.fillRect(0, 0, px, px);
  g.globalCompositeOperation = 'source-over';
  // Sheen: a soft glossy patch around the highlight.
  gr = g.createRadialGradient(r * 0.62, r * 0.52, 0, r * 0.62, r * 0.52, r * 0.55);
  gr.addColorStop(0, rgb([255, 255, 255], 0.28 * SHINE));
  gr.addColorStop(1, rgb([255, 255, 255], 0));
  g.fillStyle = gr; g.fillRect(0, 0, px, px);
  // Specular highlight: small, crisp, slightly oval.
  g.translate(r * 0.6, r * 0.5); g.rotate(-Math.PI / 4); g.scale(1, 0.62);
  const hr = r * 0.2;
  gr = g.createRadialGradient(0, 0, 0, 0, 0, hr);
  gr.addColorStop(0, rgb([255, 255, 255], SHINE));
  gr.addColorStop(0.6, rgb([255, 255, 255], SHINE * 0.85));
  gr.addColorStop(1, rgb([255, 255, 255], 0));
  g.fillStyle = gr;
  g.beginPath(); g.arc(0, 0, hr, 0, Math.PI * 2); g.fill();
  g.restore();
  return s;
}

// Menu dots (Grigory 12-09, trial): outside a level every pearl is
// drawn as a small white disk with a purple glow. MENU_DOTS = false
// brings the pearls back. DOT is the disk radius as a share of the
// pearl radius.
const MENU_DOTS = true;
const MENU_WAVES = false;
// shader-investigation branch (Grigory 12-09): no spinning orbs on the
// menus, the background shader carries the screen. true restores.
const MENU_ORBS = false;
const DOT = 0.2;
const DOT_ALPHA = 1; // dot opacity (0.5 tried 12-09)
function dotSprite(d) {
  const px = Math.max(2, Math.round(d * dpr));
  const s = document.createElement('canvas');
  s.width = s.height = px;
  const g = s.getContext('2d');
  const r = px / 2;
  // Blurry blob (Grigory 12-09): one smooth radial falloff from the
  // centre, no solid core and no edge between core and glow.
  g.globalAlpha = DOT_ALPHA;
  const R = r * DOT * 3; // blob reach
  const gr = g.createRadialGradient(r, r, 0, r, r, R);
  gr.addColorStop(0, rgb(glow, 1));
  gr.addColorStop(0.25, rgb(glow, 0.75));
  gr.addColorStop(0.55, rgb(glow, 0.3));
  gr.addColorStop(1, rgb(glow, 0));
  g.fillStyle = gr; g.beginPath(); g.arc(r, r, R, 0, Math.PI * 2); g.fill();
  return s;
}

const levelCell = () => Math.floor(Math.min(W * 0.92, H * 0.62) / N);
let menuGeo = null; // { ox, oy, rows, cols, br0, bc0 }: board cell (r, c)
// is menu cell (r + br0, c + bc0)
let dotSpr = null;
function menuGeometry() {
  CELL = levelCell();
  const bx = (W - (N - 1) * CELL) / 2; const by = (H - (N - 1) * CELL) / 2;
  const kc = Math.ceil(bx / CELL) + 1; const kr = Math.ceil(by / CELL) + 1;
  menuGeo = { ox: bx - kc * CELL, oy: by - kr * CELL,
    rows: 2 * kr + N, cols: 2 * kc + N, br0: kr, bc0: kc };
  return menuGeo;
}
// Morph between menu and level: the board's dots grow into pearls
// (dir +1) or shrink back into dots (dir -1); every other dot stays.
const MORPH_MS = 750;
let diveTimer = 0; let leaving = false;
const EXIT_FADE_MS = 500; // way back: level fades to dark first
const LEVEL_DELAY_MS = 1300; // wait for the tunnel dive (DIVE_MS 1400)
// Level transition (Grigory 12-09): 'morph' = the tunnel stops, all but
// 49 of its balls fade out and those 49 fly into the level's board (and
// back out on the way back); 'dive' = the earlier zoom into the dark.
// 12-09 later: he chose dive in, rebuild out ('dive-morph').
const LEVEL_TRANSITION = 'dive-morph'; // 'morph' | 'dive' | 'dive-morph'
const STOP_MS = 600;     // tunnel eases to a stop
const FLY_MS = 1300;     // one ball's flight
const FLY_STAGGER = 220; // centre balls leave first, the rim up to this late
const OUT_FADE_MS = 700; // the other tunnel balls fade out / back in
const RESTART_MS = 1800; // tunnel speeds back up after the way back
let fly = null; // { t0, dir, items: [{ cx, cy, r, c, v, delay }] }
let trans = 0; // a morph transition runs (+1 in, -1 out): input blocked
const morphMode = () => LEVEL_TRANSITION === 'morph' && !!window.tunnelBalls;
// way back rebuilds the tunnel from the board (also after a dive)
// RETURN_FLIGHT (12-11): false = Back from a level fades to dark, then the
// tunnel fades in as it was (textures/orientation of the landing balls were
// wrong); true restores the balls' flight into the tunnel (rebuildOut/flyOut).
const RETURN_FLIGHT = false;
const RETURN_SNAP = !/[?&]return=zoom/.test(location.search), RETURN_FADE_MS = 700;
const morphOut = () => RETURN_FLIGHT && LEVEL_TRANSITION !== 'dive' && !!window.tunnelBalls;
let pendingClose = false; // Back during the way in: close after it
let hidden = null; // tunnel cells lent to the board: [[cx, cy], ...]
const eio3 = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
let morph = null; // { t0, dir, done }
let mg = 1; // board pearl growth now, 0 = dots, 1 = pearls
function morphAt(now) {
  if (!morph) return 1;
  const u = Math.min(1, Math.max(0, (now - morph.t0) / MORPH_MS));
  const e = 1 - (1 - u) ** 3; // ease-out cubic: fast start, slow end
  return morph.dir > 0 ? e : 1 - e;
}
// Twists ripple space (warp.js) instead of colour; COLOR_RIPPLES = true
// brings the old colour rings back as well.
const COLOR_RIPPLES = false;
const SPACE_RIPPLES = false; // too distracting (Grigory 12-09); true restores
if (COLOR_RIPPLES) { ocean = startOcean(); window.pearlsDebug.ocean = ocean; }
function ripple(x, y, space = true) {
  if (COLOR_RIPPLES) ocean.ripple(x, y);
  if (space && SPACE_RIPPLES) { warp.add(x, y); kick(); }
}
function put(v, x, y, d, r, c, vv, th = 0) { // a board pearl, top left at x, y
  // vv: grain variant (bits 0..3) and its quarter turns (bits 4..5);
  // th: the block's turn angle now, so the grain turns with it
  const ang = vv !== undefined ? (vv >> 4) * Math.PI / 2 + th : 0;
  if (!level || mg >= 1) { blit(spr(v, vv), x, y, d, ang); return; }
  const h = d / 2; const s = d * (DOT + (1 - DOT) * mg);
  // the menu dot fades only where the menu showed one (light cells)
  const G = menuGeo; const mrow = menuGrid && G && r !== undefined
    && menuGrid.grid[r + G.br0];
  const shown = !mrow || mrow[c + G.bc0] !== 1;
  ctx.globalAlpha = 1 - mg; if (shown && MENU_ORBS) ctx.drawImage(dotSpr, x, y, d, d);
  ctx.globalAlpha = Math.min(1, mg * 3);
  blit(spr(v, vv), x + h - s / 2, y + h - s / 2, s, ang);
  ctx.globalAlpha = 1;
}
function backDots(d) { // in a level: the menu dots around the board
  const G = menuGeo; if (!G || !dotSpr || !MENU_ORBS) return;
  for (let r = 0; r < G.rows; r++) {
    for (let c = 0; c < G.cols; c++) {
      const br = r - G.br0; const bc = c - G.bc0;
      if (br >= 0 && br < N && bc >= 0 && bc < N) continue;
      // same dots stay visible as on the menu (dark = invisible)
      if (menuGrid && menuGrid.grid[r] && menuGrid.grid[r][c] === 1) continue;
      ctx.drawImage(dotSpr, G.ox + c * CELL - d / 2, G.oy + r * CELL - d / 2, d, d);
    }
  }
}

function build() {
  dpr = Math.min(window.devicePixelRatio || 1, 3);
  W = window.innerWidth; H = window.innerHeight;
  cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  if (level) { buildLevel(); return; }
  // The menu grid is the level grid extended over the whole screen
  // (same cell size, the board's 7x7 cells in the middle), so a level
  // opens by growing the board's dots into pearls (see morph).
  const G = menuGeometry();
  const nr = G.rows; const nc = G.cols;
  // Keep existing pearls when the window grows; fill new cells at random.
  const old = grid;
  grid = [];
  for (let r = 0; r < nr; r++) {
    grid.push([]);
    for (let c = 0; c < nc; c++) {
      const v = old[r] && old[r][c];
      grid[r].push(v !== undefined ? v : (Math.random() < DARK_SHARE ? 1 : 0));
    }
  }
  rows = nr; cols = nc;
  ox = G.ox; oy = G.oy;
  dotSpr = dotSprite(CELL * SCALE);
  // Menus: the dark pearls (DARK_SHARE, half) are invisible,
  // so only the light ones show as dots (Grigory 12-09 trial).
  const blank = document.createElement('canvas');
  blank.width = blank.height = dotSpr.width;
  sprites = PEARLS.map((p, i) => (MENU_DOTS ? (i === 1 ? blank : dotSpr)
    : pearl(p, CELL * SCALE)));
  halo = haloSprite(CELL * SCALE);
  active = active.filter((a) => a.r < rows - 1 && a.c < cols - 1);
  draw(performance.now());
}

// Rim glow: a soft ring in the ripple colour, drawn over a pearl's
// edge with opacity = the strongest ripple glow anywhere on that edge.
let halo = null;
const RIM_SAMPLES = 12;
// Every rim glows all the time at this strength (0..1). rimGlow()
// (ripple-driven rims) is kept for a quick switch back.
const RIM_ALWAYS = 0; // off for now (Grigory 12-09); was 0.6
function haloSprite(d, col = glow) {
  if (NO_GLOW && col === glow) return null; // perf 12-11: drawHalo never draws it
  const pad = 0.35; // room for the blur outside the pearl
  const px = Math.max(2, Math.round(d * (1 + 2 * pad) * dpr));
  const s = document.createElement('canvas');
  s.width = s.height = px;
  const g = s.getContext('2d');
  const r = (d / 2) * dpr;
  g.strokeStyle = rgb(col); g.shadowColor = rgb(col);
  g.shadowBlur = r * 0.35; g.lineWidth = Math.max(1.5, r * 0.12);
  for (let i = 0; i < 2; i++) { // twice = stronger glow
    g.beginPath(); g.arc(px / 2, px / 2, r - g.lineWidth / 2, 0, Math.PI * 2);
    g.stroke();
  }
  s.pad = pad;
  return s;
}
function rimGlow(x, y, rad, t) {
  let m = 0;
  for (let i = 0; i < RIM_SAMPLES; i++) {
    const a = (i / RIM_SAMPLES) * Math.PI * 2;
    m = Math.max(m, ocean.glowAt(x + rad * Math.cos(a), y + rad * Math.sin(a), t));
  }
  return m;
}
function drawHalo(x, y, d, a) {
  if (NO_GLOW) return;
  if (a < 0.02) return;
  const D = d * (1 + 2 * halo.pad);
  ctx.globalAlpha = Math.min(1, a);
  ctx.drawImage(halo, x - D / 2, y - D / 2, D, D);
  ctx.globalAlpha = 1;
}

// Straight-line twists (Grigory 12-11, his original design): each
// ball walks in a straight line from cell to cell per quarter turn
// (corners slide along the block's side, edges cut the chord), so no
// ball swings outside its 3x3 block. false restores rigid circular arcs.
// 12-11: Grigory reverted to circular arcs (was true: !/[?&]twist=arc/.test(...)); ?twist=linear = straight lines for one visit
const LINEAR_TWIST = /[?&]twist=linear/.test(location.search);
const linOut = [0, 0]; // reused: no allocation per ball (perf 12-11)
function linPos(cx, cy, x, y, th) { // offset x, y turned by th, linearly
  const Q = Math.PI / 2; const k = Math.floor(th / Q + 1e-9);
  const f = th / Q - k;
  // offsets after k and k + 1 clockwise quarter turns (exact)
  const q = ((k % 4) + 4) % 4;
  const x0 = q === 0 ? x : q === 1 ? -y : q === 2 ? -x : y;
  const y0 = q === 0 ? y : q === 1 ? x : q === 2 ? -y : -x;
  const x1 = -y0; const y1 = x0;
  linOut[0] = cx + x0 + (x1 - x0) * f; linOut[1] = cy + y0 + (y1 - y0) * f;
  return linOut;
}
const busySet = new Set();
function draw(now) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cv.width, cv.height);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const d = sprites[0].width / dpr; const h = d / 2;
  mg = morphAt(now);
  if (fly) { drawFly(now); flushBalls(); return; }
  if (level && !hidden && morphMode()) return; // tunnel still stopping
  if (!level && !MENU_ORBS) return;
  if (level) backDots(d);
  const snap = (v) => Math.round(v * dpr) / dpr;
  const busy = busySet; busy.clear(); // reused (perf 12-11)
  for (const a of active) {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) busy.add((a.r + dr) * 4096 + a.c + dc);
    }
  }
  if (swap) {
    for (const [r1, c1, r2, c2] of swap.pairs) {
      busy.add(r1 * 4096 + c1); busy.add(r2 * 4096 + c2);
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (busy.has(r * 4096 + c)) continue;
      const px = snap(ox + c * CELL - h); const py = snap(oy + r * CELL - h);
      const na = noopPulse ? noopAlpha(now, r, c) : 1;
      if (na < 1) ctx.globalAlpha = na;
      put(grid[r][c], px, py, d, r, c, vAt(r, c));
      ctx.globalAlpha = 1;
      drawHalo(px + h, py + h, d, RIM_ALWAYS);
    }
  }
  for (const a of active) {
    const t = Math.min(1, (now - a.t0) / a.ms);
    const th = a.ang !== undefined ? a.ang // under the finger
      : a.to !== undefined ? a.from + (a.to - a.from) * easeOutQuint(t)
      : easeOutQuint(t) * a.dir * Math.PI / 2;
    const cs = Math.cos(th); const sn = Math.sin(th);
    const cx = ox + a.c * CELL; const cy = oy + a.r * CELL;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const x = dc * CELL; const y = dr * CELL;
        const [qx, qy] = LINEAR_TWIST ? linPos(cx, cy, x, y, th)
          : [cx + x * cs - y * sn, cy + x * sn + y * cs];
        const na = noopPulse ? noopAlpha(now, a.r, a.c) : 1;
        if (na < 1) ctx.globalAlpha = na;
        put(grid[a.r + dr][a.c + dc], qx - h, qy - h, d, undefined,
          undefined, vAt(a.r + dr, a.c + dc), th);
        ctx.globalAlpha = 1;
        drawHalo(qx, qy, d, RIM_ALWAYS);
      }
    }
  }
  drawSwap(now, d);
  flushBalls(); // shader balls land before the peek discs
  drawPeek(now, d);
  flushBalls();
  drawWave(now);
  // (the pivot's white rim is now part of the wheel UI, see #wheel .rim)
}

// Tap flash: the tapped pearl's rim flashes white, rising quickly and
// fading smoothly over FLASH_MS.
const FLASH_MS = 700;
const RING_A = 0.8; // steady white rim strength on the pivot
let flash = null; let flashHalo = null;
const TAP_FLASH = false; // calm level 12-11 (was true): no rim flash
function drawFlash(now, d) {
  if (!flashHalo) return;
  // The selected pivot keeps a steady white rim (fading in, and out
  // when deselected); the tap flash rides on top of it.
  let a = 0; let at = flash || ring;
  if (flash) {
    const u = (now - flash.t0) / FLASH_MS;
    if (u >= 1) flash = null;
    else a = u < 0.15 ? u / 0.15 : RING_A + (1 - RING_A) * (1 - (u - 0.15) / 0.85) ** 2;
  }
  if (ring) {
    at = flash || ring;
    if (ring.t1) {
      const v = 1 - (now - ring.t1) / 300;
      if (v <= 0) ring = null; else a = Math.max(a, RING_A * v);
    } else a = Math.max(a, RING_A * Math.min(1, (now - ring.t0) / 150));
  }
  if (a <= 0 || !at) return;
  const flashPos = at;
  const D = d * (1 + 2 * flashHalo.pad);
  const x = ox + flashPos.c * CELL; const y = oy + flashPos.r * CELL;
  ctx.globalAlpha = a;
  ctx.drawImage(flashHalo, x - D / 2, y - D / 2, D, D);
  ctx.drawImage(flashHalo, x - D / 2, y - D / 2, D, D);
  ctx.globalAlpha = 1;
}

// Commit a finished twist to the grid. dir +1 is clockwise on screen.
function commit(a) {
  if (a.ang !== undefined || a.to !== undefined) { // finger drag
    const k = Math.round((a.to ?? a.ang) / (Math.PI / 2));
    for (let i = 0; i < Math.abs(k) % 4; i++) {
      commit({ r: a.r, c: a.c, dir: Math.sign(k) });
    }
    return;
  }
  const old = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) old.push(grid[a.r + dr][a.c + dc]);
  }
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const nr = a.dir > 0 ? dc : -dc; const nc = a.dir > 0 ? -dr : dr;
      grid[a.r + nr][a.c + nc] = old[(dr + 1) * 3 + dc + 1];
    }
  }
  if (vgrid && vAt(a.r, a.c) !== undefined) { // grain keeps its turn
    twistGrid(vgrid, a.r, a.c, a.dir);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const v = vgrid[a.r + dr][a.c + dc];
      vgrid[a.r + dr][a.c + dc] = (v & 15) | ((((v >> 4) + a.dir) & 3) << 4);
    }
  }
}

// Follow the drifting glow colour: re-tint the rim halo and the
// pearls' bounce light when it has moved a little, and the text
// bubbles through the --glow CSS variable.
let glow = glowColor(PAL.glow);
document.documentElement.style.setProperty('--glow', glow.join(', '));
let tintAt = 0;
function retint(now) {
  if (!CYCLE || now - tintAt < 120) return;
  tintAt = now;
  const c = glowColor(PAL.glow, now / 1000);
  document.documentElement.style.setProperty('--glow', c.join(', '));
  if (Math.max(...c.map((v, i) => Math.abs(v - glow[i]))) < 6) return;
  glow = c;
  sprites = PEARLS.map((p) => pearl(p, CELL * SCALE));
  halo = haloSprite(CELL * SCALE);
}

function frame(now) {
  raf = 0;
  retint(now);
  if (active.length) { // in order, no temp arrays (perf 12-11)
    let done = null;
    for (const a of active) if (now - a.t0 >= a.ms) (done || (done = [])).push(a);
    if (done) { done.forEach(commit); active = active.filter((a) => !done.includes(a)); }
  }
  nextRelease(now);
  checkSolved();
  draw(now);
  frameWarpFx(now);
  if (morph && now - morph.t0 >= MORPH_MS) {
    const m = morph; morph = null; if (m.done) m.done();
  }
  // Keep animating while twists run or ripples still light the rims.
  // (perf 12-11: `ring` no longer keeps the loop alive: drawFlash, its
  // only reader, is retired (the rim is part of the wheel SVG), so an
  // open wheel redrew the whole board 60 times a second.)
  if (CYCLE || morph || fly || active.length || swap || flash
    || peekA !== peekOn || wave
    || (noopPulse && now - noopPulse.t0 < NOOP_PULSE_MS)
    || ocean.live(now / 1000) || warp.live(now)) {
    raf = requestAnimationFrame(frame);
  }
}

// A pivot whose 3x3 is on screen, clear of other twists, and mixed
// (a block of one colour would twist invisibly).
function pickPivot() {
  for (let i = 0; i < 30; i++) {
    const r = 1 + Math.floor(Math.random() * (rows - 2));
    const c = 1 + Math.floor(Math.random() * (cols - 2));
    if (active.some((a) => Math.abs(a.r - r) < 3 && Math.abs(a.c - c) < 3)) {
      continue;
    }
    let n = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) n += grid[r + dr][c + dc];
    }
    if (n > 0 && n < 9) return { r, c };
  }
  return null;
}

function twist() {
  if (active.length >= MAX_ACTIVE) return;
  const p = pickPivot();
  if (!p) return;
  // no menu ripples (Grigory 12-09); MENU_WAVES = true brings them back
  ripple(ox + p.c * CELL, oy + p.r * CELL, true);
  active.push({ ...p, dir: Math.random() < 0.5 ? 1 : -1,
    t0: performance.now(), ms: TWIST_MS * (0.85 + Math.random() * 0.3) });
  if (!raf) raf = requestAnimationFrame(frame);
}

function schedule() {
  clearTimeout(timer);
  if (document.hidden || level || !MENU_ORBS) return;
  const wait = (-Math.log(1 - Math.random()) / RATE) * 1000;
  timer = setTimeout(() => { twist(); schedule(); }, wait);
}

window.addEventListener('resize', () => {
  if (level && !trans && !fly) {
    active.forEach(commit); active = []; keepBoard = grid; hideSteer();
  }
  build();
  fitSub();
  if (FIRST_HINT) syncHint();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { clearTimeout(timer); return; }
  schedule();
});
build();
schedule();
// Fill a screen with its items (Learn: the tutorial levels) and fade
// them in once the heading has moved up; clear them on the way back.
const sub = document.getElementById('sub');
let subTimer = 0;
// A level: fade to black, show its unshuffled 7x7 board (the pattern's
// points as light pearls on dark), fade back in. Back reverses it.
// Solution peek (Grigory 12-09): while the button is held, the solved
// board cross-fades in over the live one (only cells that differ).
let solved = null; let peekOn = 0; let peekA = 0; let peekT = 0;
const PEEK_MS = 220;
function drawPeek(now, d) {
  if (peekA !== peekOn) {
    const dt = Math.min(100, now - (peekT || now)) / PEEK_MS;
    peekA = peekOn > peekA ? Math.min(1, peekA + dt) : Math.max(0, peekA - dt);
    peekT = peekA === peekOn ? 0 : now;
  }
  if (!peekA || !solved || !level) return;
  const e = peekA * peekA * (3 - 2 * peekA); const h = d / 2;
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (grid[r][c] === solved[r][c]) continue;
    const x = ox + c * CELL; const y = oy + r * CELL;
    ctx.globalAlpha = e; ctx.fillStyle = '#000';
    ctx.beginPath(); ctx.arc(x, y, CELL * 0.5, 0, 2 * Math.PI); ctx.fill();
    const vv = vAt(r, c); // same wooden ball as the board (12-11)
    blit(spr(solved[r][c], vv), x - h, y - h, d,
      vv !== undefined ? (vv >> 4) * Math.PI / 2 : 0);
  }
  ctx.globalAlpha = 1;
}
// Submit appears while the released board matches the solution (no
// twist running, no drag held); tapping it leaves the level for now.
// The first time per visit the board matches, a soft glow wave runs
// out from the last pivot over the board (WAVE_MS), a chime plays, and
// only then Submit appears.
function checkSolved() {
  const on = !!(level && solved && !swap && !active.length && !trans
    && document.body.classList.contains('released')
    && grid.every((row, r) => row.every((v, c) => v === solved[r][c])));
  if (!on) {
    // an undo during the glow cancels the automatic card
    // and re-arms the glow for the next time the board is solved
    if (wave) { autoPending = false; celebrated = false; }
    if (holdT) { clearTimeout(holdT); holdT = 0; celebrated = false; }
    if (holdLit) { holdLit = false; kick(); }
    if (celebrated === false) stopFireworks(); // undone: the show stops
    document.body.classList.remove('solve-hold');
    wave = null; document.body.classList.remove('solved'); return;
  }
  const now = performance.now();
  if (!celebrated && undoStack.length) {
    celebrated = true; chime(); autoPending = AUTO_RESULT && !watched;
    runSolveT = now;
    if (WHEEL_CLOSE_SOLVE && !drag) hideSteer(); // wheel shrinks away
    wave = { t0: now, ...(lastPivot || { r: 3, c: 3 }) };
    fwHoldMs = HOLD_MS;
    if (FIREWORKS && !watched) { // a watched solve earns nothing
      // ?dev=1 test hook: pearlsDebug.fwMedal = 'bronze'..'diamond'
      const fm = godOn() && window.pearlsDebug.fwMedal;
      const waves = MEDALS.indexOf(fm
        || medalFor(undoStack.length, level.optimal)) + 1;
      const pics = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++)
        if (solved[r][c] === 0) pics.push([r, c]);
      if (startFireworks({ geo: () => ({ ox, oy, cell: CELL }), pics, waves,
        delay: FW_DELAY })) {
        // the card follows once the last wave (diamond: the finale) is out
        const end = FW_DELAY + lastPeak(waves) + (waves === 4 ? 0.35 : 0);
        fwHoldMs = Math.max(HOLD_MS, Math.round(end * 1000 - GLOW_MS));
      }
    }
  }
  if (wave && now - wave.t0 < waveMs()) return;
  wave = null;
  document.body.classList.add('solved');
  if (autoPending && !resultFor && !leaving && level) {
    autoPending = false;
    if (!SOLVE_HOLD) { submitLevel(); return; }
    // the lit picture stays up, untouched, before the level layer fades
    const lv = level; holdLit = true;
    if (!drag) hideSteer(); // nothing over the picture
    document.body.classList.add('solve-hold');
    holdT = setTimeout(() => {
      holdT = 0; document.body.classList.remove('solve-hold');
      if (level === lv && !resultFor && !leaving
        && document.body.classList.contains('solved')) submitLevel();
    }, fwHoldMs);
  }
}
// Picture glow: a soft pink-white halo on every picture (white) pearl
// of the solved board, rising quickly (ease-out) and fading slowly.
let glowSpr = null;
// SOLVE_GLOW 12-11: the solve pulse stays on although NO_GLOW drops all
// other glows (Grigory: bring it back); false = old behaviour (no pulse).
const SOLVE_GLOW = true;
function drawPictureGlow(now) {
  if (NO_GLOW && !SOLVE_GLOW) return;
  const u = wave ? Math.min(1, (now - wave.t0) / GLOW_MS) : 1;
  const up = 0.3; // share of the time spent rising
  const floor = SOLVE_HOLD ? HOLD_K : 0; // the hold keeps it lit
  const k = u < up ? 1 - (1 - u / up) ** 3
    : floor + (1 - floor) * (0.5 + 0.5 * Math.cos(Math.PI * (u - up)
      / (1 - up)));
  if (k < 0.01) return;
  if (!glowSpr || glowSpr.cell !== CELL) {
    const px = Math.max(2, Math.round(CELL * GLOW_SIZE * dpr));
    glowSpr = document.createElement('canvas');
    glowSpr.width = glowSpr.height = px; glowSpr.cell = CELL;
    const g = glowSpr.getContext('2d'); const r = px / 2;
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    // themes 12-11: theme solve colours (purple was 255,235,250 /
    // 255,140,220 / 200,60,255 / 136,0,255)
    const [s0, s1, s2] = THEME.solve;
    gr.addColorStop(0, rgb(s0, 0.95));
    gr.addColorStop(0.22, rgb(s1, 0.7));
    gr.addColorStop(0.5, rgb(s2, 0.3));
    gr.addColorStop(1, rgb(s2, 0));
    g.fillStyle = gr; g.fillRect(0, 0, px, px);
  }
  const D = CELL * GLOW_SIZE;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = Math.min(1, k * GLOW_GAIN);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    if (solved[r][c] !== 0) continue;
    ctx.drawImage(glowSpr, ox + c * CELL - D / 2, oy + r * CELL - D / 2, D, D);
  }
  // SOLVE_BLOOM: one wider, brighter swell over the picture that
  // settles back into the glow
  const bt = wave && SOLVE_BLOOM && !REDUCED.matches
    ? (now - wave.t0) / BLOOM_MS : 1;
  if (bt < 1) {
    const b = Math.sin(Math.PI * (1 - (1 - bt) ** 2)); // quick up, slow down
    // CALM_SOLVE 12-11: swell 0.4, alpha 0.5 (was 0.8, 1)
    const B = D * (1 + BLOOM_SWELL * b);
    ctx.globalAlpha = b * BLOOM_ALPHA;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (solved[r][c] !== 0) continue;
      ctx.drawImage(glowSpr, ox + c * CELL - B / 2, oy + r * CELL - B / 2,
        B, B);
    }
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
function drawWave(now) {
  if (level && solved && holdLit && !wave && PICTURE_GLOW) {
    drawPictureGlow(now); return;
  }
  if (!wave || !level) return;
  if (PICTURE_GLOW) { drawPictureGlow(now); return; }
  const u = Math.min(1, (now - wave.t0) / WAVE_MS);
  if (!waveSpr || waveSpr.cell !== CELL) { // soft white-pink halo
    const px = Math.max(2, Math.round(CELL * 1.5 * dpr));
    waveSpr = document.createElement('canvas');
    waveSpr.width = waveSpr.height = px; waveSpr.cell = CELL;
    const g = waveSpr.getContext('2d'); const r = px / 2;
    const gr = g.createRadialGradient(r, r, 0, r, r, r);
    gr.addColorStop(0, 'rgba(255,255,255,0.9)');
    gr.addColorStop(0.3, 'rgba(255,190,240,0.55)');
    gr.addColorStop(0.6, 'rgba(200,80,255,0.2)');
    gr.addColorStop(1, 'rgba(136,0,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, px, px);
  }
  let far = 0;
  for (const [r, c] of [[0, 0], [0, N - 1], [N - 1, 0], [N - 1, N - 1]]) {
    far = Math.max(far, Math.hypot(r - wave.r, c - wave.c));
  }
  const front = u * (far + 1.5) - 0.5; // ring radius, in cells
  const D = CELL * 1.5;
  ctx.globalCompositeOperation = 'lighter';
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const k = REDUCED.matches ? Math.sin(Math.PI * u) * 0.6
      : Math.exp(-(((Math.hypot(r - wave.r, c - wave.c) - front) / 1.1) ** 2))
        * (1 - 0.4 * u);
    if (k < 0.01) continue;
    ctx.globalAlpha = k * 0.75;
    ctx.drawImage(waveSpr, ox + c * CELL - D / 2, oy + r * CELL - D / 2, D, D);
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
}
document.getElementById('submit').addEventListener('click', () => {
  if (!document.body.classList.contains('solved') || !level) return;
  submitLevel();
});
// Result card after Submit: record locally, send to the shared
// histogram, show the card at once and fill the histogram when (if)
// the service answers.
let resultFor = null;
// Result sequence (12-10): the level layer (header pair, counter,
// buttons) fades out and the board dims first (body.result-out); only
// then the card fades in. Leaving reverses it: the card fades out
// before the level goes on. false restores the overlapping fades.
const RESULT_SEQ = true;
const LAYER_MS = 380; // level layer fade before the card
const CARD_OUT_MS = 330; // card fade before leaving it
let resultT = 0;
function submitLevel() {
  if (watched) return; // a watched solve is never recorded or sent
  const lv = level; const n = undoStack.length;
  const moves = stepsOf(undoStack);
  const prevBest = bestOf(lv.id);
  const openBefore = UNLOCK_REWARD ? openPlay() : [];
  const stats = record(lv.id, n);
  const unlocked = UNLOCK_REWARD ? openPlay()
    .filter((l) => l !== lv && !openBefore.includes(l)) : [];
  if (unlocked.length) {
    setPendingReveal([...new Set([...pendingReveal(),
      ...unlocked.map((l) => l.id)])]);
  }
  markSolved(lv.id);
  resultFor = lv.id;
  hideSteer();
  if (RESULT_SEQ) {
    document.body.classList.add('result-out', 'result-dim');
    clearTimeout(resultT);
    resultT = setTimeout(() => {
      if (resultFor !== lv.id || level !== lv) return;
      document.body.classList.add('result'); syncHint();
      openCard(lv, n, moves, prevBest, stats, unlocked);
    }, LAYER_MS);
    return;
  }
  document.body.classList.add('result');
  syncHint();
  openCard(lv, n, moves, prevBest, stats, unlocked);
}
// Leave the card, then run `then` once it has faded (RESULT_SEQ);
// taps during the fade are ignored.
let cardLeaving = false;
function leaveCard(then) {
  if (!RESULT_SEQ) { then(); return; }
  if (cardLeaving) return;
  cardLeaving = true; hideResult(); stopFireworks();
  document.body.classList.remove('result-dim');
  setTimeout(() => { cardLeaving = false; then(); }, CARD_OUT_MS);
}
// Receipt exits in one motion (12-10): Back, Retry, Next and a browser
// back start their way out while the card is still fading. The board
// stays dimmed (no stop on the full level in between): Back flies it
// out into the tunnel, brightening on the way; Retry and Next fade it
// through black. false: the card fades, the level returns, then it
// leaves.
const RESULT_EXIT_ONE = true;
let fromResult = false; // the way out started on the receipt
function exitCard(then) {
  if (!RESULT_SEQ || !RESULT_EXIT_ONE) { leaveCard(then); return; }
  if (cardLeaving) return;
  cardLeaving = true; fromResult = true; stopFireworks();
  resultFor = null; clearTimeout(resultT); hideResult();
  document.body.classList.remove('result');
  then(); keepLayerSafe();
  setTimeout(() => { cardLeaving = false; }, CARD_OUT_MS);
}
// Retry on the receipt (12-10): same level, fresh start, no trip to
// the menu. false: Share / Next / Back only.
const RETRY = true;
function openCard(lv, n, moves, prevBest, stats, unlocked = []) {
  const nu = unlocked[0];
  showResult({
    unlocked: nu ? { start: nu.start, target: nu.target,
      count: unlocked.length } : null,
    onUnlocked: nu ? () => exitCard(() => {
      if (!fromResult) closeResult(RESULT_SEQ);
      setPendingReveal(pendingReveal().filter((id) => id !== nu.id));
      switchLevel(nu);
    }) : null,
    n, optimal: lv.optimal, exact: lv.exact !== false,
    receipt: RECEIPT, undos: runUndos,
    reveal: revealOn() && lv.exact !== false ? lv.optimal : 0,
    name: LEVEL_LABEL ? lv.name || '' : '',
    ms: runT0 ? (runSolveT || performance.now()) - runT0 : 0,
    medal: medalFor(n, lv.optimal), bestMedal: medalFor(stats.best,
      lv.optimal),
    picture: SOLVE_HOLD ? (lv.target || lv.pattern) : null,
    start: lv.start || null,
    best: stats.best, newBest: prevBest === null || n < prevBest,
    local: localCounts(lv.id),
    shared: submitSolve(lv.id, moves),
    onShare: () => share(lv, n),
    onRetry: RETRY ? () => exitCard(() => {
      if (!fromResult) closeResult(RESULT_SEQ);
      switchLevel(lv);
    }) : null,
    onNext: () => exitCard(() => goNext(lv.id)),
    // result Back -> the level list (one history step, guarded)
    onBack: () => exitCard(() => {
      if (!fromResult) closeResult(true);
      if (NAV_GUARD) menuNav.back(); else history.back();
      keepLayerSafe();
    }),
  });
}
// keepOut: the level layer stays hidden (the level is about to leave;
// closeLevel / levelGone / switchLevel bring it back).
function closeResult(keepOut = false) {
  resultFor = null; hideResult(); clearTimeout(resultT);
  document.body.classList.remove('result', 'result-dim');
  if (!keepOut) document.body.classList.remove('result-out');
}
// Safety net: if no back step arrives (guard refused it), the level
// layer comes back instead of leaving a screen with no buttons.
function keepLayerSafe() {
  setTimeout(() => {
    if (level && !resultFor && !leaving && trans === 0
      && !(morph && morph.dir < 0)
      && !document.body.classList.contains('diving')) {
      document.body.classList.remove('result-out', 'result-dim');
      fromResult = false;
    }
  }, 1500);
}
// Spoiler-free share text (12-10): the level as two small words (the
// date for Daily), moves against the best possible, the public link.
// Returns { how: 'shared' | 'copied', text } for the card's note.
// false restores the emoji picture text.
const SHARE_PLAIN = true;
const SHARE_URL = 'https://grigorysolomatov.github.io/pearl-mind/';
// Daily share date (12-10): "Pearl Mind Daily, Dec 10" (UTC day, as
// the pick). false: "Pearl Mind \u00b7 Daily 2026-12-10".
const SHARE_DAILY_DATE = true;
function sharePlain(lv, n) {
  const daily = dailyDirect || screenNow === 'daily';
  const what = daily
    ? `Daily ${new Date().toISOString().slice(0, 10)}`
    : (lv.name || lv.id).toLowerCase().replace(/\s*=\s*/, ' = ');
  const head = daily && SHARE_DAILY_DATE
    ? `Ball Twister Daily, ${new Date().toLocaleDateString('en-US',
      { month: 'short', day: 'numeric', timeZone: 'UTC' })}`
    : `Ball Twister \u00b7 ${what}`;
  const best = lv.optimal && !NO_PAR_IN_PLAY
    ? `, best possible ${lv.exact === false
    ? '\u2264 ' : ''}${lv.optimal}` : '';
  // RECEIPT: moves and the medal, e.g. "5 moves \u00b7 Gold"
  const m = medalFor(n, lv.optimal);
  const medal = RECEIPT ? ` \u00b7 ${m[0].toUpperCase()}${m.slice(1)}` : '';
  const text = `${head}\n${n} move${n === 1 ? '' : 's'}`
    + `${best}${medal}\n${SHARE_URL}`;
  if (navigator.share) {
    navigator.share({ text }).catch(() => {});
    return { how: 'shared', text };
  }
  if (!navigator.clipboard) return { how: 'shown', text };
  navigator.clipboard.writeText(text).catch(() => {});
  return { how: 'copied', text };
}
// Share text, Wordle style: the target picture as emoji (cropped to
// its pearls), moves and the best possible count, then the link.
function share(lv, n) {
  if (SHARE_PLAIN) return sharePlain(lv, n);
  const pts = lv.target || [];
  const rs = pts.map((p) => p[0]); const cs = pts.map((p) => p[1]);
  const on = new Set(pts.map(([r, c]) => `${r},${c}`));
  let pic = '';
  if (pts.length) {
    for (let r = Math.min(...rs); r <= Math.max(...rs); r++) {
      for (let c = Math.min(...cs); c <= Math.max(...cs); c++) {
        pic += on.has(`${r},${c}`) ? '\u26aa' : '\ud83d\udfe3';
      }
      pic += '\n';
    }
  }
  const best = lv.optimal ? ` (best ${lv.exact === false ? '\u2264' : ''}`
    + `${lv.optimal})` : '';
  const url = location.origin + location.pathname;
  const text = `Ball Twister\n${pic}solved in ${n}${best}\n${url}`;
  if (navigator.share) {
    navigator.share({ text }).catch(() => {});
    return 'shared';
  }
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).catch(() => {});
    return 'copied';
  }
  return null;
}
// Next: the next unsolved level after this one in the open list
// (wrapping); Daily and finished lists go on in Play.
function goNext(id) {
  const list = screenNow === 'learn' ? LEARN : PLAY;
  const i = list.findIndex((l) => l.id === id);
  let next = null;
  for (let k = 1; k <= list.length && !next; k++) {
    const l = list[(Math.max(i, -1) + k) % list.length];
    if (l.id !== id && !isSolved(l.id) && !isLocked(l)) next = l;
  }
  if (!next && screenNow === 'learn') next = PLAY.find((l) => !isSolved(l.id));
  if (!next) next = list[(i + 1) % list.length] || null;
  // Next stays in the open list (12-10): Learn no longer jumps to Play,
  // Daily (one level) goes back to its list.
  if (NAV_GUARD) {
    next = null;
    for (let k = 1; k < list.length && !next; k++) {
      const l = list[(Math.max(i, 0) + k) % list.length];
      if (!isSolved(l.id) && !isLocked(l)) next = l;
    }
    if (!next && i >= 0 && list.length > 1) next = list[(i + 1) % list.length];
    if (next && isLocked(next)) next = null; // GENTLE_UNLOCK
    if (screenNow === 'daily') next = null;
  }
  if (!fromResult) closeResult(RESULT_SEQ);
  if (next && next.id !== id) switchLevel(next);
  else if (NAV_GUARD) menuNav.back();
  else history.back();
  if (RESULT_SEQ) keepLayerSafe();
}
// Solved marks (12-10): a solved pair carries a small calm dot; a
// brighter pink one when solved in the best possible count. Solves are
// stored on this device in every mode. false: one plain dot.
const SOLVED_MARKS = true;
// Frame marks (12-10): the mark sits on the pair's thumbnail frames (a
// soft white-violet edge and glow, pink when perfect) instead of a dot
// after the pair. false brings the dot back.
const FRAME_MARKS = true;
if (FRAME_MARKS) document.documentElement.classList.add('frame-marks');
// Bright marks (12-10): the solved frames glow clearly (index.html
// html.marks-bright). false: the faint frame marks again.
const MARKS_BRIGHT = true;
if (FRAME_MARKS && MARKS_BRIGHT) {
  document.documentElement.classList.add('marks-bright');
}
// Proven equation (12-10): a solved pair's '=' glows bright
// white-violet, pink when perfect (index.html html.eq-proven), so the
// pair reads as a proven equation. false: the plain '='.
const EQ_PROVEN = false; // off 12-10 (medal only); true restores
if (EQ_PROVEN) document.documentElement.classList.add('eq-proven');
// Lit lists (12-10): in the Learn and Play lists a solved pair's
// pictures are drawn lit (the solve glow on the white pearls, index.html
// html.list-lit). false: solved pictures look like unsolved ones.
const LIST_LIT = false; // off 12-10 (medal only); true restores
if (LIST_LIT) document.documentElement.classList.add('list-lit');
function isPerfect(id) {
  const lv = ALL.find((l) => l.id === id); const b = bestOf(id);
  return !!(lv && lv.optimal && lv.exact !== false && b !== null
    && b <= lv.optimal);
}
// List medals (12-10): a solved pair carries its best medal as a tiny
// mark (the receipt's art) just right of its target picture; unsolved
// pairs carry nothing (index.html #sub .lmedal). false: no marks.
const LIST_MEDALS = true;
function listMedal(li, id) {
  if (!LIST_MEDALS || !li) return;
  li.querySelectorAll('.lmedal').forEach((e) => e.remove());
  const lv = ALL.find((l) => l.id === id); const b = bestOf(id);
  if (!lv || b === null) return;
  const m = medalArt(medalFor(b, lv.optimal));
  m.classList.add('lmedal');
  (li.querySelector('.eq') || li).append(m);
}
function markSolved(id) {
  for (const b of document.querySelectorAll(`#sub button[data-level="${id}"]`)) {
    b.classList.add('done');
    if (SOLVED_MARKS && isPerfect(id)) b.classList.add('perfect');
    listMedal(b.parentElement, id);
  }
  syncVeil(); // GENTLE_UNLOCK: the solve may open the next level
}
const peekBtn = document.getElementById('peek');
const peek = (on) => (e) => {
  e.preventDefault();
  if (on && !level) return;
  peekOn = on ? 1 : 0; peekT = performance.now(); kick();
  if (on) { try { peekBtn.setPointerCapture(e.pointerId); } catch (_) { /* */ } }
};
peekBtn.addEventListener('pointerdown', peek(true));
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) {
  peekBtn.addEventListener(ev, peek(false));
}
peekBtn.addEventListener('contextmenu', (e) => e.preventDefault());
const fadeEl = document.getElementById('fade');
const FADE_MS = 500;
let menuGrid = null; // the menu's pearls, restored on the way back
// start and target pictures (white = 0 on purple = 1), 12-09
function pic(pts) {
  const m = (N - 1) / 2;
  const g = []; for (let r = 0; r < N; r++) g.push(new Array(N).fill(1));
  for (const [dr, dc] of pts) g[m + dr][m + dc] = 0;
  return g;
}
const startGrid = (lv) => pic(lv.start || lv.pattern);
let keepBoard = null; // board to keep through a rebuild (resize)
// Desktop fit (12-10): on landscape screens the board grows into the
// height left between header and Back. false: the phone fit everywhere.
const DESKTOP_FIT = true;
// Big header pair (12-10): the start = target thumbnails under the
// logo grow into the spare height (at most HEAD_BIG_MAX px each, frame
// included), keeping HEAD_BIG_AIR of the height as breathing room.
// false: the fixed clamp(56px, 15vw, 84px) size.
const HEAD_BIG = true;
const HEAD_BIG_MAX = 124;
const HEAD_BIG_AIR = 0.04;
// Desktop fill (12-10): on landscape screens the action list reserves
// only what it uses (Undo + Submit lines), the header pair is a bit
// smaller and Back sits lower (index.html html.desk-fill), so the board
// fills the height. false: the DESKTOP_FIT sizes.
const DESKTOP_FILL = true;
if (DESKTOP_FILL) document.documentElement.classList.add('desk-fill');
// Level balance (polish 12-10): the header pair is a little smaller
// (HEAD_SHRINK), the board shrinks a little if needed (not below
// BOARD_SHRINK) and moves down so the room above it (around
// the header) matches the room under the Undo line; Submit still clears
// Back. false: the HEAD_BIG / DESKTOP_FILL layout as before.
const LEVEL_BALANCE = true;
const HEAD_SHRINK = 0.86;
const BOARD_SHRINK = 0.88; // smallest board scale allowed for balance
function buildLevel() {
  menuGeometry(); // sets CELL; keeps the dots around the board aligned
  rows = cols = N;
  grid = [];
  grid = startGrid(level);
  ox = (W - (N - 1) * CELL) / 2; oy = (H - (N - 1) * CELL) / 2;
  { // fit header, board, Undo + Solution and Back (short screens):
    // lift the board, and shrink it if the header would be cut off
    const fs = parseFloat(getComputedStyle(
      document.getElementById('undo')).fontSize);
    const backTop = document.getElementById('back').getBoundingClientRect().top;
    // PAR_UPFRONT: the counter is always up, so leave room for it
    const lh = document.getElementById('levelhead');
    const bigPair = HEAD_BIG && lh.querySelector('.pair, .thumb');
    lh.style.removeProperty('--head-thumb');
    // HEAD_BIG on landscape screens: start big, the board yields a bit
    if (bigPair && DESKTOP_FIT && W > H) lh.style.setProperty(
      '--head-thumb', `${Math.round(Math.min(HEAD_BIG_MAX,
        (DESKTOP_FILL ? 0.11 : 0.15) * H) * (LEVEL_BALANCE ? HEAD_SHRINK : 1))
        - 10}px`); // 10: frame padding
    const extraH = () => (PAR_UPFRONT ? 1.6 * parseFloat(
      getComputedStyle(document.getElementById('moves')).fontSize) : 0)
      + (dailyDirect ? 1.6 * parseFloat(
        getComputedStyle(document.getElementById('moves')).fontSize) : 0)
      + labelRoom(); // LEVEL_LABEL
    let headH = lh.getBoundingClientRect().height + (PAR_UPFRONT ? 1.6 * parseFloat(
        getComputedStyle(document.getElementById('moves')).fontSize) : 0)
      + (dailyDirect ? 1.6 * parseFloat( // room for the Daily date
        getComputedStyle(document.getElementById('moves')).fontSize) : 0)
      + labelRoom();
    // DESKTOP_FIT: landscape screens reserve only the Undo and Submit
    // lines and shrink in fine steps, so the board takes more height
    const wide = DESKTOP_FIT && W > H;
    const below = wide ? (DESKTOP_FILL ? 2.5 : 3.2) : 4.2; const step = wide ? 0.99 : 0.95;
    for (let k = 0; k < (wide ? 150 : 30); k++) {
      ox = (W - (N - 1) * CELL) / 2; oy = (H - (N - 1) * CELL) / 2;
      const listEnd = oy + (N - 1) * CELL + CELL * 0.75 + below * fs;
      const lift = Math.max(0, listEnd + 0.4 * fs - backTop);
      if (oy - lift - CELL / 2 >= headH + 8) { oy -= lift; break; }
      CELL *= step;
    }
    // HEAD_BIG on phones: the pair grows into the room the board can
    // give by sitting lower (its list still clears Back); the board
    // keeps its size.
    if (bigPair && !(DESKTOP_FIT && W > H)) {
      const oyLow = backTop - 0.4 * fs - below * fs - CELL * 0.75
        - (N - 1) * CELL;
      const th = lh.querySelector('.thumb');
      const t0 = th.getBoundingClientRect();
      const pad = t0.width - parseFloat(getComputedStyle(th).width);
      const eqW = lh.querySelector('.pair').getBoundingClientRect().width
        - 2 * t0.width;
      const air = HEAD_BIG_AIR * H; // calm room around the pair
      const room = oyLow - CELL / 2 - 8 - air - headH;
      let size = Math.floor(Math.min(HEAD_BIG_MAX, t0.width + room,
        (W * 0.9 - eqW) / 2));
      for (; size > t0.width; size -= 2) { // shrink until it fits
        lh.style.setProperty('--head-thumb', `${size - pad}px`);
        const h = lh.getBoundingClientRect().height + extraH();
        if (oyLow - CELL / 2 >= h + 8 + air) { headH = h; break; }
      }
      if (size > t0.width) { // centred if it fits, else just low enough
        oy = Math.min(oyLow, Math.max(oy, headH + 8 + air + CELL / 2));
      } else lh.style.removeProperty('--head-thumb');
    }
    if (LEVEL_BALANCE) { // header + board + Undo as one balanced group
      if (bigPair && !wide) { // phones: slightly smaller pair
        const th = lh.querySelector('.thumb');
        const tw = parseFloat(getComputedStyle(th).width);
        lh.style.setProperty('--head-thumb',
          `${Math.round(tw * HEAD_SHRINK)}px`);
      }
      headH = lh.getBoundingClientRect().height + extraH();
      // shrink the board around its centre in small steps (at most to
      // BOARD_SHRINK) until moving it down can even out the two gaps
      const cy = oy + (N - 1) * CELL / 2; const c0 = CELL;
      for (let k = 1; k >= BOARD_SHRINK - 1e-6; k -= 0.01) {
        CELL = c0 * k;
        ox = (W - (N - 1) * CELL) / 2; oy = cy - (N - 1) * CELL / 2;
        const end = oy + (N - 1) * CELL + CELL * 0.75;
        const topRoom = oy - CELL / 2 - headH; // empty room above the board
        const lowRoom = backTop - (end + 1.3 * fs); // under the Undo line
        const want = (lowRoom - topRoom) / 2;
        const can = backTop - 0.4 * fs - (end + below * fs); // Submit clears Back
        if (can >= want || k - 0.01 < BOARD_SHRINK - 1e-6) {
          oy += Math.max(0, Math.min(want, can)); break; }
      }
    }
  }
  // The header is centred in the space above the board.
  document.getElementById('levelhead').style.top =
    `${(oy - CELL / 2) / 2}px`;
  placeWoodBoard();
  requestAnimationFrame(centreHeadPair);
  // Release sits just below the board's last row.
  document.getElementById('shuffle').style.top =
    `${oy + (N - 1) * CELL + CELL * 0.75}px`;
  // Solution first, Undo under it (Grigory 12-09; was Undo first)
  document.getElementById('peek').style.top =
    `${oy + (N - 1) * CELL + CELL * 0.75}px`;
  const slot = HEAD_PAIR ? 0 : 1.5; // no Solution: Undo moves up
  document.getElementById('undo').style.top =
    `${oy + (N - 1) * CELL + CELL * 0.75 + slot * parseFloat(
      getComputedStyle(document.getElementById('undo')).fontSize)}px`;
  document.getElementById('submit').style.top =
    `${oy + (N - 1) * CELL + CELL * 0.75 + (slot + 1.5) * parseFloat(
      getComputedStyle(document.getElementById('undo')).fontSize)}px`;
  document.getElementById('watch').style.top = // Submit's slot (God mode)
    document.getElementById('submit').style.top;
  solved = pic(level.target || level.pattern); peekOn = 0; peekA = 0;
  if (keepBoard) { grid = keepBoard; keepBoard = null; }
  sprites = PEARLS.map((p) => pearl(p, CELL * SCALE));
  sprites.forEach((sp, i) => { sp.bv = i; }); // BOARD_SHADER: plain balls
  makeWoodVars(); vgrid = null; // fresh random grain per level
  halo = haloSprite(CELL * SCALE);
  flashHalo = haloSprite(CELL * SCALE, [255, 255, 255]);
  dotSpr = dotSprite(CELL * SCALE);
  active = [];
  draw(performance.now());
}
function throughBlack(change) {
  fadeEl.classList.add('on');
  setTimeout(() => {
    ocean.clear(); // no ripple survives the black
    change();
    requestAnimationFrame(() => fadeEl.classList.remove('on'));
  }, FADE_MS);
}
// Release: the button fades away and the board jumps to a scrambled
// state in one motion. The target is RELEASE_N random legal twists
// (3x3 quarter turns) away, so it is solvable. Only the pearls whose
// colour must change move: each misplaced light pearl swaps places
// with a misplaced dark one, paired so the total distance travelled is
// as small as possible (an optimal assignment, Hungarian method). All
// pairs swap at once over SWAP_MS, each on a gentle arc so the two
// pearls pass each other, and each swap sends out a ripple.
const RELEASE_N = 20;
const SWAP_MS = 1400;

function twistGrid(g, r, c, dir) { // same maths as commit(), on a copy
  const old = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) old.push(g[r + dr][c + dc]);
  }
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const nr = dir > 0 ? dc : -dc; const nc = dir > 0 ? -dr : dr;
      g[r + nr][c + nc] = old[(dr + 1) * 3 + dc + 1];
    }
  }
}
function scrambled() {
  const g = grid.map((row) => row.slice());
  let last = null;
  for (let k = 0; k < RELEASE_N; k++) {
    let r; let c; let dir;
    do {
      r = 1 + Math.floor(Math.random() * (N - 2));
      c = 1 + Math.floor(Math.random() * (N - 2));
      dir = Math.random() < 0.5 ? 1 : -1;
    } while (last && last.r === r && last.c === c && last.dir === -dir);
    last = { r, c, dir };
    twistGrid(g, r, c, dir);
  }
  return g;
}
// Minimum-cost perfect matching of rows to columns of a square cost
// matrix (Hungarian algorithm, O(n^3)). Returns col index per row.
function assign(cost) {
  const n = cost.length; const INF = 1e18;
  const u = new Array(n + 1).fill(0); const v = new Array(n + 1).fill(0);
  const p = new Array(n + 1).fill(0); const way = new Array(n + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    p[0] = i; let j0 = 0;
    const minv = new Array(n + 1).fill(INF); const used = new Array(n + 1).fill(false);
    do {
      used[j0] = true; const i0 = p[j0]; let delta = INF; let j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const res = new Array(n);
  for (let j = 1; j <= n; j++) res[p[j] - 1] = j - 1;
  return res;
}
function swapPairs(from, to) {
  const lightOut = []; const darkOut = []; // cells whose colour changes
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      if (from[r][c] === to[r][c]) continue;
      (from[r][c] === 0 ? lightOut : darkOut).push([r, c]);
    }
  }
  if (!lightOut.length) return [];
  const cost = lightOut.map(([r1, c1]) =>
    darkOut.map(([r2, c2]) => Math.hypot(r1 - r2, c1 - c2)));
  const m = assign(cost);
  return lightOut.map((a, i) => [...a, ...darkOut[m[i]]]);
}
function release() {
  if (!level || swap || trans || active.length) return;
  let target; let pairs;
  do { target = scrambled(); pairs = swapPairs(grid, target); }
  while (!pairs.length);
  document.body.classList.add('released');
  hideSteer(); undoStack = []; resetRun(); syncUndo();
  swap = { t0: performance.now(), pairs, target };
  for (const [r1, c1, r2, c2] of pairs) {
    ripple(ox + (c1 + c2) / 2 * CELL, oy + (r1 + r2) / 2 * CELL, false);
  }
  ripple(ox + (N - 1) / 2 * CELL, oy + (N - 1) / 2 * CELL); // one space ring
  if (!raf) raf = requestAnimationFrame(frame);
}
function nextRelease(now) { // finish the swap when its time is up
  if (swap && now - swap.t0 >= SWAP_MS) { grid = swap.target; swap = null; }
}
function drawSwap(now, d) {
  if (!swap) return;
  const u = Math.min(1, (now - swap.t0) / SWAP_MS);
  const e = u * u * (3 - 2 * u); // ease in and out
  const h = d / 2;
  for (const [r1, c1, r2, c2] of swap.pairs) {
    const ax = ox + c1 * CELL; const ay = oy + r1 * CELL;
    const bx = ox + c2 * CELL; const by = oy + r2 * CELL;
    const len = Math.hypot(bx - ax, by - ay) || 1;
    const nx = -(by - ay) / len; const ny = (bx - ax) / len; // normal
    const arc = Math.sin(Math.PI * e) * Math.min(CELL * 0.6, len * 0.25);
    for (const [sx, sy, tx, ty, v, side] of [
      [ax, ay, bx, by, 0, 1], [bx, by, ax, ay, 1, -1]]) {
      const x = sx + (tx - sx) * e + nx * arc * side;
      const y = sy + (ty - sy) * e + ny * arc * side;
      blit(sprites[v], x - h, y - h, d, 0); // one ball path (12-11)
      drawHalo(x, y, d, RIM_ALWAYS);
    }
  }
}
document.getElementById('shuffle').addEventListener('click', release);

// Player controls: tap a pearl to pick it as the pivot (it must have a
// full 3x3 block around it, so not on the board's edge). Two down
// arrows appear left and right of it, as on a steering wheel: the left
// one turns the block anticlockwise, the right one clockwise. They
// stay up for more turns; tapping elsewhere hides them.
const PLAY_MS = 450;
const steerL = document.getElementById('steerL');
const steerR = document.getElementById('steerR');
const wheel = document.getElementById('wheel');
let pivot = null;
// Wheel wiggle: on each turn the outer circle and arrows swing a little
// with the turn, overshoot back, and settle (damped rotation).
const WIGGLE_DEG = 16;
// WHEEL_WIGGLE off (Grigory 12-10: calm level; was true); true
// restores the swing
const WHEEL_WIGGLE = false;
let wiggleAnim = null;
function wiggle(dir) {
  if (!WHEEL_WIGGLE) return;
  const g = wheel.querySelector('.spin');
  if (wiggleAnim) wiggleAnim.cancel();
  const a = WIGGLE_DEG * dir;
  wiggleAnim = g.animate([
    { transform: 'rotate(0deg)' },
    { transform: `rotate(${a}deg)`, offset: 0.25 },
    { transform: `rotate(${-0.4 * a}deg)`, offset: 0.55 },
    { transform: `rotate(${0.15 * a}deg)`, offset: 0.8 },
    { transform: 'rotate(0deg)' },
  ], { duration: 650, easing: 'ease-in-out' });
}
function kick() { if (!raf) raf = requestAnimationFrame(frame); }
// First hint (12-10): on the first Learn level only, until the
// player's first turn ever (localStorage), a ghost of the wheel gently
// grows and shrinks on the centre pearl. false turns it off.
const FIRST_HINT = true;
const TURNED_KEY = 'pm.turned';
let hintEl = null; let hintTimer = 0;
const hasTurned = () => {
  try { return localStorage.getItem(TURNED_KEY) === '1'; }
  catch (_) { return true; }
};
function markTurned() {
  try { localStorage.setItem(TURNED_KEY, '1'); } catch (_) { /* */ }
  syncHint();
}
// Tutorial tips (12-11, Grigory: Learn = Line only, explained step by
// step): on the Learn level, while no move is made, 'Tap here' with an
// arrow points at the centre pearl; once the wheel is up, 'Drag the
// wheel' says how to turn. Shown on every visit until the first move.
// false restores the old ghost-wheel-only hint (first turn ever).
const TUTOR_TIPS = true;
const TUTOR_ONLY_TARGET = true;
// BALL_HINT (12-11): step 1 pulses a soft glow on the target ball itself
// instead of a ghost wheel ring; false restores the ghost wheel.
const BALL_HINT = true;
// SPIN_ARROWS (12-11): step 2 shows curved arrows around the wheel in
// the turning direction; false = none.
const SPIN_ARROWS = true;
var spinEl = null;
function syncSpin(g) {
  const want = SPIN_ARROWS && g && g.step === 2;
  if (!want) {
    if (spinEl) { const h = spinEl; spinEl = null; h.classList.remove('on');
      setTimeout(() => h.remove(), 600); }
    return;
  }
  if (!spinEl) {
    spinEl = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    spinEl.id = 'spin-hint'; spinEl.setAttribute('viewBox', '-120 -120 240 240');
    spinEl.setAttribute('aria-hidden', 'true');
    const R = 112; const d = (g.dir || 1); let h = '';
    for (const mid of [0, 180]) {
      const a0 = (mid - 38) * Math.PI / 180; const a1 = (mid + 38) * Math.PI / 180;
      const [s0, s1] = d > 0 ? [a0, a1] : [a1, a0];
      const P = (a) => `${(R * Math.cos(a)).toFixed(1)} ${(R * Math.sin(a)).toFixed(1)}`;
      const t = s1 + d * Math.PI / 2; // travel direction at the tip
      const hx = R * Math.cos(s1); const hy = R * Math.sin(s1);
      const w = (k) => `${(hx - 13 * Math.cos(t + k)).toFixed(1)} ${(hy - 13 * Math.sin(t + k)).toFixed(1)}`;
      h += `<path d="M ${P(s0)} A ${R} ${R} 0 0 ${d > 0 ? 1 : 0} ${P(s1)}"/>`
        + `<path d="M ${w(0.6)} L ${hx.toFixed(1)} ${hy.toFixed(1)} L ${w(-0.6)}"/>`;
    }
    spinEl.innerHTML = h;
    wheel.after(spinEl);
    void spinEl.getBoundingClientRect();
  }
  spinEl.style.left = `${ox + g.at.c * CELL}px`;
  spinEl.style.top = `${oy + g.at.r * CELL}px`;
  spinEl.style.width = spinEl.style.height = `${CELL * 2.4}px`;
  spinEl.classList.add('on');
}
var tutorEl = null; var hintReady = false;
// Guided levels (12-11, Grigory: T = L in Learn, tap by tap): for the
// ids listed, the level's stored solution is walked step by step: the
// pivot to tap gets the hint wheel + 'Tap here', then 'Drag the wheel'
// with the turn direction. The guide follows the moves made so far; a
// move off the path drops it quietly (Undo back onto it resumes).
// [] = off. Line keeps its own hint (first Learn level).
const GUIDED_LEVELS = ['sleepy-awake-3', 't-l']; // 12-11: + 2-move smiley
// Where the guide stands now: { at: {r,c}, step: 1|2, key, txt } or null.
function guideState() {
  if (!level) return null;
  const first = FIRST_HINT && LEARN[0] && level.id === LEARN[0].id;
  const m = (N - 1) / 2;
  if (first) {
    if (undoStack.length) return null;
    return pivot ? { at: pivot, step: 2, key: 'a2', txt: 'Drag the wheel', dir: 1 }
      : { at: { r: m, c: m }, step: 1, key: 'a1', txt: 'Tap here' };
  }
  if (!GUIDED_LEVELS.includes(level.id) || !level.solution) return null;
  const done = stepsOf(undoStack); const sol = level.solution;
  if (done.length >= sol.length) return null;
  if (!done.every((d, i) => d[0] === sol[i][0] && d[1] === sol[i][1]
    && d[2] === sol[i][2])) return null; // off the path
  const [r, c, dir] = sol[done.length]; const k = done.length;
  const on = pivot && pivot.r === r && pivot.c === c;
  return on
    ? { at: { r, c }, step: 2, key: `g${k}t`,
      dir, txt: dir < 0 ? 'Turn it anticlockwise' : 'Turn it clockwise' }
    : { at: { r, c }, step: 1, key: `g${k}p`, txt: 'Tap here' };
}
function syncTutor(g) {
  if (!tutorEl) {
    tutorEl = document.createElement('div'); tutorEl.id = 'tutor';
    tutorEl.setAttribute('aria-live', 'polite');
    document.body.appendChild(tutorEl);
  }
  if (!g) { tutorEl.classList.remove('on'); return; }
  if (tutorEl.dataset.step !== g.key) {
    tutorEl.dataset.step = g.key;
    tutorEl.innerHTML = `<span class="bubble">${g.txt}</span>`
      + (g.step === 1 ? '<svg viewBox="0 0 20 40" aria-hidden="true">'
        + '<path d="M10 2 V36 M3 28 L10 37 L17 28"/></svg>' : '');
  }
  const at = g.at;
  tutorEl.style.left = `${ox + at.c * CELL}px`;
  // the tip ends just above the wheel's ring (ring radius = 1 cell)
  tutorEl.style.bottom = `${H - (oy + at.r * CELL - CELL * 1.25)}px`;
  tutorEl.style.setProperty('--arrow', `${Math.round(CELL * 0.9)}px`);
  tutorEl.classList.add('on');
}
function syncHint() {
  if (!hintReady) return;
  const live = level && !trans && !leaving && !resultFor
    && !document.body.classList.contains('diving');
  const g = live ? guideState() : null;
  const fresh = TUTOR_TIPS || !g || g.key[0] !== 'a' ? true : !hasTurned();
  if (TUTOR_TIPS) { syncTutor(g); syncSpin(g); }
  const want = g && fresh && g.step === 1;
  if (!want) {
    if (hintEl) { const h = hintEl; hintEl = null; h.classList.remove('on');
      setTimeout(() => h.remove(), 600); }
    return;
  }
  if (!hintEl) {
    if (BALL_HINT) {
      hintEl = document.createElement('div'); hintEl.id = 'wheel-hint';
      hintEl.className = 'ballhint';
    } else {
      hintEl = wheel.cloneNode(true); hintEl.id = 'wheel-hint';
      hintEl.classList.remove('on');
      hintEl.querySelector('.rim').setAttribute('r', String(50 * SCALE - 2));
    }
    wheel.after(hintEl);
    void hintEl.getBoundingClientRect();
  }
  hintEl.style.left = `${ox + g.at.c * CELL}px`;
  hintEl.style.top = `${oy + g.at.r * CELL}px`;
  hintEl.style.width = hintEl.style.height = `${CELL * (BALL_HINT ? 1.3 : 2.4)}px`;
  hintEl.classList.add('on');
}
// call after the board has appeared (the dive hides the hint first)
hintReady = true;
function hintSoon(ms) {
  clearTimeout(hintTimer);
  if (FIRST_HINT) hintTimer = setTimeout(syncHint, ms);
}
function hideSteer() { // arrows glide back into the pivot and fade
  if (pivot && ring) { ring.t1 = performance.now(); kick(); }
  pivot = null;
  steerL.classList.remove('on'); steerR.classList.remove('on');
  wheel.classList.remove('on');
  if (FIRST_HINT) syncHint();
}
function showSteer(r, c) {
  const was = pivot;
  pivot = { r, c };
  if (FIRST_HINT) syncHint();
  // TAP_FLASH off (Grigory 12-10: no flicker inside a level; was on)
  if (TAP_FLASH) flash = { r, c, t0: performance.now() };
  ring = { r, c, t0: performance.now(), t1: 0 };
  if (!raf) raf = requestAnimationFrame(frame);
  const x = ox + c * CELL; const y = oy + r * CELL;
  wheel.style.left = `${x}px`; wheel.style.top = `${y}px`;
  wheel.style.width = wheel.style.height = `${CELL * 2.4}px`;
  // rim hugs the pivot pearl: 100 wheel units = 1 cell
  wheel.querySelector('.rim').setAttribute('r', String(50 * SCALE - 2)); // stroke ends at the pearl's edge
  if (was) { // moving to another pearl: a copy shrinks away at the old
    // pearl while the wheel grows afresh at the new one
    const ghost = wheel.cloneNode(true);
    ghost.removeAttribute('id'); ghost.id = 'wheel-ghost';
    ghost.style.left = `${ox + was.c * CELL}px`;
    ghost.style.top = `${oy + was.r * CELL}px`;
    wheel.after(ghost);
    void ghost.getBoundingClientRect();
    ghost.classList.remove('on');
    setTimeout(() => ghost.remove(), 600);
  }
  wheel.style.transition = 'none'; wheel.classList.remove('on');
  wheel.style.left = `${x}px`; wheel.style.top = `${y}px`;
  void wheel.getBoundingClientRect(); wheel.style.transition = '';
  wheel.classList.add('on');
  for (const [el, side] of [[steerL, -1], [steerR, 1]]) {
    // start inside the pearl, without gliding there first
    el.style.transition = 'none'; el.classList.remove('on');
    el.style.left = `${x}px`; el.style.top = `${y}px`;
    el.style.width = el.style.height = `${CELL}px`; // arc radius = 1 cell
    el.style.maxWidth = el.style.maxHeight = 'none';
    el.style.setProperty('--dx', `${side * CELL}px`);
    void el.offsetWidth; el.style.transition = '';
    el.classList.add('on');
  }
}
// Free no-op turns (12-10): a quarter turn that leaves its ring as it
// was (corners all alike and edges all alike, e.g. all eight equal)
// still animates but adds no move, no undo step and no recorded move.
// false: every turn counts.
const NOOP_FREE = true;
// The ring around pivot (r, c), read in turning order, is unchanged by
// a quarter turn exactly when it repeats with period 2.
function ringFixed(g, r, c) {
  const ring = [[-1, -1], [-1, 0], [-1, 1], [0, 1],
    [1, 1], [1, 0], [1, -1], [0, -1]].map(([dr, dc]) => g[r + dr][c + dc]);
  return ring.every((v, i) => v === ring[(i + 2) % 8]);
}
// No-op cue (12-10): a free turn plays a muted lower click (shrug() in
// sound.js) and the nine pearls and pivot ring dim briefly
// (NOOP_PULSE_MS), so it reads as heard. false: normal click, no pulse.
const NOOP_CUE = true;
const NOOP_PULSE_MS = 250;
// (noopPulse { r, c, t0 } is declared near the top: draw() reads it)
function noopCue(r, c, delay = 0) {
  shrug(delay);
  if (delay) return; // one pulse per gesture
  noopPulse = { r, c, t0: performance.now() };
  const rim = wheel.querySelector('.rim');
  if (rim) {
    rim.animate([{ opacity: 1 }, { opacity: 0.3 }, { opacity: 1 }],
      { duration: NOOP_PULSE_MS, easing: 'ease-in-out' });
  }
  kick();
}
// Pearl alpha at (r, c) under the no-op pulse: one smooth dip to 0.45.
function noopAlpha(now, r, c) {
  const p = noopPulse;
  if (!p || Math.abs(r - p.r) > 1 || Math.abs(c - p.c) > 1) return 1;
  const u = (now - p.t0) / NOOP_PULSE_MS;
  if (u >= 1 || u < 0) return 1;
  return 1 - 0.55 * Math.sin(Math.PI * u);
}
// Taps never wait: a twist still turning is finished at once (snapped
// into place) and the new one starts, so arrows can be spammed.
function turn(dir) {
  if (!level || !pivot || swap || morph || trans) return;
  if (watching && !watchStep) return; // Watch playback owns the board
  active.forEach(commit); active = [];
  wiggle(dir);
  ripple(ox + pivot.c * CELL, oy + pivot.r * CELL);
  const free = NOOP_FREE && ringFixed(grid, pivot.r, pivot.c);
  active.push({ ...pivot, dir, t0: performance.now(), ms: PLAY_MS });
  if (!free) {
    pushStep(pivot.r, pivot.c, dir);
  }
  lastPivot = { ...pivot };
  if (free && NOOP_CUE) noopCue(pivot.r, pivot.c); else click();
  if (FIRST_HINT && !hasTurned()) markTurned();
  if (!raf) raf = requestAnimationFrame(frame);
}
// Undo: turns the last player twist back (same block, other way), as
// often as there are twists since the level opened or was released.
// Taps never wait, like turn().
let undoStack = [];
// Move counting (Grigory 12-10): a move is one block turned by any net
// amount. Quarter steps on the block touched last merge into its entry
// {r, c, q} (q = net clockwise quarters, 1..3); a net full turn removes
// the entry, so turning back by hand undoes it and costs nothing. The
// count is undoStack.length. MERGE_STEPS = false: one entry per quarter.
const MERGE_STEPS = true;
// Receipt stats (12-10): time from the first move of this run to the
// solve, and the undo taps. RECEIPT = false restores the old card
// ("N moves", "best possible M" / "perfect") in result.js too.
const RECEIPT = true;
let runT0 = 0; let runSolveT = 0; let runUndos = 0;
function resetRun() { runT0 = 0; runSolveT = 0; runUndos = 0; }
function pushStep(r, c, dir) {
  if (!runT0) runT0 = performance.now();
  const top = undoStack[undoStack.length - 1];
  if (MERGE_STEPS && top && top.r === r && top.c === c) {
    top.q = (((top.q + dir) % 4) + 4) % 4;
    if (!top.q) undoStack.pop();
  } else undoStack.push({ r, c, q: (dir + 4) % 4 });
  syncUndo();
}
// The move list as quarter steps [r, c, dir] (q 3 = one step back).
function stepsOf(stack) {
  const out = [];
  for (const m of stack) {
    if (m.q === 3) out.push([m.r, m.c, -1]);
    else for (let i = 0; i < m.q; i++) out.push([m.r, m.c, 1]);
  }
  return out;
}
// Undo shows only when there is something to undo (Grigory 12-09).
// The move counter under the header pair follows the undo stack: the
// net quarter turns on the board, shown only while there are any.
const movesEl = document.getElementById('moves');
// Digits face (12-10): digits in the counter go in span.dg (Baloo 2,
// a distinct 1); letters stay Cinzel. false: plain text again.
const DIGITS_FACE = true;
function setDigits(el, text) {
  if (!DIGITS_FACE) { el.textContent = text; return; }
  el.replaceChildren(...text.split(/(\d+)/).filter(Boolean).map((t) => {
    if (!/^\d/.test(t)) return document.createTextNode(t);
    const s = document.createElement('span'); s.className = 'dg';
    s.textContent = t; return s;
  }));
}
function syncUndo() {
  document.body.classList.toggle('can-undo', undoStack.length > 0);
  if (FIRST_HINT && TUTOR_TIPS) syncHint();
  const n = undoStack.length;
  const txt = n === 1 ? '1 move' : `${n} moves`;
  if (PAR_UPFRONT && level) {
    const god = GOD_MODE && godOn() && level.optimal; // perfect N, quiet
    const par = god ? ` \u00b7 perfect ${level.exact === false ? '\u2264 '
      : ''}${level.optimal}` : level.optimal && !NO_PAR_IN_PLAY
      ? ` \u00b7 best ${level.exact === false ? '\u2264 ' : ''}${level.optimal}`
      : '';
    setDigits(movesEl, txt + par);
  } else if (n) setDigits(movesEl, txt);
  document.body.classList.toggle('has-moves', n > 0 || (PAR_UPFRONT
    && !!level && (!NO_PAR_IN_PLAY || (GOD_MODE && godOn()))));
}
// Undo clears the pivot (12-10): the wheel and its ring leave the board
// on every undo unless a finger is down on the board. false: they stay.
const UNDO_CLEARS_PIVOT = true;
function undo() {
  if (!level || swap || trans || !undoStack.length || watching) return;
  if (UNDO_CLEARS_PIVOT && !drag) hideSteer();
  const u = undoStack.pop(); runUndos++; syncUndo();
  lastPivot = { r: u.r, c: u.c }; undoTick();
  active.forEach(commit); active = [];
  ripple(ox + u.c * CELL, oy + u.r * CELL);
  // the whole move goes back at once: a quarter or a half turn
  const back = u.q === 3 ? 1 : -u.q;
  active.push(Math.abs(back) === 1
    ? { r: u.r, c: u.c, dir: back, t0: performance.now(), ms: PLAY_MS }
    : { r: u.r, c: u.c, from: 0, to: back * Math.PI / 2,
      t0: performance.now(), ms: PLAY_MS * 1.3 });
  if (!raf) raf = requestAnimationFrame(frame);
}
document.getElementById('undo').addEventListener('pointerdown', (e) => {
  e.preventDefault(); undo();
});
// pointerdown, not click: fires on touch at once, with no wait for a
// possible double tap.
steerL.addEventListener('pointerdown', (e) => { e.preventDefault(); turn(-1); });
steerR.addEventListener('pointerdown', (e) => { e.preventDefault(); turn(1); });
// Swipe on the wheel: a drag that starts within SWIPE_R cells of the
// pivot turns the block once, in the direction the swipe goes around
// the pivot (sign of the cross product of start offset and motion; on
// screen, positive = clockwise). A short touch without motion is a tap
// (select another pearl or hide the wheel).
const SWIPE_R = 1.7;   // swipe area radius, in cells
const SWIPE_MIN = 14;  // px of motion before a swipe counts
let drag = null;
function tapAt(x, y) {
  const c = Math.round((x - ox) / CELL);
  const r = Math.round((y - oy) / CELL);
  const inner = r >= 1 && r <= N - 2 && c >= 1 && c <= N - 2;
  const onPearl = Math.hypot(x - ox - c * CELL, y - oy - r * CELL) < CELL / 2;
  // TUTOR_ONLY_TARGET (12-11, Grigory): while a tip names a target, only
  // that target responds; any other tap does nothing. false = off.
  if (TUTOR_ONLY_TARGET && TUTOR_TIPS) {
    const g = level && !trans && !leaving ? guideState() : null;
    if (g && !(inner && onPearl && r === g.at.r && c === g.at.c)) return;
  }
  if (inner && onPearl) showSteer(r, c); else hideSteer();
}
// Turn by finger (Grigory 12-09): once a drag on the wheel moves, the
// block follows the finger's angle around the pivot; on release it
// snaps to the nearest quarter turn, and a quick flick goes on to the
// next quarter in its direction (the old swipe). DRAG_ROTATE = false
// restores the plain swipe.
const DRAG_ROTATE = true;
const FLICK = 5;        // rad/s at release that counts as a flick
const SETTLE_MS = 260;  // snap to the quarter turn
const QUICK_MS = 280;   // a whole drag shorter than this is a swipe
const angAt = (d, x, y) => Math.atan2(y - d.py, x - d.px);
cv.addEventListener('pointerdown', (e) => {
  if (!level || swap || morph || trans || watching) return;
  const px = pivot && ox + pivot.c * CELL; const py = pivot && oy + pivot.r * CELL;
  const onWheel = pivot && Math.hypot(e.clientX - px, e.clientY - py) < SWIPE_R * CELL;
  drag = { x: e.clientX, y: e.clientY, px, py, onWheel, used: false,
    t0: performance.now() };
  try { cv.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
});
cv.addEventListener('pointermove', (e) => {
  if (DRAG_ROTATE && drag && drag.held) return followDrag(e);
  if (!drag || !drag.onWheel || drag.used) return;
  if (DRAG_ROTATE && Math.hypot(drag.x - drag.px, drag.y - drag.py)
    > CELL * 0.25 && Math.hypot(e.clientX - drag.x, e.clientY - drag.y)
    >= SWIPE_MIN && level && pivot && !swap && !morph && !trans) {
    active.forEach(commit); active = [];
    drag.used = true; drag.a0 = angAt(drag, drag.x, drag.y);
    drag.held = { ...pivot, ang: 0, t0: performance.now(), ms: Infinity };
    drag.hist = [];
    active.push(drag.held);
    ripple(drag.px, drag.py); kick();
    return followDrag(e);
  }
  const mx = e.clientX - drag.x; const my = e.clientY - drag.y;
  if (Math.hypot(mx, my) < SWIPE_MIN) return;
  let rx = drag.x - drag.px; let ry = drag.y - drag.py;
  if (Math.hypot(rx, ry) < CELL * 0.25) { // started on the pivot itself:
    rx = e.clientX - drag.px; ry = e.clientY - drag.py; // use where it went
  }
  const cross = rx * my - ry * mx;
  drag.used = true;
  if (Math.abs(cross) > 1e-6) turn(cross > 0 ? 1 : -1);
});
function followDrag(e) {
  const d = drag; const h = d.held;
  let a = angAt(d, e.clientX, e.clientY) - d.a0;
  // unwrap: keep the angle continuous with the last one
  while (a - h.ang > Math.PI) a -= 2 * Math.PI;
  while (a - h.ang < -Math.PI) a += 2 * Math.PI;
  h.ang = a;
  const now = performance.now();
  d.hist.push([now, a]); while (d.hist.length > 2 && now - d.hist[0][0] > 90) d.hist.shift();
  kick();
}
function releaseDrag(d) {
  const h = d.held; const Q = Math.PI / 2;
  const [t0, a0] = d.hist[0] || [0, h.ang];
  const [t1, a1] = d.hist[d.hist.length - 1] || [0, h.ang];
  let w = t1 > t0 && performance.now() - t1 < 120
    ? (a1 - a0) / ((t1 - t0) / 1000) : 0;
  let k = Math.round(h.ang / Q);
  // a quick swipe (short gesture, as before) also counts as a flick
  const quick = performance.now() - d.t0 < QUICK_MS && Math.abs(h.ang) > 0.05;
  if (quick && !w) w = Math.sign(h.ang) * FLICK * 2;
  const flick = Math.abs(w) > FLICK || quick;
  if (flick) { // flick: on to the next quarter
    const k2 = w > 0 ? Math.ceil(h.ang / Q - 0.05) : Math.floor(h.ang / Q + 0.05);
    k = k2 === 0 ? Math.sign(w) : k2;
  }
  const i = active.indexOf(h);
  if (i < 0) return; // already committed by an arrow tap or undo
  active.splice(i, 1);
  active.push({ r: h.r, c: h.c, from: h.ang, to: k * Q,
    // a swipe finishes at the old swipe's pace (PLAY_MS), not the
    // quicker snap (Grigory 12-09: swipes felt faster)
    t0: performance.now(), ms: flick ? PLAY_MS : SETTLE_MS });
  const free = NOOP_FREE && ringFixed(grid, h.r, h.c);
  // one sound per gesture (Grigory 12-10: a half turn is one move, so
  // one click, not one per quarter)
  for (let j = 0; j < Math.abs(k) % 4; j++) {
    if (!free) pushStep(h.r, h.c, Math.sign(k));
  }
  if (k % 4) { if (free && NOOP_CUE) noopCue(h.r, h.c); else click(); }
  if (k % 4) lastPivot = { r: h.r, c: h.c };
  if (FIRST_HINT && k % 4 && !hasTurned()) markTurned();
  if (k) wiggle(Math.sign(k));
  kick();
}
const endDrag = (e) => {
  if (!drag) return;
  const d = drag; drag = null;
  if (d.held) { releaseDrag(d); return; }
  if (!d.used && Math.hypot(e.clientX - d.x, e.clientY - d.y) < SWIPE_MIN) {
    tapAt(d.x, d.y);
  }
};
cv.addEventListener('pointerup', endDrag);
cv.addEventListener('pointercancel', () => {
  if (drag && drag.held) releaseDrag(drag);
  drag = null;
});
window.pearlsDebug.turn = turn;
window.pearlsDebug.release = release;
window.pearlsDebug.undo = undo;
// test hook: hold a twist at angle a (rad) on block r, c; null releases
window.pearlsDebug.holdTwist = (r, c, a) => { for (let i = active.length - 1; i >= 0; i--) if (active[i].held) active.splice(i, 1);
  if (a != null) active.push({ r, c, ang: a, held: true }); kick(); };
// test hook: put the board one twist away from solved
window.pearlsDebug.nearSolve = (r = 3, c = 3) => {
  grid = solved.map((row) => row.slice()); twistGrid(grid, r, c, -1); kick();
};
// ?dev=1 test hook: reset to the start picture and play the level's
// stored solution quickly (short levels without one: found by search).
window.pearlsDebug.solveNow = (gap = 260) => {
  if (!godOn() || !level || trans || swap) return false;
  active = []; hideSteer();
  grid = startGrid(level); undoStack = []; resetRun(); syncUndo(); celebrated = false;
  autoPending = false;
  const moves = level.solution || findShort(grid, solved, 2) || [];
  moves.forEach(([r, c, dir], i) => setTimeout(() => {
    if (!level) return;
    pivot = { r, c }; turn(dir); pivot = null;
  }, 60 + i * gap));
  kick();
  return moves;
};
// ?dev=1 test hook (FIREWORKS): show the solved picture and run the
// victory fireworks for `medal` without a card (window.fwHold freezes).
window.pearlsDebug.fwShow = (medal = 'diamond') => {
  if (!godOn() || !level) return false;
  active = []; hideSteer(); grid = solved.map((row) => row.slice()); kick();
  const pics = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++)
    if (solved[r][c] === 0) pics.push([r, c]);
  return startFireworks({ geo: () => ({ ox, oy, cell: CELL }), pics,
    waves: MEDALS.indexOf(medal) + 1 });
};
// Watch (god mode, 12-10): the level resets to its start picture and a
// perfect solution plays through the normal turn animation, one quarter
// step every WATCH_MS; input waits meanwhile. A watched visit never
// records a medal or submits (cleared by Retry, Next or reopening).
const WATCH_MS = 600;
let watching = false; let watchStep = false; let watched = false;
let watchTimers = [];
function stopWatch() {
  watchTimers.forEach(clearTimeout); watchTimers = [];
  watching = false; watched = false;
  document.body.classList.remove('watching', 'watched');
}
function watchLevel() {
  if (!level || trans || swap || morph || resultFor) return false;
  const lv = level;
  stopWatch(); active = []; hideSteer();
  grid = startGrid(lv); undoStack = []; resetRun(); syncUndo();
  celebrated = false; autoPending = false; wave = null;
  clearTimeout(holdT); holdT = 0; holdLit = false;
  document.body.classList.remove('solved', 'solve-hold');
  const moves = lv.solution || findShort(grid, solved, 2) || [];
  watching = true; watched = true;
  document.body.classList.add('watching', 'watched');
  moves.forEach(([r, c, dir], i) => watchTimers.push(setTimeout(() => {
    if (level !== lv || !watching) return;
    pivot = { r, c }; watchStep = true; turn(dir); watchStep = false;
    pivot = null;
  }, WATCH_MS * (i + 1))));
  watchTimers.push(setTimeout(() => {
    if (level !== lv) return;
    watching = false; document.body.classList.remove('watching');
  }, WATCH_MS * (moves.length + 1)));
  kick();
  return moves;
}
document.getElementById('watch')?.addEventListener('click', () => {
  if (GOD_MODE && godOn()) watchLevel();
});
window.pearlsDebug.watch = watchLevel;
function findShort(g0, goal, depth) { // tiny search for parked levels
  const same = (g) => g.every((row, r) => row.every((v, c) => v === goal[r][c]));
  const go = (g, d, path) => {
    if (same(g)) return path;
    if (!d) return null;
    for (let r = 1; r < N - 1; r++) for (let c = 1; c < N - 1; c++) {
      for (const dir of [1, -1]) {
        const h = g.map((row) => row.slice()); twistGrid(h, r, c, dir);
        const p = go(h, d - 1, [...path, [r, c, dir]]); if (p) return p;
      }
    }
    return null;
  };
  for (let d = 0; d <= depth; d++) { const p = go(g0, d, []); if (p) return p; }
  return null;
}
window.pearlsDebug.st = () => ({ swap: !!swap, morph: !!morph, trans, watching, fly: !!fly, level: !!level });
// cheap box for per-frame readers (levelbg.js): no string building
const boxOut = { ox: 0, oy: 0, CELL: 0 };
window.pearlsDebug.box = () => { boxOut.ox = ox; boxOut.oy = oy; boxOut.CELL = CELL; return boxOut; };
window.pearlsDebug.board = () => ({ id: level && level.id, ox, oy, CELL, pivot, undo: undoStack.length,
  grid: grid.map((r) => r.join('')).join('/'),
  active: active.map((x) => ({ ang: x.ang, to: x.to, dir: x.dir })) });

const NO_RELEASE = true;
// No Solution button: the header shows start = target instead
// (Grigory 12-09). HEAD_PAIR = false brings back name + Solution.
const HEAD_PAIR = true;
// Level label (12-10): the level's short speakable name (lv.name) as a
// small quiet Cinzel line centred under the start = target pair, so a
// level can be named aloud; also the receipt's title. false: no name.
const LEVEL_LABEL = true;
const labelEl = document.getElementById('levellabel')
  || document.createElement('p');
function labelRoom() { // header height the label needs (0 without one)
  return LEVEL_LABEL && labelEl.textContent
    ? labelEl.getBoundingClientRect().height + 6 : 0;
}
// The start = target pair sits midway between the "Pearl Mind" title
// and the board's top edge (Grigory 12-09). Only shifts the pair.
function centreHeadPair() {
  const ln = document.getElementById('levelname');
  ln.style.transform = '';
  if (!level || !ln.classList.contains('pair')) return;
  const lb = document.querySelector('#levelhead .logo')
    .getBoundingClientRect().bottom;
  const r = ln.getBoundingClientRect();
  const bt = oy - CELL / 2;
  const mv = document.getElementById('moves');
  const mh = mv.getBoundingClientRect().height || 16;
  // PAR_UPFRONT: pair and counter are centred as one block
  const dh = dailyDirect ? mh + 6 : 0; // the Daily date under the counter
  // LEVEL_LABEL: the level's name rides between the pair and counter
  const lab = LEVEL_LABEL && labelEl.textContent ? labelEl : null;
  const lh = lab ? lab.getBoundingClientRect().height + 6 : 0;
  const blockH = r.height + lh + (PAR_UPFRONT ? 6 + mh + 4 : 0) + dh;
  const want = lb + (bt - lb - blockH) / 2;
  const dy = Math.max(lb - r.top, want - r.top);
  ln.style.transform = `translateY(${dy}px)`;
  if (lab) lab.style.top = `${r.bottom + dy + 6}px`;
  // the move counter sits just under the pair, above the board
  const mt = Math.min(r.bottom + dy + 6 + lh, bt - mh - 4 - dh);
  mv.style.top = `${mt}px`;
  if (dailyDirect && dateEl) dateEl.style.top = `${mt + mh + 6}px`;
}
if (HEAD_PAIR) document.documentElement.classList.add('head-pair');
// A tiny board for the level list: purple pearls, white picture.
function thumb(pts) {
  const t = document.createElement('span'); t.className = 'thumb';
  const on = new Set(pts.map(([r, c]) => `${r + 3},${c + 3}`));
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const i = document.createElement('i');
    if (on.has(`${r},${c}`)) i.className = 'w';
    if (WOOD_GRAIN) i.style.background = (SPHERE_SHADE
      ? `radial-gradient(circle at 34% 30%, rgba(255,255,255,${0.22 * GLOSS}), `
        + `rgba(255,255,255,0) ${Math.round(35 + 20 * (1 - GLOSS))}%), radial-gradient(circle at 40% 38%, `
        + 'rgba(0,0,0,0) 45%, rgba(0,0,0,.35) 100%), ' : '')
      + `url(${woodDot(on.has(`${r},${c}`),
      Math.floor(Math.random() * WOOD_VARS) + 1)}) center / cover`;
    t.append(i);
  }
  return t;
}
// Level label flight (Grigory 12-09): the start = target pair does not
// fade with the menu; a copy glides from the Learn list to the level
// header during the dive, and back again on the way out. The real
// destination stays hidden until the copy lands on it, then they swap.
// LABEL_FLY = false brings back the plain fade.
const LABEL_FLY = true;
const LABEL_FLY_MS = 1300;
let flyer = null;
function pairBox(el) { // union of the pair's parts, on screen
  const rs = [...el.children].map((c) => c.getBoundingClientRect());
  const l = Math.min(...rs.map((r) => r.left)), t = Math.min(...rs.map((r) => r.top));
  return { l, t, w: Math.max(...rs.map((r) => r.right)) - l,
    h: Math.max(...rs.map((r) => r.bottom)) - t };
}
function endFlyer() {
  if (!flyer) return;
  cancelAnimationFrame(flyer.raf);
  flyer.dest.style.visibility = ''; flyer.el.remove(); flyer = null;
}
// Opacity the user actually sees (an element and all its ancestors).
function seenOpacity(el) {
  let o = 1;
  for (let e = el; e && e !== document.documentElement; e = e.parentElement)
    o *= parseFloat(getComputedStyle(e).opacity);
  return o;
}
// from, to: elements whose children are thumb, '=', thumb. Each part
// flies on its own from its old box to its new one; the new box is
// re-measured every frame, so the copy lands exactly where the real
// label sits (v2, 12-09: was one scaled copy aimed at a box measured
// once, which landed slightly off). The swap waits until the real
// label is fully faded in, so the hand-off is invisible.
function labelFly(from, to) {
  const src = [...(from ? from.children : [])].map((c) => c.getBoundingClientRect());
  const fs = [...(from ? from.children : [])].map((c) => getComputedStyle(c).fontSize);
  endFlyer();
  if (!LABEL_FLY || !to || src.length !== 3 || to.children.length !== 3) return;
  const el = document.createElement('div'); el.id = 'labelfly';
  const parts = [...from.children].map((c, i) => {
    const k = c.cloneNode(true); k.style.visibility = '';
    const r = src[i];
    Object.assign(k.style, { position: 'fixed', left: '0', top: '0', margin: '0', boxSizing: 'border-box',
      transformOrigin: '0 0', width: `${r.width}px`, height: `${r.height}px` });
    if (!c.classList.contains('thumb')) {
      k.style.fontSize = fs[i];
      k.style.display = 'flex'; k.style.alignItems = 'center';
      k.style.justifyContent = 'center';
    }
    el.append(k); return { k, a: r };
  });
  // 12-11 MEDAL_FLIES: the medal rides with the arrow: out of a list
  // pair it fades while flying (the header shows none); into a list
  // pair (Back) it fades in, so nothing pops at the hand-off.
  let medalK = null, medalIn = false;
  {
    const mf = from.querySelector('.lmedal'), mt = to.querySelector('.lmedal');
    const m = mf || mt;
    if (m) { medalK = m.cloneNode(true); medalIn = !mf; parts[1].k.append(medalK); }
  }
  document.body.append(el);
  to.style.visibility = 'hidden';
  const t0 = performance.now();
  flyer = { el, dest: to, raf: 0 };
  const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2);
  const step = (now) => {
    if (!flyer || flyer.el !== el) return;
    const u = Math.min(1, (now - t0) / LABEL_FLY_MS); const e = ease(u);
    [...to.children].forEach((c, i) => {
      const b = c.getBoundingClientRect(); const { k, a } = parts[i];
      const x = a.left + (b.left - a.left) * e, y = a.top + (b.top - a.top) * e;
      const sx = (a.width + (b.width - a.width) * e) / a.width;
      const sy = (a.height + (b.height - a.height) * e) / a.height;
      k.style.transform = `translate(${x}px, ${y}px) scale(${sx}, ${sy})`;
    });
    if (medalK) medalK.style.opacity = medalIn ? e : 1 - e;
    if ((u >= 1 && seenOpacity(to) > 0.98) || now - t0 > 9000) { endFlyer(); return; }
    flyer.raf = requestAnimationFrame(step);
  };
  flyer.raf = requestAnimationFrame(step);
}
// Fresh play state for a level visit.
function resetPlay() {
  stopWatch(); stopFireworks();
  undoStack = []; resetRun(); syncUndo();
  celebrated = false; wave = null; lastPivot = null; autoPending = false;
  clearTimeout(holdT); holdT = 0; holdLit = false;
  document.body.classList.remove('solve-hold');
}
// Header shows start = target instead of the level name (Grigory
// 12-09); levels without pictures keep their name.
function setHeader(lv) {
  const ln = document.getElementById('levelname'); ln.textContent = '';
  if (HEAD_PAIR && lv.start && lv.target) {
    const eq = pairMark();
    ln.append(thumb(lv.start), eq, thumb(lv.target));
    ln.classList.add('pair');
  } else { ln.textContent = lv.name; ln.classList.remove('pair'); }
  labelEl.textContent = LEVEL_LABEL && ln.classList.contains('pair')
    ? lv.name || '' : '';
  requestAnimationFrame(centreHeadPair);
  return ln;
}
// Level event (12-10): other modules (backdrop shaders, settings)
// learn which level is open from body[data-level] and a 'pm-level'
// window event ({ id, index } in the Play list, index -1 elsewhere).
function announceLevel(lv) {
  document.body.dataset.level = lv ? lv.id : '';
  window.dispatchEvent(new CustomEvent('pm-level', { detail: {
    id: lv ? lv.id : null, index: lv ? PLAY.indexOf(lv) : -1 } }));
}
// Next from the result card: the board fades through black into the
// next level, in place (the history entry is reused).
function switchLevel(lv) {
  if (!level || trans || leaving || isLocked(lv)) return;
  throughBlack(() => {
    active = []; swap = null; hideSteer();
    level = lv; history.replaceState({ level: lv.id }, '');
    announceLevel(lv);
    fromResult = false;
    document.body.classList.remove('solved', 'result-out', 'result-dim');
    resetPlay(); setHeader(lv); build(); syncHint();
  });
}
// direct: opened straight from a start-menu item (Daily); the menu's own
// history entry stands for the level, so one Back returns to the menu.
function openLevel(id, direct = false) {
  const fromPair = document.querySelector(`#sub button[data-level="${id}"]`);
  const lv = ALL.find((l) => l.id === id);
  if (!lv || level || trans || isLocked(lv)) return;
  document.body.classList.remove('list-back');
  dailyDirect = direct;
  document.body.classList.toggle('daily-level', direct);
  if (direct) history.replaceState({ screen: 'daily', level: id }, '');
  else history.pushState({ level: id }, '');
  // No black fade: the menu's dots stay, the board's dots grow into
  // the level's pearls.
  clearTimeout(timer);
  active.forEach(commit); active = [];
  menuGrid = { grid, rows, cols };
  level = lv; ocean.clear();
  announceLevel(lv);
  if (window.tunnelDive && !morphMode()) { // dive into the dark (12-09)
    window.tunnelDive(true);
    document.body.classList.add('diving'); clearTimeout(diveTimer);
    diveTimer = setTimeout(() => document.body.classList.remove('diving'),
      LEVEL_DELAY_MS);
  }
  swap = null; document.body.classList.remove('released', 'solved'); hideSteer();
  // No Release step (Grigory 12-09): the level starts on its start
  // picture, with Undo / Solution / Submit up. NO_RELEASE = false
  // brings the Release (random shuffle) button back.
  if (NO_RELEASE) document.body.classList.add('released');
  resetPlay();
  const ln = setHeader(lv);
  if (ln.classList.contains('pair') && fromPair && fromPair.classList.contains('pair'))
    requestAnimationFrame(() => labelFly(fromPair, ln));
  document.body.classList.add('in-level');
  build();
  if (morphMode()) { morph = null; mg = 1; flyIn(); return; }
  // the board appears only once the tunnel has dived into the dark
  // (Grigory 12-09); LEVEL_DELAY_MS = 0 grows it at once
  morph = { t0: performance.now() + (window.tunnelDive ? LEVEL_DELAY_MS : 0), dir: 1 };
  kick();
  hintSoon((window.tunnelDive ? LEVEL_DELAY_MS : 0) + MORPH_MS);
}
// Navigation (12-10): a back step while the level is already on its
// way out is queued ('queue'): the list then closes once the level is
// gone, so no history step is lost and some button is always shown.
// false restores the old behavior (the step is swallowed).
const NAV_GUARD = true;
let menuNav = null; // { back, flushLeave } from startMenu
function levelGone() { // the way back ended: menu screen is up
  announceLevel(null); fromResult = false;
  resetPlay(); syncHint();
  dailyDirect = false; document.body.classList.remove('daily-level');
  if (dateEl) dateEl.classList.remove('lv');
  document.body.classList.remove('released', 'in-level', 'solved',
    'result', 'result-out', 'result-dim', 'leaving');
  if (NAV_GUARD && menuNav) menuNav.flushLeave();
  if (UNLOCK_REWARD) revealFresh();
}
function closeLevel() {
  if (!level) return false;
  stopFireworks(); // Back mid-fireworks ends the show at once
  if (resultFor && RESULT_SEQ && RESULT_EXIT_ONE) { // RESULT_EXIT_ONE
    fromResult = true; resultFor = null; clearTimeout(resultT);
    hideResult(); document.body.classList.remove('result');
  } else if (resultFor) closeResult();
  watchTimers.forEach(clearTimeout); watchTimers = []; // Watch stops
  if (NAV_GUARD && (leaving || trans < 0 || (morph && morph.dir < 0)))
    return 'queue';
  clearTimeout(hintTimer); queueMicrotask(syncHint);
  if (!leaving && !(morph && morph.dir < 0) && trans >= 0) {
    const ln = document.getElementById('levelname');
    const to = document.querySelector(`#sub button[data-level="${level.id}"]`);
    if (to) scrollToItem(to);
    if (!LIST_BACK && ln.classList.contains('pair') && to
      && to.classList.contains('pair')) labelFly(flyer ? flyer.el : ln, to);
    else if (LIST_BACK) endFlyer();
  }
  if (hidden || trans) { // the board came from the tunnel: fly back
    if (trans > 0) pendingClose = true;
    else if (!trans) flyOut();
    return true;
  }
  if ((morph && morph.dir < 0) || leaving) return true;
  if (morphOut() && window.tunnelFromDark) { rebuildOut(); return true; }
  // Way back (Grigory 12-09): first the level fades to darkness (text
  // and board), then the tunnel zooms back out and the menu returns.
  leaving = true; clearTimeout(diveTimer);
  document.body.classList.add('diving', 'leaving'); hideSteer();
  setTimeout(leaveLevel, EXIT_FADE_MS);
  return true;
}
function leaveLevel() {
  leaving = false;
  // The pearls shrink back into dots, then the menu grid takes over.
  active.forEach(commit); active = [];
  if (swap) { grid = swap.target; swap = null; }
  hideSteer(); ocean.clear();
  document.body.classList.remove('released', 'solved');
  document.body.classList.remove('in-level');
  // 12-11: no pull back out; fade straight into the cruising tunnel.
  // RETURN_SNAP = false restores the zoom-out.
  if (RETURN_SNAP && window.tunnelReturn) window.tunnelReturn(RETURN_FADE_MS);
  else if (window.tunnelDive) window.tunnelDive(false); // back out of the dark
  // menu text returns once the tunnel is mostly back
  diveTimer = setTimeout(() => document.body.classList.remove('diving'), 900);
  // reversing mid-grow: start the shrink where its curve equals mg
  const t0 = morph ? performance.now() - (1 - Math.cbrt(mg)) * MORPH_MS
    : performance.now();
  morph = { t0, dir: -1, done() {
    level = null; swap = null; active = [];
    if (menuGrid) ({ grid, rows, cols } = menuGrid);
    build(); schedule();
    document.body.classList.remove('leaving');
    listBack(); levelGone();
  } };
  kick();
}
// Morph transition (LEVEL_TRANSITION 'morph'). The tunnel stops; 49
// visible balls with the board's colours (preferring mid sizes, matched
// to board cells by least total distance) are hidden in the shader and
// drawn here at the same spot, size and brightness; the rest fade out
// and the 49 fly into the board. The way back mirrors it.
function tunnelSpot(it) { return window.tunnelBallAt(it.cx, it.cy); }
function drawFly(now) {
  for (const it of fly.items) {
    const u = Math.min(1, Math.max(0, (now - fly.t0 - it.delay) / FLY_MS));
    const e = fly.dir > 0 ? eio3(u) : 1 - eio3(u); // 0 tunnel, 1 board
    const b = tunnelSpot(it);
    const bx = ox + it.c * CELL; const by = oy + it.r * CELL;
    const x = b.x + (bx - b.x) * e; const y = b.y + (by - b.y) * e;
    const dd = (b.s + (CELL - b.s) * e) * SCALE;
    ctx.globalAlpha = Math.min(1, b.bright + (1 - b.bright) * e);
    // 12-11 (Grigory: flying balls went flat): the same ball as on the
    // board (wood variant, its turn, sphere shade) via spr()/blit();
    // never draw sprites[] directly for a ball
    const vv = vAt(it.r, it.c);
    blit(spr(it.v, vv), x - dd / 2, y - dd / 2, dd,
      vv !== undefined ? (vv >> 4) * Math.PI / 2 : 0);
  }
  ctx.globalAlpha = 1;
}
function flyEnd() {
  return FLY_MS + Math.max(0, ...fly.items.map((it) => it.delay));
}
// Least total distance from board cells to tunnel balls of the same
// colour; size away from ~0.6 cell costs as much as a long path.
function pickBalls() {
  const balls = window.tunnelBalls();
  const cells = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) cells.push([r, c]);
  const items = [];
  for (const v of [0, 1]) {
    const want = cells.filter(([r, c]) => grid[r][c] === v);
    if (!want.length) continue;
    let pool = balls.filter((b) => b.k === v && !b.used);
    if (pool.length < want.length) { // not enough of this colour: borrow
      pool = pool.concat(balls.filter((b) => b.k !== v && !b.used)
        .slice(0, want.length - pool.length));
    }
    const n = Math.max(want.length, pool.length);
    const cost = [];
    for (let i = 0; i < n; i++) {
      cost.push([]);
      for (let j = 0; j < n; j++) {
        if (i >= want.length || j >= pool.length) { cost[i].push(0); continue; }
        const [r, c] = want[i]; const b = pool[j];
        const dist = Math.hypot(ox + c * CELL - b.x, oy + r * CELL - b.y);
        const size = Math.abs(Math.log(b.s / (0.6 * CELL)));
        cost[i].push(dist + size * CELL * 3);
      }
    }
    const m = assign(cost);
    want.forEach(([r, c], i) => {
      const b = pool[m[i]]; b.used = true;
      items.push({ cx: b.cx, cy: b.cy, r, c, v });
    });
  }
  return items;
}
function stagger(items) {
  const m = (N - 1) / 2; const far = Math.hypot(m, m);
  for (const it of items) {
    it.delay = FLY_STAGGER * Math.hypot(it.r - m, it.c - m) / far;
  }
}
function flyIn() {
  trans = 1; pendingClose = false;
  document.body.classList.add('diving'); clearTimeout(diveTimer);
  window.tunnelStop(true, STOP_MS);
  const go = () => {
    if (window.tunnelSpeed() > 0) { setTimeout(go, 30); return; }
    const items = pickBalls(); stagger(items);
    hidden = items.map((it) => [it.cx, it.cy]);
    // hidden in the shader and drawn here from the same frame on
    window.tunnelHide(hidden);
    // pearlsDebug.holdFly (tests): freeze the hand-off frame
    const hold = window.pearlsDebug.holdFly;
    fly = { t0: hold ? Infinity : performance.now(), dir: 1, items };
    kick(); if (hold) return;
    window.tunnelFade(false, OUT_FADE_MS);
    setTimeout(() => { // landed: the board takes over, text fades in
      fly = null; kick();
      document.body.classList.remove('diving');
      trans = 0;
      if (pendingClose) { pendingClose = false; flyOut(); }
    }, flyEnd());
  };
  setTimeout(go, STOP_MS);
}
// Way back after a dive: the board's 49 balls fly out of the dark into
// 49 matching balls of a stopped tunnel, the rest fade in around them,
// then the tunnel speeds up (flyOut with fresh targets).
function rebuildOut() {
  morph = null; mg = 1;
  window.tunnelFromDark();
  // pick targets from the board's current colours
  active.forEach(commit); active = [];
  if (swap) { grid = swap.target; swap = null; }
  const items = pickBalls();
  hidden = items.map((it) => [it.cx, it.cy]);
  window.tunnelHide(hidden);
  flyOut();
}
// The list returns whole (12-10): once the board has flown back into
// the tunnel, the list's heading and all its pairs fade in together
// (body.list-back); the header pair fades with the level text instead
// of gliding back alone. false restores the glide and the list waiting
// for the tunnel restart.
const LIST_BACK = true;
function listBack() {
  if (LIST_BACK && screenNow) document.body.classList.add('list-back');
}
function flyOut() {
  trans = -1; pendingClose = false;
  document.body.classList.add('diving'); clearTimeout(diveTimer);
  hideSteer();
  active.forEach(commit); active = [];
  if (swap) { grid = swap.target; swap = null; }
  undoStack = []; resetRun(); syncUndo();
  // from the receipt the level text is already gone: fly at once
  const quick = RESULT_EXIT_ONE && fromResult; fromResult = false;
  setTimeout(() => { // text gone: balls fly back to the lent cells
    const cells = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) cells.push([r, c]);
    const spots = hidden.map(([cx, cy]) => window.tunnelBallAt(cx, cy));
    const cost = cells.map(([r, c]) => spots.map((b) =>
      Math.hypot(ox + c * CELL - b.x, oy + r * CELL - b.y)));
    const m = assign(cost);
    const items = cells.map(([r, c], i) => ({ cx: hidden[m[i]][0],
      cy: hidden[m[i]][1], r, c, v: grid[r][c] }));
    stagger(items);
    for (const it of items) it.delay = FLY_STAGGER - it.delay; // rim first
    fly = { t0: performance.now(), dir: -1, items };
    kick();
    if (quick) { // the dimmed board brightens on its way out
      cv.style.transition = `opacity ${FLY_MS}ms cubic-bezier(.33,1,.68,1)`;
      document.body.classList.remove('result-dim');
      setTimeout(() => { cv.style.transition = ''; }, FLY_MS + 50);
    }
    setTimeout(() => window.tunnelFade(true, OUT_FADE_MS),
      Math.max(0, flyEnd() - OUT_FADE_MS));
    setTimeout(() => { // landed: the shader draws them again
      window.tunnelShow(items.map((it) => [it.cx, it.cy]),
        items.map((it) => it.v));
      hidden = null; fly = null;
      window.tunnelStop(false, RESTART_MS);
      level = null; swap = null; active = [];
      if (menuGrid) ({ grid, rows, cols } = menuGrid);
      document.body.classList.remove('released', 'in-level', 'solved');
      listBack(); build(); schedule(); levelGone();
      diveTimer = setTimeout(() => {
        document.body.classList.remove('diving'); trans = 0;
      }, RESTART_MS * 0.5);
    }, flyEnd());
  }, quick ? 0 : 400);
}
window.pearlsDebug.transition = () => ({ trans, fly: !!fly,
  hidden: hidden && hidden.length, level: level && level.id });
window.pearlsDebug.flyBalls = (now = performance.now()) => fly
  && fly.items.map((it) => ({ ...it, ...tunnelSpot(it) }));

// A list taller than the room between the heading and Back scrolls
// (#sub.scroll); a short one stays centred on the screen.
const SUB_ROOM = 0.56; // share of the screen height a centred list may use
// List clearance (12-10): a scrolling list ends a gap above Back and
// has room at its foot, so its last row scrolls fully clear of the
// fade and of Back. false restores the fixed CSS bottom.
const LIST_CLEAR = true;
function fitSub() {
  const top = sub.scrollTop;
  sub.classList.remove('scroll'); sub.style.bottom = '';
  // Room (polish 12-11): a list stays on the screen centre when it fits
  // there between the heading and Back; else, if it fits the room
  // between them, it sits centred in that room (a 3-pair Learn list
  // used to scroll behind fades on desktop and touch the heading on
  // small phones); only a list taller than the room scrolls.
  sub.style.removeProperty('top'); sub.classList.remove('snug');
  const tt = document.getElementById('title').getBoundingClientRect();
  const bk = document.getElementById('back').getBoundingClientRect();
  const gap = innerHeight * 0.03; const mid = innerHeight / 2;
  let hh = sub.scrollHeight;
  const known = tt.height > 0 && bk.height > 0;
  const room = known ? bk.top - tt.bottom - 2 * gap : innerHeight * SUB_ROOM;
  // nearly fits: tighter row gap (.snug) rather than a scrolling list
  if (known && hh > room && hh < room + innerHeight * 0.1) {
    sub.classList.add('snug'); hh = sub.scrollHeight;
    if (hh > room) { sub.classList.remove('snug'); hh = sub.scrollHeight; }
  }
  const tall = hh > room;
  if (!tall && known && (mid - hh / 2 < tt.bottom + gap || mid + hh / 2 > bk.top - gap))
    sub.style.setProperty('top', `${(tt.bottom + bk.top) / 2}px`, 'important');
  sub.classList.toggle('scroll', tall);
  if (tall && LIST_CLEAR) {
    const b = document.getElementById('back').getBoundingClientRect();
    sub.style.bottom = `${Math.max(innerHeight * 0.15,
      innerHeight - b.top + innerHeight * 0.015)}px`;
  }
  if (tall) sub.scrollTop = top;
}
// Keep a list item inside the scrolled list's view (the label glide
// then lands on it where it is seen).
function scrollToItem(b) {
  const s = sub.getBoundingClientRect(); const r = b.getBoundingClientRect();
  const pad = 24;
  if (r.top < s.top + pad) sub.scrollTop -= s.top + pad - r.top;
  else if (r.bottom > s.bottom - pad) sub.scrollTop += r.bottom - s.bottom + pad;
}
function listItem(it) { // one list entry: start = target pair (or name)
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.className = 'bubble'; b.dataset.level = it.id;
  if (isSolved(it.id)) b.classList.add('done');
  if (SOLVED_MARKS && isPerfect(it.id)) b.classList.add('perfect');
  if (it.start && it.target) { // start = target, no name (12-09)
    b.classList.add('pair'); b.setAttribute('aria-label', it.name);
    const eq = pairMark();
    b.append(thumb(it.start), eq, thumb(it.target));
  } else b.append(it.name); // no numbers (Grigory 12-09)
  li.append(b);
  if (isSolved(it.id)) listMedal(li, it.id);
  if (!FRAME_MARKS) { // dot: solved mark, after the pair
    const dot = document.createElement('i'); dot.className = 'dot';
    li.append(dot);
  }
  return li;
}
// GENTLE_UNLOCK: keep the open Play list in step with the lock state
// (a solve opens the next level; God mode opens all) and end it with
// one veiled pair, two dim empty frames around a soft '?', while more
// levels wait. Not a button; nothing to count.
// UNLOCK_REWARD: play the one-time reveal of newly opened pairs that
// wait in the list (on entering Play, or when a level returns to it).
function revealFresh() {
  if (screenNow !== 'play' || level) return;
  const lis = [...sub.querySelectorAll('li.fresh-wait')];
  if (!lis.length) return;
  setPendingReveal([]);
  for (const li of lis) {
    li.classList.remove('fresh-wait'); li.classList.add('fresh');
    li.addEventListener('animationend', (e) => {
      if (e.target === li) li.classList.remove('fresh');
    });
  }
  const b = lis[0].querySelector('button');
  if (b && sub.classList.contains('scroll')) scrollToItem(b);
}
function syncVeil() {
  if (screenNow !== 'play') return;
  const list = SCREENS.play; let prev = null;
  for (const it of list) {
    const b = sub.querySelector(`button[data-level="${it.id}"]`);
    const li = b && b.closest('li');
    if (isLocked(it)) { if (li) li.remove(); continue; }
    if (li) { prev = li; continue; }
    const n = listItem(it);
    if (UNLOCK_REWARD && pendingReveal().includes(it.id)) n.classList.add('fresh-wait');
    if (prev) prev.after(n); else sub.prepend(n);
    prev = n;
  }
  let v = sub.querySelector('li.veil');
  if (GENTLE_UNLOCK && list.some(isLocked)) {
    if (!v) {
      v = document.createElement('li'); v.className = 'veil';
      v.setAttribute('aria-label', 'more to come');
      const p = document.createElement('span'); p.className = 'vpair';
      const eq = document.createElement('span'); eq.className = 'eq bubble';
      eq.textContent = '?';
      p.append(thumb([]), eq, thumb([]));
      v.append(p);
    }
    sub.append(v); // always last
  } else if (v) v.remove();
  fitSub();
}
sub.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-level]');
  if (b) openLevel(b.dataset.level);
});
window.pearlsDebug.openLevel = openLevel;

// Daily opens directly (12-10): the Daily menu item opens today's level
// at once (no one-item list); its date sits under the counter in the
// level header; Back and the result's Next return to the start menu.
// false restores the Daily list with the date under its heading.
const DAILY_DIRECT = true;
menuNav = startMenu({
  // a direct level holds the menu screen's history entry: closing it
  // also closes the screen once the level is gone ('queue')
  onPop: () => {
    const direct = dailyDirect && !!level;
    const r = closeLevel();
    return direct && r === true ? 'queue' : r;
  },
  // the Back button waits while a level is still on its way out
  busy: () => NAV_GUARD && !!level
    && (leaving || trans < 0 || !!(morph && morph.dir < 0)),
  onEnter(screen) {
    clearTimeout(subTimer);
    screenNow = screen;
    sub.innerHTML = ''; sub.scrollTop = 0;
    document.body.classList.add('in-screen');
    if (DAILY_DIRECT && screen === 'daily') {
      const lv = dailyLevel();
      if (lv) { showDate(false); showLevelDate(); openLevel(lv.id, true); return; }
    }
    const fresh = screen === 'play' && UNLOCK_REWARD ? pendingReveal() : [];
    for (const it of SCREENS[screen] || []) {
      if (isLocked(it)) continue; // GENTLE_UNLOCK: a veil stands for these
      const li = listItem(it);
      if (fresh.includes(it.id)) li.classList.add('fresh-wait');
      sub.append(li);
    }
    if (screen === 'play') syncVeil();
    if (fresh.length) revealFresh();
    sub.getBoundingClientRect(); // start the fade from 0
    fitSub();
    showDate(screen === 'daily');
    subTimer = setTimeout(() => sub.classList.add('on'), 250);
  },
  onLeave() {
    clearTimeout(subTimer);
    screenNow = null; document.body.classList.remove('in-screen');
    showDate(false);
    sub.classList.remove('on');
    subTimer = setTimeout(() => {
      sub.innerHTML = ''; sub.classList.remove('scroll');
    }, 450);
  },
});

// Daily date (12-10): a small date line (UTC day, as the pick) under
// the Daily heading, placed once the heading has glided into place.
// false: no date line.
const DAILY_DATE = true;
const dateEl = document.getElementById('dateline');
let dateT = 0;
function placeDate() {
  const h = document.querySelector('#menu button.heading');
  if (!h || !dateEl) return;
  dateEl.style.top = `${h.getBoundingClientRect().bottom + 6}px`;
}
function showDate(on) {
  clearTimeout(dateT);
  if (!DAILY_DATE || !dateEl) return;
  if (!on) { dateEl.classList.remove('on'); return; }
  dateEl.textContent = new Date().toLocaleDateString('en-US',
    { month: 'long', day: 'numeric', timeZone: 'UTC' });
  dateT = setTimeout(() => { placeDate(); dateEl.classList.add('on'); }, 700);
}
window.addEventListener('resize', () => {
  if (dateEl && dateEl.classList.contains('on')) setTimeout(placeDate, 50);
});
// In a direct Daily level the date line rides under the move counter
// (placed by centreHeadPair).
function showLevelDate() {
  if (!dateEl) return;
  dateEl.textContent = new Date().toLocaleDateString('en-US',
    { month: 'long', day: 'numeric', timeZone: 'UTC' });
  dateEl.classList.add('lv');
}

// Shimmer overlay text (Grigory 12-09): each .bubble mirrors its text in
// data-t for the ::after band; kept in sync as texts and menus change.
// Title shimmer (polish 12-10): a soft light band sweeps over the menu
// title and the in-level "Pearl Mind" / "=" every 8 s (index.html
// html.title-shimmer; off under reduced motion). false: no shimmer.
const TITLE_SHIMMER = false; // 12-11 Grigory: no purple flash (was true)
if (TITLE_SHIMMER) document.documentElement.classList.add('title-shimmer');
function syncShimmer() {
  for (const el of document.querySelectorAll('.bubble')) {
    const t = el.innerText;
    if (el.dataset.t !== t) el.dataset.t = t;
  }
}
new MutationObserver(syncShimmer).observe(document.body,
  { childList: true, subtree: true, characterData: true });
syncShimmer();

// Hover pop (Grigory 12-09): menu items, level pairs and in-level
// buttons scale up a little on hover (or while a finger is down) and
// back on leave, with cubic easing. Uses the separate CSS `scale`
// property via Web Animations, so the items' own transform / opacity
// transitions are untouched. HOVER_POP = false turns it off.
const HOVER_POP = false; // off (Grigory 12-09: fights the label glide)
const POP_SEL = '#menu button, #sub button, #back, #undo, #peek, #submit';
const POP_SCALE = 1.1;
if (HOVER_POP) {
  const pop = (el, on) => {
    const cur = getComputedStyle(el).scale;
    const from = cur === 'none' ? 1 : parseFloat(cur);
    el.getAnimations().forEach((a) => { if (a.id === 'pop') a.cancel(); });
    const a = el.animate([{ scale: from }, { scale: on ? POP_SCALE : 1 }], {
      duration: on ? 220 : 280, fill: 'forwards',
      easing: on ? 'cubic-bezier(.33,1,.68,1)' // ease-out cubic
                 : 'cubic-bezier(.65,0,.35,1)', // ease-in-out cubic
    });
    a.id = 'pop';
  };
  const target = (e) => e.target.closest && e.target.closest(POP_SEL);
  document.addEventListener('pointerover', (e) => {
    const el = target(e);
    if (el && e.pointerType === 'mouse' && !el.contains(e.relatedTarget)) pop(el, true);
  });
  document.addEventListener('pointerout', (e) => {
    const el = target(e);
    if (el && e.pointerType === 'mouse' && !el.contains(e.relatedTarget)) pop(el, false);
  });
  document.addEventListener('pointerdown', (e) => {
    const el = target(e);
    if (!el || e.pointerType === 'mouse') return;
    pop(el, true);
    const up = () => { pop(el, false); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}

// Settings (12-10): a small "Settings" bubble in the menus' top right
// corner (it replaced the lone sound toggle) opens a calm panel: Sound,
// God mode, Close; both kept on this device. Menus only: a level stays
// uncluttered. Esc, a tap outside the panel or Close shut it.
// SETTINGS = false brings back the plain sound toggle in the corner.
const SETTINGS = true;
const setBtn = document.getElementById('setbtn');
const setPanel = document.getElementById('settings');
const soundBtn = document.getElementById('set-sound');
const godBtn = document.getElementById('set-god');
function syncSoundBtn() {
  const t = soundOn() ? 'Sound on' : 'Sound off';
  soundBtn.textContent = t; if (!SETTINGS) setBtn.textContent = t;
  godBtn.textContent = godOn() ? 'God mode on' : 'God mode off';
}
function showSettings(on) {
  setPanel.classList.toggle('on', on);
  setPanel.setAttribute('aria-hidden', on ? 'false' : 'true');
}
setBtn.addEventListener('click', () => {
  if (!SETTINGS) { setSound(!soundOn()); syncSoundBtn(); tap(); return; }
  tap(); syncSoundBtn(); showSettings(true);
});
soundBtn.addEventListener('click', () => {
  setSound(!soundOn()); syncSoundBtn(); tap();
});
godBtn.addEventListener('click', () => {
  setGod(!godOn()); syncSoundBtn(); tap(); syncVeil();
});
// Theme (12-11): cycles through src/pearls/themes.js; the shaders bake
// their colours in, so the page reloads quietly in the new theme (any
// ?theme= is dropped so the stored choice wins).
const themeBtn = document.getElementById('set-theme');
const THEME_SETTING = true; // false hides the Theme line
if (!THEME_SETTING || !window.PM_THEMES) themeBtn.remove();
else {
  themeBtn.textContent = `Theme: ${THEME.name}`;
  themeBtn.addEventListener('click', () => {
    const o = window.PM_THEME_ORDER;
    const next = o[(o.indexOf(THEME.key) + 1) % o.length];
    window.pmSetTheme(next); tap();
    themeBtn.textContent = `Theme: ${window.PM_THEMES[next].name}`;
    const u = new URL(location.href); u.searchParams.delete('theme');
    document.body.style.transition = 'opacity 300ms';
    document.body.style.opacity = '0';
    setTimeout(() => location.replace(u.href), 320);
  });
}
document.getElementById('set-close').addEventListener('click', () => {
  tap(); showSettings(false);
});
setPanel.addEventListener('click', (e) => {
  if (e.target === setPanel) showSettings(false);
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && setPanel.classList.contains('on')) {
    e.stopPropagation(); showSettings(false);
  }
}, true);
syncSoundBtn();
// Soft tap for menu choices.
document.addEventListener('click', (e) => {
  if (e.target.closest && e.target.closest(
    '#menu button, #sub button, #back, #submit, #result button')) tap();
});
