// 03 Tier dial: one big safe dial. Its three stops are the solver tiers;
// turning it (tap a stop) swings the pointer, the centre shows the price.
import { boot } from './lib/kit.js?v=shop1';

let sel = 'pick', ang = -90;
const STOP = { pick: -150, decoder: -90, ghost: -30 };
boot({ bg: 'oval', bgDim: .3,
  build(k) {
    const { el } = k;
    const s = el('section', 'v03');
    const head = el('header', 'head'); head.dataset.i = 0;
    const sh = k.shaft({ w: 58, h: 80 });
    const ttl = el('div', 'ttl');
    ttl.append(el('h1', 't-title', 'Safecracker'), el('p', 't-small', 'Surface shop'));
    head.append(sh.el, ttl, k.wallet('big'));
    const dial = el('div', 'dial'); dial.dataset.i = 1;
    const ring = el('div', 'ring');
    const ptr = el('div', 'ptr'); ptr.style.transform = `rotate(${ang}deg)`;
    const it = k.item(sel);
    dial.style.setProperty('--c', it.color); dial.style.setProperty('--rgb', it.rgb);
    const mid = el('div', 'mid'); mid.dataset.item = it.id;
    mid.append(k.icon(it.id, 54), el('span', 'nm', it.name), k.price(it),
      k.owned(it));
    for (const x of k.ITEMS) {
      const b = el('button', 'stop' + (x.id === sel ? ' on' : ''));
      b.dataset.pick = x.id; b.style.setProperty('--a', STOP[x.id] + 'deg');
      b.style.setProperty('--c', x.color); b.style.setProperty('--rgb', x.rgb);
      const lab = el('span', 'sl');
      lab.append(k.tierDots(x), el('span', '', Number.isFinite(x.moves)
        ? x.moves + (x.moves === 1 ? ' move' : ' moves') : 'all'));
      b.append(lab); dial.append(b);
    }
    dial.append(ring, ptr, mid);
    const foot = el('div', 'foot'); foot.dataset.i = 2;
    foot.append(el('p', 'line', it.line), k.need(it),
      k.buyBtn(it, `Buy ${it.name}`, 'btn primary'));
    const inv = el('div', 'bottom'); inv.dataset.i = 3;
    inv.append(k.invStrip(26), k.soon('More tools soon', 30));
    s.append(head, dial, foot, inv);
    s.onclick = e => { const p = e.target.closest('[data-pick]');
      if (!p || p.dataset.pick === sel) return;
      const from = ang; sel = p.dataset.pick; ang = STOP[sel];
      k.rebuild();
      document.querySelector('.v03 .ptr').animate([{ transform: `rotate(${from}deg)` },
        { transform: `rotate(${ang}deg)` }], { duration: 420,
        easing: 'cubic-bezier(.5,0,.2,1)' }); };
    return s;
  },
});
