// 07 Ledger: the wallet is a running ledger of what each vault paid and
// what you bought; the shop list sits underneath.
import { boot } from './lib/kit.js?v=shop1';

const LOG = [
  { t: 'B7 cleared', m: 'gold', v: 400 },
  { t: 'Tumbler pick', v: -100 },
  { t: 'B6 cleared', m: 'diamond', v: 600 },
];
let k0 = null;
function entries(k) {
  const { el } = k;
  const box = el('div', 'log');
  for (const e of LOG.slice(0, 3)) {
    const r = el('div', 'le' + (e.v < 0 ? ' out' : ''));
    const l = el('span', 'lt');
    if (e.m) { const m = el('img', 'lm'); m.src = `medals/coin-${e.m}.webp`; m.alt = e.m; l.append(m); }
    else l.append(k.icon(k.ITEMS.find(i => i.name === e.t)?.id || 'pick', 20));
    l.append(e.t);
    r.append(l, el('b', '', (e.v > 0 ? '+' : '\u2212') + k.fmt(Math.abs(e.v))));
    box.append(r);
  }
  return box;
}
function relog() {
  const old = document.querySelector('.v07 .log'); if (!old || !k0) return;
  const n = entries(k0); old.replaceWith(n);
  n.firstChild.animate([{ opacity: 0, transform: 'translateY(-8px)' },
    { opacity: 1, transform: 'none' }], { duration: 380, easing: 'ease-out' });
}
let floor = 8;
boot({ bg: 'none',
  onPay(m, v) { LOG.unshift({ t: `B${floor++} cleared`, m, v }); relog(); },
  onBuy(it) { LOG.unshift({ t: it.name, v: -it.price }); relog(); },
  build(k) {
    k0 = k; const { el } = k;
    const s = el('section', 'v07');
    const book = el('div', 'book'); book.dataset.i = 0;
    const top = el('div', 'btop');
    const w = el('div', 'wv'); w.append(el('p', 't-label', 'Balance'), k.wallet('big'));
    w.querySelector('.wallet').dataset.coinTarget = '';
    top.append(w, k.shaft({ w: 64, h: 82 }).el);
    book.append(top, entries(k));
    const list = el('div', 'list'); list.dataset.i = 1;
    list.append(el('p', 't-label', 'Surface shop \u00b7 single use'));
    for (const it of k.ITEMS) {
      const r = el('div', 'it'); r.dataset.item = it.id;
      r.style.setProperty('--c', it.color); r.style.setProperty('--rgb', it.rgb);
      const tx = el('div', 'tx');
      tx.append(el('span', 'nm', it.name), el('span', 'lab', it.label),
        k.owned(it, n => n ? `${n} in your bag` : 'none in your bag'));
      const rt = el('div', 'rt'); rt.append(k.price(it), k.buyBtn(it), k.need(it));
      r.append(k.icon(it.id, 40), tx, rt); list.append(r);
    }
    list.append(k.soon('New lines coming', 32));
    s.append(el('h1', 't-title', 'Accounts'), book, list);
    return s;
  },
});
