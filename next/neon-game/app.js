import { createRouter, anim, easeOut, easeIn } from './router.js?v=neon2';
import { warm, LISTS, openLevels } from './tree.js?v=neon2';
import { record, medalFor } from './scores.js?v=neon2';
import { stepsOf } from './engine.js?v=neon2';
import { settings } from './sfx.js?v=neon2';

// Quiet swap: the oval and backdrop stay put. Only content moves.
// The entire stagger, including the last item, settles within 320 ms.
async function transition({from,to,dir,reduced}) {
  const parts=[...to.children];
  to.style.opacity='1';
  await Promise.all([
    anim(from,[{opacity:1,transform:'scale(1)'},
      {opacity:0,transform:`scale(${dir>0?.975:1.025})`}],
      {duration:reduced?80:110,easing:easeIn}),
    ...parts.map((p,i)=>anim(p,[{opacity:0,
      transform:`translateY(${dir>0?12:-8}px)`},{opacity:1,transform:'none'}],
      {duration:reduced?80:160,delay:reduced?0:50+Math.min(i,3)*12,
        easing:easeOut})),
  ]);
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
  const opened=openLevels(list);
  const unlocked=opened.filter(l=>!before.has(l.id)).map(l=>({level:l,
    arg:`${list}:${LISTS[list].indexOf(l)}`}));
  const next=list==='daily' ? null
    : LISTS[list].slice(index+1).find(l=>opened.includes(l));
  window.nav.replace('result',{receiptId:crypto.randomUUID(),
    level,list,n,best:stats.best,
    steps:stepsOf(run.moves),undos:run.undos,seconds:game.elapsed(),
    medal:medalFor(n,level.optimal),arg:`${list}:${index}`,unlocked,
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