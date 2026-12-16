// 09 Drop-down from the map: the elevator map stays behind (dimmed); the
// shop slides down from the surface as one frosted panel.
import { boot } from './lib/kit.js?v=shop1';

let sh = null;
boot({ bg: 'dim', bgDim: .35,
  build(k) {
    const { el } = k;
    const s = el('section', 'v09');
    const H = innerHeight - (document.querySelector('.demo') ? 32 : 0);
    sh = k.shaft({ w: innerWidth, h: H, inset: false, top: 64 });
    sh.el.classList.add('map');
    const pane = el('div', 'pane');
    const head = el('div', 'ph');
    head.append(el('h1', 't-title', 'Surface shop'), k.wallet('big'));
    pane.append(head);
    for (const it of k.ITEMS) {
      const r = el('div', 'r'); r.dataset.item = it.id;
      r.style.setProperty('--c', it.color); r.style.setProperty('--rgb', it.rgb);
      const tx = el('div', 'tx');
      const a = el('div', 'a'); a.append(el('span', 'nm', it.name), k.tierDots(it));
      tx.append(a, el('span', 'lab', it.label), k.owned(it), k.need(it));
      const b = k.buyBtn(it, '', 'btn'); b.append(k.price(it));
      r.append(k.icon(it.id, 44), tx, b); pane.append(r);
    }
    pane.append(k.soon('Something new soon', 32));
    const close = el('button', 'btn plain close', 'Back down');
    pane.append(close);
    close.onclick = () => drop(true);
    s.append(sh.el, pane);
    return s;
  },
  async intro() {
    const p = document.querySelector('.v09 .pane');
    p.style.transform = 'translateY(-105%)'; sh.draw(0);
    await sh.ride(1500);
    drop(false);
  },
});
function drop(up) {
  const p = document.querySelector('.v09 .pane');
  const a = p.animate([{ transform: up ? 'none' : 'translateY(-105%)' },
    { transform: up ? 'translateY(-105%)' : 'none' }], { duration: 520,
    easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'forwards' });
  a.finished.then(() => { a.commitStyles(); a.cancel();
    if (up) setTimeout(() => drop(false), 900); });
}
