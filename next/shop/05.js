// 05 Street booth: a wide surface scene (sky, the shop booth, the ground
// line, the shaft dropping to your deepest floor) over a counter list.
import { boot } from './lib/kit.js?v=shop1';

let sh = null;
boot({ bg: 'none',
  build(k) {
    const { el } = k;
    const s = el('section', 'v05');
    sh = k.shaft({ w: Math.min(innerWidth, 430), h: 250, inset: false, top: 120 });
    sh.el.classList.add('scene'); sh.el.dataset.i = 0;
    const wl = el('div', 'wl'); wl.dataset.i = 0;
    wl.append(el('span', 't-label', 'Wallet'), k.wallet('big'));
    const ctr = el('div', 'counter'); ctr.dataset.i = 1;
    ctr.append(el('p', 't-label', 'On the counter'));
    for (const it of k.ITEMS) {
      const r = el('div', 'rowi'); r.dataset.item = it.id;
      r.style.setProperty('--c', it.color); r.style.setProperty('--rgb', it.rgb);
      const tx = el('div', 'tx');
      const a = el('div', 'a'); a.append(el('span', 'nm', it.name), k.owned(it, n => n ? '\u00d7' + n : ''));
      tx.append(a, el('span', 'lab', it.label), k.need(it));
      const b = k.buyBtn(it, '', 'btn'); b.append(k.price(it));
      r.append(k.icon(it.id, 44), tx, b);
      ctr.append(r);
    }
    ctr.append(k.soon('Shelf restocking soon', 34));
    s.append(sh.el, wl, ctr);
    return s;
  },
  async intro() {
    const n = document.querySelectorAll('.v05 .counter, .v05 .wl');
    n.forEach(x => x.style.opacity = 0);
    await sh.ride(1600);
    n.forEach(x => x.animate([{ opacity: 0, transform: 'translateY(10px)' },
      { opacity: 1, transform: 'none' }], { duration: 400, fill: 'forwards' })
      .finished.then(() => { x.style.opacity = 1; }));
  },
});
