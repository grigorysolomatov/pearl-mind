// 10 Tool belt: a compact bento of gadgets; a belt along the bottom holds
// what you carry, and purchases drop into it.
import { boot } from './lib/kit.js?v=shop1';

boot({ bg: 'oval', bgDim: .28,
  build(k) {
    const { el } = k;
    const s = el('section', 'v10');
    const head = el('header', 'head'); head.dataset.i = 0;
    const ttl = el('div'); ttl.append(el('h1', 't-title', 'Kit up'),
      el('p', 't-small', 'Surface shop'));
    head.append(k.shaft({ w: 56, h: 74 }).el, ttl, k.wallet('big'));
    const grid = el('div', 'bento'); grid.dataset.i = 1;
    k.ITEMS.forEach((it, i) => {
      const c = el('div', 'tile t' + i); c.dataset.item = it.id;
      c.style.setProperty('--c', it.color); c.style.setProperty('--rgb', it.rgb);
      const top = el('div', 'tt'); top.append(k.icon(it.id, i === 2 ? 58 : 46), k.tierDots(it));
      c.append(top, el('span', 'nm', it.name), el('span', 'lab', it.label),
        k.need(it));
      const b = k.buyBtn(it, '', 'btn'); b.append(k.price(it));
      c.append(b); grid.append(c);
    });
    const sn = el('div', 'tile soon'); sn.append(k.soon('Soon', 40)); grid.append(sn);
    const belt = el('div', 'belt'); belt.dataset.i = 2;
    belt.append(el('span', 't-label', 'On your belt'), k.invStrip(34, 'inv'));
    s.append(head, grid, belt);
    return s;
  },
});
