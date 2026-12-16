// Calm receipt. Counts come from this device or the real score service.
import { el, pair, medal, action, back } from './visuals.js?v=neon14';
import { localCounts, submitSolve, medalFor } from './scores.js?v=neon14';
const submissions = new Map();
export function buildResult(data) {
  const s=el('section','screen receipt'); s.dataset.screen='result';
  s.append(el('h2','title','Beautifully done'));
  const body=el('div','body receipt-body');
  body.append(medal(data.medal),pair(data.level,64));
  body.append(el('p','result-moves',`${data.n} move${data.n===1?'':'s'}`));
  body.append(el('p','note small',`${Math.round(data.seconds)}s · `
    + `${data.undos} undo${data.undos===1?'':'s'}`));
  if(data.best < data.n) {
    const best=el('p','best','Your best');
    best.append(medal(medalFor(data.best,data.level.optimal),'best-medal'));
    body.append(best);
  }
  if(localStorage.getItem('bt-neon.reveal-best')==='1') {
    body.append(el('p','note small',`Best possible ${data.level.optimal}`));
  }
  if(data.unlocked.length) {
    body.append(el('p','note small','A new picture awaits'));
    const b=action('', 'unlocked','unlocked');
    b.dataset.arg=data.unlocked[0].arg;
    b.append(pair(data.unlocked[0].level,44)); body.append(b);
  }
  const chart=el('div','histogram'); body.append(chart);
  function hist(counts,label) {
    chart.replaceChildren();
    const rows=Object.entries(counts).map(([n,v])=>[+n,+v])
      .filter(([n,v])=>Number.isFinite(n)&&v>0).sort((a,b)=>a[0]-b[0]);
    if(!rows.length) return;
    chart.append(el('p','hist-label',label));
    const bars=el('div','bars'), max=Math.max(...rows.map(r=>r[1]));
    for(const [n,v] of rows.slice(0,12)) {
      const col=el('div','hist-col'), bar=el('i');
      bar.style.height=`${Math.max(4,36*v/max)}px`;
      if(n===data.n) col.classList.add('mine');
      col.append(bar,el('span','',String(n))); bars.append(col);
    }
    chart.append(bars);
  }
  hist(localCounts(data.level.id),'Your runs');
  if (!submissions.has(data.receiptId)) {
    submissions.set(data.receiptId,submitSolve(data.level.id,data.steps));
  }
  submissions.get(data.receiptId).then(h => {
    if(h && h.total-(h.self?1:0)>=3) hist(h.counts,'Players’ best runs');
  });
  const actions=el('div','result-actions');
  actions.append(action('Share','share'),action('Retry','retry'));
  if(data.next) actions.append(action('Next','next'));
  const status=el('p','share-status'); status.setAttribute('role','status');
  body.append(actions,status); s.append(body,back());
  s.addEventListener('click',async e => {
    const b=e.target.closest('[data-action]'); if(!b) return;
    if(b.dataset.action==='retry') window.nav.replace('level',data.arg);
    if(b.dataset.action==='next') window.nav.replace('level',data.next);
    if(b.dataset.action==='unlocked') window.nav.replace('level',b.dataset.arg);
    if(b.dataset.action==='share') {
      const text=`Ball Twister · ${data.n} moves\n`
        + 'https://grigorysolomatov.github.io/pearl-mind/next/neon-game/';
      try {
        if(navigator.share) await navigator.share({text});
        else { await navigator.clipboard.writeText(text); status.textContent='Copied'; }
      } catch(e) { if(e.name!=='AbortError') status.textContent=text; }
    }
  });
  return s;
}