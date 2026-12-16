import { createRouter, anim, easeOut, easeIn } from './router.js?v=neon22';
import { warm, LISTS, openLevels } from './tree.js?v=neon22';
import { record, medalFor } from './scores.js?v=neon22';
import { stepsOf } from './engine.js?v=neon22';
import { settings } from './sfx.js?v=neon22';
import { payClear } from './economy.js?v=neon22';

// Vertical passage: content shares one motion; backdrop and Back stay put.
const content = s => [...s.children].filter(
  n => !n.matches('.back, .setbtn'));
const pose = (y, opacity) => ({
  transform: `translate3d(0,${y}px,0)`, opacity,
});
const scrollPositions = new Map();
async function transition({from, to, dir, reduced}) {
  const oldList = from.querySelector('.scroll');
  if (oldList) scrollPositions.set(from.dataset.screen, oldList.scrollTop);
  const newList = to.querySelector('.scroll');
  if (dir < 0 && newList) {
    newList.scrollTop = scrollPositions.get(to.dataset.screen) || 0;
  }
  const distance = reduced ? 0 : Math.min(96, innerHeight * 0.12);
  const out = content(from).map(n => anim(n,
    [pose(0, 1), pose(-dir * distance, 0)],
    {duration: reduced ? 80 : 190, easing: 'cubic-bezier(.4,0,.8,.4)'}));
  const inn = content(to).map(n => anim(n,
    [pose(dir * distance, 0), pose(0, 1)],
    {duration: reduced ? 100 : 250, delay: reduced ? 50 : 170,
      easing: easeOut}));
  const oldBack = from.querySelector('.back, .setbtn');
  const newBack = to.querySelector('.back, .setbtn');
  if (oldBack?.matches('.back') && newBack?.matches('.back')) {
    oldBack.style.visibility = 'hidden';
  } else {
    out.push(anim(oldBack, [{opacity:1}, {opacity:0}], {duration:140}));
    inn.push(anim(newBack, [{opacity:0}, {opacity:1}],
      {duration:180, delay:200}));
  }
  await Promise.all([...out, ...inn]);
}
const params=new URLSearchParams(location.search);
if(params.get('dev')==='1') settings.set('god',true);
if(params.has('best')) settings.set('reveal-best',params.get('best')==='1');
const root=document.getElementById('stage');
createRouter({root,transition,reducedTransition:transition});
warm();
root.addEventListener('neon-submit',e=>{
  const game=e.detail, {run,level,list,index}=game;
  const before=new Set(openLevels(list).map(l=>l.id));
  const n=run.moves.length, stats=record(level.id,n);
  const earn=payClear(level.id,medalFor(n,level.optimal));
  const opened=openLevels(list);
  const unlocked=opened.filter(l=>!before.has(l.id)).map(l=>({level:l,
    arg:`${list}:${LISTS[list].indexOf(l)}`}));
  const next=list==='daily' ? null
    : LISTS[list].slice(index+1).find(l=>opened.includes(l));
  window.nav.replace('result',{receiptId:crypto.randomUUID(),
    level,list,n,best:stats.best,
    steps:stepsOf(run.moves),undos:run.undos,seconds:game.elapsed(),
    medal:medalFor(n,level.optimal),arg:`${list}:${index}`,unlocked,earn,
    next:next?`${list}:${LISTS[list].indexOf(next)}`:null});
});
root.addEventListener('click',e=>{
  const b=e.target.closest('[data-action="reset"]'); if(!b) return;
  if(b.dataset.confirm!=='yes') {
    b.dataset.confirm='yes'; b.textContent='Tap again to reset this preview';
    setTimeout(()=>{b.dataset.confirm='';b.textContent='Reset preview progress';},3500);
    return;
  }
  for(const key of Object.keys(localStorage)) {
    if(key.startsWith('bt-neon.lv.')) localStorage.removeItem(key);
  }
  settings.set('god',false); window.nav.replace('settings');
});