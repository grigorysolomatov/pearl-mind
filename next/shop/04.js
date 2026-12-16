// 04 Top of the shaft: the map's own elevator shaft runs down the right
// edge; the car is parked at the top floor, which is the shop. The floors
// you have reached sit below it; the shelves fill the left.
import { boot } from './lib/kit.js?v=shop1';

let sh = null;
boot({ bg: 'none',
  build(k) {
    const { el } = k;
    const s = el('section', 'v04');
    const col = el('div', 'col');
    const head = el('header', 'head'); head.dataset.i = 0;
    head.append(el('p', 't-label', 'Floor 0 \u00b7 surface'),
      el('h1', 't-title', 'Supply room'), k.wallet('big'));
    col.append(head);
    k.ITEMS.forEach((it, i) => {
      const c = el('div', 'shelf'); c.dataset.item = it.id; c.dataset.i = i + 1;
      c.style.setProperty('--c', it.color); c.style.setProperty('--rgb', it.rgb);
      const r1 = el('div', 'r1');
      const tx = el('div', 'tx');
      tx.append(el('span', 'nm', it.name), el('span', 'lab', it.label));
      r1.append(k.icon(it.id, 46), tx);
      const r2 = el('div', 'r2');
      r2.append(k.owned(it), k.buyBtn(it));
      r2.querySelector('.btn').prepend(k.price(it));
      c.append(r1, k.need(it), r2);
      col.append(c);
    });
    const sn = k.soon('Soon: more gear', 36); sn.dataset.i = 4; col.append(sn);
    const sideW = 96, h = innerHeight - (document.querySelector('.demo') ? 32 : 0);
    sh = k.shaft({ w: sideW, h: Math.max(400, h - 16), inset: true, top: 120,
      depth: k.state.depth });
    sh.el.classList.add('side');
    s.append(col, sh.el);
    return s;
  },
  async intro() {
    const c = document.querySelector('.v04 .col');
    c.style.opacity = 0; await sh.ride(1500);
    c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, fill: 'forwards' })
      .finished.then(() => { c.style.opacity = 1; });
  },
});
