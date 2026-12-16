// 06 One gadget at a time: big cards side by side (swipe or tap the
// dots), one solver per screen, a very large buy button.
import { boot } from './lib/kit.js?v=shop1';

boot({ bg: 'oval', bgDim: .3,
  build(k) {
    const { el } = k;
    const s = el('section', 'v06');
    const head = el('header', 'head'); head.dataset.i = 0;
    const sh = k.shaft({ w: 52, h: 70 });
    const ttl = el('div'); ttl.append(el('p', 't-label', 'Surface shop'),
      k.wallet('big'));
    head.append(ttl, k.invStrip(24), sh.el);
    const strip = el('div', 'cards scroll'); strip.dataset.i = 1;
    const dots = el('div', 'dots'); dots.dataset.i = 2;
    const all = [...k.ITEMS, null];
    all.forEach((it, i) => {
      const c = el('div', 'card');
      if (!it) { c.classList.add('soonc'); c.append(k.soon('More gear is on its way', 80));
        strip.append(c);
      } else {
        c.dataset.item = it.id;
        c.style.setProperty('--c', it.color); c.style.setProperty('--rgb', it.rgb);
        const big = el('div', 'bigico'); big.append(k.icon(it.id, 120));
        c.append(big, el('h2', '', it.name), k.tierDots(it),
          el('p', 'lab', it.label), el('p', 'line', it.line), k.owned(it),
          k.need(it));
        const b = k.buyBtn(it, '', 'btn primary'); b.append('Buy \u00b7 ', k.price(it));
        c.append(b); strip.append(c);
      }
      const d = el('button', 'dot'); d.dataset.pick = it ? it.id : 'soon';
      d.setAttribute('aria-label', it ? it.name : 'soon');
      d.style.setProperty('--c', it ? it.color : '#6f8591'); dots.append(d);
    });
    const sync = () => { const i = Math.round(strip.scrollLeft / strip.clientWidth);
      [...dots.children].forEach((d, j) => d.classList.toggle('on', i === j)); };
    strip.addEventListener('scroll', sync, { passive: true });
    requestAnimationFrame(() => { strip.scrollLeft = strip.clientWidth; sync(); });
    dots.onclick = e => { const d = e.target.closest('.dot'); if (!d) return;
      const i = [...dots.children].indexOf(d);
      strip.scrollTo({ left: i * strip.clientWidth, behavior: 'smooth' }); };
    s.append(head, strip, dots);
    return s;
  },
});
