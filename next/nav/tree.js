// Menu tree of the navigation mockups: the real game's menus (Learn,
// Play, Daily, Settings) plus About, with level lists from levels.js
// (a snapshot of src/pearls/levels.js). build(id, arg) returns a fresh
// <section class="screen"> for one screen; versions only restyle and
// animate it, so all five share the same content and markup.
//
// Screens: main, learn, play, daily, settings, about, level (arg =
// '<list>:<index>', a calm placeholder where the game would start).
//
// Markup contract (styled by base.css, versions may restyle):
//   section.screen[data-screen=id][data-depth=n]
//     .title (h1 on main, h2 elsewhere)
//     .body  (the content; .scroll when it may overflow)
//       .item  every focusable choice, in reading order
//         [data-go=id][data-arg=..]   opens a screen
//         [data-toggle=key]           flips a setting (aria-pressed)
//     .back[data-back]   (not on main) ; .setbtn on main

import { LEARN, PLAY, DAILY } from './levels.js';
import { settings } from './sfx.js';

export const LISTS = { learn: LEARN, play: PLAY, daily: DAILY };
export const TITLES = { main: 'Ball Twister', learn: 'Learn', play: 'Play',
  daily: 'Daily', settings: 'Settings', about: 'About', level: 'Level' };
export const PARENT = { learn: 'main', play: 'main', daily: 'main',
  settings: 'main', about: 'settings' };
export const DEPTH = { main: 0, learn: 1, play: 1, daily: 1, settings: 1,
  about: 2, level: 2 };

const el = (tag, cls, html) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
};

// Day number for Daily: one fixed cycle, like the game.
export function dailyIndex(d = new Date()) {
  const day = Math.floor((d - new Date(2026, 0, 1)) / 864e5);
  return ((day % DAILY.length) + DAILY.length) % DAILY.length;
}
// Play opens three at a time in the game; nothing is solved here, so the
// first three are open. Locked levels are never shown. God mode
// (Settings > Open all levels, a dev switch) shows everything.
export function locked(list, i) {
  return list === 'play' && i >= 3 && !settings.get('god');
}

// 7x7 picture: white picture balls bright cyan, the rest dim violet.
// Each picture is drawn once into a cached image URL; the glowing ball
// is one pre-blurred sprite stamped per lit cell (shadowBlur per ball
// was the main cost of opening Play). prewarm() fills the cache at idle
// with async PNG encoding, so a tap never waits for drawing.
const thumbCache = new Map();
const sprites = new Map();
const DPR = () => Math.min(2, devicePixelRatio || 1);
function sprite(cell, dpr, lit) {
  const k = `${cell}|${dpr}|${lit}`;
  let c = sprites.get(k);
  if (c) return c;
  const pad = Math.ceil(cell * 1.4), n = Math.ceil(pad * 2 * dpr);
  c = document.createElement('canvas'); c.width = c.height = n;
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  g.beginPath(); g.arc(pad, pad, cell * (lit ? 0.36 : 0.27), 0, 7);
  if (lit) {
    g.shadowColor = 'rgba(47, 230, 255, .9)'; g.shadowBlur = cell * 0.5;
    g.fillStyle = '#c9fbff';
  } else g.fillStyle = 'rgba(150, 90, 230, .42)';
  g.fill();
  c.pad = pad; sprites.set(k, c);
  return c;
}
function draw(pts, px) {
  const dpr = DPR();
  const c = document.createElement('canvas');
  c.width = c.height = Math.round(px * dpr);
  const g = c.getContext('2d'); g.scale(dpr, dpr);
  const cell = px / 7.4, o = (px - cell * 7) / 2;
  const on = new Set(pts.map(([r, k]) => `${r + 3},${k + 3}`));
  for (let r = 0; r < 7; r++) for (let k = 0; k < 7; k++) {
    const sp = sprite(cell, dpr, on.has(`${r},${k}`));
    const x = o + (k + 0.5) * cell, y = o + (r + 0.5) * cell;
    g.drawImage(sp, x - sp.pad, y - sp.pad, sp.pad * 2, sp.pad * 2);
  }
  return c;
}
const keyOf = (pts, px) => JSON.stringify(pts) + '@' + px + 'x' + DPR();
export function thumb(pts, px) {
  const key = keyOf(pts, px);
  let url = thumbCache.get(key);
  if (!url) { url = draw(pts, px).toDataURL(); thumbCache.set(key, url); }
  const i = el('img', 'thumb'); i.src = url; i.alt = '';
  i.width = i.height = px; i.draggable = false; i.decoding = 'sync';
  return i;
}
// Fill the thumbnail cache in small idle slices (lists the menu can
// open: Learn, Play including god-mode levels, today's Daily).
export function prewarm() {
  const jobs = [];
  const add = (lv, px) => { jobs.push([lv.start, px], [lv.target, px]); };
  LEARN.forEach((lv) => add(lv, 76));
  PLAY.forEach((lv) => add(lv, 50));
  add(DAILY[dailyIndex()], 92);
  const idle = window.requestIdleCallback
    || ((f) => setTimeout(() => f({ timeRemaining: () => 8 }), 30));
  let pending = 0;
  const t0 = performance.now();
  const done = () => { if (!jobs.length && !pending)
    window.thumbsReady = Math.round(performance.now() - t0); };
  const step = (dl) => {
    while (jobs.length && dl.timeRemaining() > 3) {
      const [pts, px] = jobs.shift();
      const key = keyOf(pts, px);
      if (thumbCache.has(key)) continue;
      thumbCache.set(key, '');           // claimed; real URL follows
      const c = draw(pts, px); pending++;
      c.toBlob((b) => {
        const u = b ? URL.createObjectURL(b) : c.toDataURL();
        new Image().src = u;              // decode ahead of the tap
        thumbCache.set(key, u); pending--; done();
      });
    }
    if (jobs.length) idle(step);
  };
  idle(step);
}
const ARROW = '<svg class="arrow" viewBox="0 0 40 16" aria-hidden="true">'
  + '<path d="M2 8 H35 M28 2 L36 8 L28 14" fill="none" '
  + 'stroke="currentColor" stroke-width="1.6" stroke-linecap="round" '
  + 'stroke-linejoin="round"/></svg>';
export function pair(lv, px) {
  const p = el('span', 'pair');
  p.append(thumb(lv.start, px), el('span', 'arr', ARROW), thumb(lv.target, px));
  return p;
}

function levelButton(list, i, px) {
  const lv = LISTS[list][i];
  const b = el('button', 'item lv');
  b.dataset.key = `${list}:${i}`;
  b.append(pair(lv, px));
  b.setAttribute('aria-label', 'Level');
  b.dataset.go = 'level'; b.dataset.arg = `${list}:${i}`;
  return b;
}

function backBtn() {
  const b = el('button', 'back', '<span class="chev" aria-hidden="true">'
    + '&lsaquo;</span><span class="bk">Back</span>');
  b.dataset.back = ''; b.setAttribute('aria-label', 'Back');
  return b;
}

const TOGGLES = [
  ['sound', 'Sound'], ['haptics', 'Vibration'],
  ['motion', 'Motion'], ['god', 'Open all levels'],
];

export function build(id, arg) {
  const s = el('section', 'screen');
  s.dataset.screen = id; s.dataset.depth = DEPTH[id];
  if (id === 'main') {
    s.append(el('h1', 'title', 'Ball<br>Twister'));
    const ul = el('ul', 'body menu');
    for (const k of ['learn', 'play', 'daily']) {
      const li = el('li'); const b = el('button', 'item word', TITLES[k]);
      b.dataset.go = k; b.dataset.key = k; li.append(b); ul.append(li);
    }
    s.append(ul);
    const set = el('button', 'item setbtn', 'Settings');
    set.dataset.go = 'settings'; set.dataset.key = 'settings';
    s.append(set);
    return s;
  }
  s.append(el('h2', 'title', TITLES[id]));
  let body;
  if (id === 'learn' || id === 'play') {
    body = el('div', 'body scroll');
    const g = el('div', `levels ${id}`);
    // only open levels: locked ones are not shown at all, so nothing
    // hints at how many levels exist; new ones simply appear
    LISTS[id].forEach((_, i) => {
      if (!locked(id, i)) g.append(levelButton(id, i,
        id === 'learn' ? 76 : 50));
    });
    body.append(g);
  } else if (id === 'daily') {
    body = el('div', 'body daily');
    const d = new Date();
    body.append(el('p', 'note', d.toLocaleDateString('en-GB',
      { weekday: 'long', day: 'numeric', month: 'long' })));
    const g = el('div', 'levels daily');
    g.append(levelButton('daily', dailyIndex(d), 92));
    body.append(g);
    body.append(el('p', 'note small', 'A new pair every day'));
  } else if (id === 'settings') {
    body = el('div', 'body settings');
    for (const [k, name] of TOGGLES) {
      const b = el('button', 'item toggle');
      b.dataset.toggle = k; b.dataset.key = k;
      b.innerHTML = `<span class="lbl">${name}</span>`
        + '<span class="sw" aria-hidden="true"><i></i></span>';
      b.setAttribute('aria-pressed', settings.get(k) ? 'true' : 'false');
      body.append(b);
    }
    const a = el('button', 'item word small', 'About');
    a.dataset.go = 'about'; a.dataset.key = 'about';
    body.append(a);
  } else if (id === 'about') {
    body = el('div', 'body about');
    body.innerHTML = '<p>Turn 3&times;3 blocks of balls to change one '
      + 'picture into another.</p>'
      + '<p class="small">Game design: Grigory Solomatov<br>'
      + 'Type: Tilt Neon (SIL Open Font License)<br>'
      + 'Sounds: synthesized live in your browser</p>';
  } else if (id === 'level') {
    const [list, i] = String(arg).split(':');
    const lv = LISTS[list][+i];
    s.querySelector('.title').textContent = TITLES[list];
    body = el('div', 'body levelph');
    body.append(pair(lv, 104));
    body.append(el('p', 'note', 'The level would start here'));
    body.append(el('p', 'note small', 'Menus only: no game in this mockup'));
  }
  s.append(body);
  s.append(backBtn());
  return s;
}
