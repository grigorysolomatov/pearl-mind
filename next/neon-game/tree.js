// Vertical-passage screen tree. Lists contain only playable picture pairs.
import { LEARN, PLAY, DAILY } from './levels.js?v=neon21';
import { settings } from './sfx.js?v=neon21';
import { available, dailyIndex } from './engine.js?v=neon21';
import { isSolved, bestOf, medalFor } from './scores.js?v=neon21';
import { el, pair, back, action, thumb, medal } from './visuals.js?v=neon21';
import { buildLevel, currentGame } from './game.js?v=neon21';
import { buildResult } from './receipt.js?v=neon21';
import { buildShop } from './shop.js?v=neon21';
// LIFT (12-16): Play is the service lift (lift.js, maps3/01 flipped);
// false restores the old two-column Play list.
import { buildLift, pairImage, pairPx } from './lift.js?v=neon21';
const LIFT_PLAY = true;
let lastPlay = null;      // floor the car waits at after a Play level

import { paletteFor } from './palette.js?v=neon21';

export const LISTS = { learn: LEARN, play: PLAY, daily: DAILY };
export const PARENT = { learn:'main',play:'main',daily:'main',settings:'main',
  about:'settings', shop:'play' };
const TITLES = { learn:'Learn',play:'Play',daily:'Daily',settings:'Settings',
  about:'About' };
export const openLevels = list => available(list, LISTS[list], isSolved,
  settings.get('god'));
const templates = new Map();
function levelButton(list, level) {
  const i = LISTS[list].indexOf(level), key = `${list}:${i}`;
  if (!templates.has(key)) {
    const b = el('button', 'item lv'); b.dataset.key=key;
    b.dataset.go='level'; b.dataset.arg=key;
    b.setAttribute('aria-label', level.name);
    b.append(pair(level, list==='play' ? 56 : 76));
    templates.set(key,b);
  }
  const b = templates.get(key).cloneNode(true);
  if (isSolved(level.id)) {
    b.append(medal(medalFor(bestOf(level.id),level.optimal),'list-medal'));
  }
  return b;
}
export function warm() {
  const jobs = Object.entries(LISTS).flatMap(([list,levels]) =>
    levels.map(l => () => { levelButton(list,l);
      const palette = paletteFor(l.id);
      thumb(l.start,64,palette); thumb(l.target,64,palette);
      if (list==='play' && LIFT_PLAY) pairImage(l, pairPx(innerWidth)); }));
  const tick = deadline => {
    do { jobs.shift()?.(); } while(jobs.length && deadline.timeRemaining()>4);
    if(jobs.length) requestIdleCallback(tick,{timeout:500});
  };
  if ('requestIdleCallback' in window) requestIdleCallback(tick);
  else setTimeout(() => jobs.forEach(f=>f()),100);
}
export function build(id,arg) {
  if (id==='level') {
    const [list,n] = String(arg).split(':');
    const lv = LISTS[list]?.[+n];
    if (!lv || !openLevels(list).includes(lv)) return build(list || 'main');
    if (list === 'play') lastPlay = `play:${+n}`;
    return buildLevel(lv,list,+n);
  }
  currentGame()?.dispose();
  if (id==='result') return buildResult(arg);
  if (id==='shop') { lastPlay = 'shop'; return buildShop(); }
  const s=el('section','screen'); s.dataset.screen=id;
  if(id==='main') {
    s.append(el('h1','title','Ball\nTwister'));
    const menu=el('ul','body menu');
    for(const k of ['learn','play','daily']) {
      const li=el('li'), b=el('button','item word',TITLES[k]);
      b.dataset.go=k; b.dataset.key=k; li.append(b); menu.append(li);
    }
    s.append(menu);
    const b=el('button','item setbtn','Settings'); b.dataset.go='settings';
    s.append(b); return s;
  }
  if(id==='play' && LIFT_PLAY) {
    s.classList.add('liftscreen');
    s.append(el('h2','title',TITLES[id]));
    buildLift(s, { levels: openLevels('play'), list: 'play',
      index: lv => PLAY.indexOf(lv), solved: lv => isSolved(lv.id),
      best: lv => bestOf(lv.id),
      medal: lv => isSolved(lv.id) ? medalFor(bestOf(lv.id),lv.optimal) : null,
      park: lastPlay });
    s.append(back()); return s;
  }
  s.append(el('h2','title',TITLES[id]));
  let body;
  if(id==='learn'||id==='play') {
    body=el('div','body scroll');
    const levels=el('div','levels '+id);
    for(const lv of openLevels(id)) levels.append(levelButton(id,lv));
    body.append(levels);
  } else if(id==='daily') {
    body=el('div','body daily');
    body.append(el('p','note',new Date().toLocaleDateString('en-US',
      {weekday:'long',month:'long',day:'numeric',timeZone:'UTC'})));
    body.append(levelButton(id,DAILY[dailyIndex(new Date(),DAILY.length)]));
    body.append(el('p','note small','A new pair every day · UTC'));
  } else if(id==='settings') {
    body=el('div','body settings');
    for(const [key,label] of [['sound','Sound'],['haptics','Vibration'],
      ['motion','Motion'],['god','Open all levels']]) {
      const b=el('button','item toggle'); b.dataset.toggle=key;
      b.setAttribute('aria-pressed',String(settings.get(key)));
      b.append(el('span','lbl',label));
      const sw=el('span','sw'); sw.setAttribute('aria-hidden','true');
      sw.append(el('i')); b.append(sw); body.append(b);
    }
    const about=el('button','item word small','About');
    about.dataset.go='about'; body.append(about);
    body.append(action('Reset preview progress','reset','reset'));
  } else if(id==='about') {
    body=el('div','body about');
    for(const text of ['Turn 3×3 blocks to change one picture into another.',
      'Tap a ball, then drag its wheel. Quick swipes turn a quarter. '
        + 'A slow drag can turn further. Undo is unlimited.',
      'One block, one move. Turning back by hand is free.',
      'Game design: Grigory Solomatov. Tilt Neon: SIL Open Font License. '
        + 'Original synthesized sounds. Neon preview.']) {
      body.append(el('p','small',text));
    }
  }
  s.append(body,back()); return s;
}