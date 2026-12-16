// 02 Gadget case: an open spy case; gadgets rest in lit foam cut-outs.
// Tap a cut-out to bring it to the detail strip below, then buy.
import { boot } from './lib/kit.js?v=shop1';

let sel = 'decoder';
boot({ bg: 'oval', bgDim: .28,
  build(k) {
    const { el } = k;
    const s = el('section', 'v02');
    const head = el('header', 'head'); head.dataset.i = 0;
    const ttl = el('div'); ttl.append(el('p', 't-label', 'Surface \u00b7 shop'),
      el('h1', 't-title', 'Gadget case'));
    const sh = k.shaft({ w: 62, h: 84 });
    head.append(ttl, k.wallet('big'), sh.el);
    const lid = el('div', 'lid'); lid.dataset.i = 1;
    lid.append(el('span', '', 'Single use \u00b7 undo is always free'));
    const box = el('div', 'case'); box.dataset.i = 2;
    for (const it of k.ITEMS) {
      const c = el('button', 'slot' + (it.id === sel ? ' on' : ''));
      c.dataset.pick = it.id; c.dataset.item = it.id;
      c.style.setProperty('--c', it.color); c.style.setProperty('--rgb', it.rgb);
      const cnt = k.owned(it, n => n ? '\u00d7' + n : '');
      cnt.classList.add('badge');
      c.append(k.icon(it.id, 58), el('span', 'nm', it.name), k.price(it), cnt);
      box.append(c);
    }
    const sn = el('div', 'slot empty'); sn.append(k.soon('Soon', 40)); box.append(sn);
    const it = k.item(sel);
    const det = el('div', 'detail'); det.dataset.i = 3;
    det.style.setProperty('--c', it.color); det.style.setProperty('--rgb', it.rgb);
    const top = el('div', 'dtop');
    const tx = el('div', 'dtx');
    const nm = el('div', 'dnm'); nm.append(el('span', '', it.name), k.tierDots(it));
    tx.append(nm, el('p', 'dl', it.line), k.owned(it));
    top.append(k.icon(it.id, 64), tx);
    const row = el('div', 'drow');
    row.append(k.need(it), k.buyBtn(it, 'Buy', 'btn primary'));
    row.querySelector('.btn').prepend(k.price(it));
    det.append(top, row);
    s.append(head, lid, box, det);
    s.onclick = e => { const p = e.target.closest('[data-pick]');
      if (p && p.dataset.pick !== sel) { sel = p.dataset.pick; k.rebuild(); } };
    return s;
  },
});
