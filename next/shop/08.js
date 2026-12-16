// 08 Neon shelf: each gadget is a neon sign on a dark wall with a price
// tag hanging under it; the tag is the buy button.
import { boot } from './lib/kit.js?v=shop1';

boot({ bg: 'none',
  build(k) {
    const { el } = k;
    const s = el('section', 'v08');
    const head = el('header', 'head'); head.dataset.i = 0;
    const sign = el('h1', 't-title', 'OPEN');
    const ttl = el('div'); ttl.append(sign, el('p', 't-small', 'Surface shop'));
    head.append(ttl, k.wallet('big'), k.shaft({ w: 58, h: 76 }).el);
    const wall = el('div', 'wall'); wall.dataset.i = 1;
    k.ITEMS.forEach((it, i) => {
      const c = el('div', 'sign'); c.dataset.item = it.id;
      c.style.setProperty('--c', it.color); c.style.setProperty('--rgb', it.rgb);
      c.style.setProperty('--tilt', [-2, 1.5, -1][i] + 'deg');
      const plate = el('div', 'plate');
      plate.append(k.icon(it.id, 50), el('span', 'nm', it.name));
      const tag = k.buyBtn(it, '', 'tag');
      tag.append(k.price(it), el('span', 'tl', it.label));
      const on = k.owned(it, n => n ? `\u00d7${n} owned` : '');
      c.append(plate, el('i', 'string'), tag, on, k.need(it));
      wall.append(c);
    });
    const sn = el('div', 'sign soon'); sn.append(k.soon('Soon', 44)); wall.append(sn);
    const note = el('p', 't-small note', 'Tap a tag to buy. Undo is always free.');
    note.dataset.i = 2;
    s.append(head, wall, note);
    return s;
  },
});
