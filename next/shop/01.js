// 01 Surface kiosk: the car rides up the shaft (depth counter), then the
// kiosk opens: wallet at the top, three solver cards, one vague slot.
import { boot } from './lib/kit.js?v=shop1';

let ride = null;
boot({ bg: 'oval', bgDim: .3,
  build(k) {
    const { el } = k;
    const s = el('section', 'v01');
    const top = el('header', 'top');
    ride = k.shaft({ w: 353, h: 150, inset: false, label: true });
    ride.el.classList.add('ride');
    const head = el('div', 'head');
    const ttl = el('div', 'ttl');
    ttl.append(el('h1', 't-title', 'Surface shop'),
      el('p', 't-small', 'Gadgets for the next vault'));
    head.append(ttl, k.wallet('big'));
    top.append(ride.el, head);
    const list = el('div', 'list');
    for (const it of k.ITEMS) {
      const c = el('div', 'card'); c.dataset.item = it.id;
      c.style.setProperty('--c', it.color); c.style.setProperty('--rgb', it.rgb);
      const info = el('div', 'info');
      const nm = el('div', 'nm'); nm.append(el('span', '', it.name), k.tierDots(it));
      info.append(nm, el('span', 'lab', it.label), k.owned(it), k.need(it));
      const side = el('div', 'side');
      side.append(k.price(it), k.buyBtn(it));
      c.append(k.icon(it.id, 52), info, side);
      list.append(c);
    }
    list.append(k.soon('More gear soon'));
    s.append(top, list);
    return s;
  },
  async intro(k) {
    if (!ride) return;
    const h = document.querySelector('.v01 .head'),
      l = document.querySelector('.v01 .list');
    for (const n of [h, l]) n.style.opacity = 0;
    ride.draw(0);
    await ride.ride(1700);
    [h, l].forEach((n, i) => n.animate([{ opacity: 0, transform: 'translateY(12px)' },
      { opacity: 1, transform: 'none' }], { duration: 420, delay: i * 120,
      easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'forwards' })
      .finished.then(() => { n.style.opacity = 1; }));
  },
});
