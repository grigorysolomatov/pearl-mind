// The shop screen (design/shop/01 without its header picture): wallet at
// the top, three solver cards, one vague slot. Reached from the top stop
// of the lift; buying goes through a confirm sheet.
import { el, back } from './visuals.js?v=neon23';
import { ITEMS, SHOP_NAME, SHOP_LINE, load, buy, item } from
  './economy.js?v=neon23';
import { csfx } from './coinsfx.js?v=neon23';

export const fmt = (n) => Math.round(n).toLocaleString('en-US');

// neon tube icons (still), shared with the in-level gadget buttons
const ICONS = {
  pick: '<path d="M14 50L38 26"/><path d="M38 26l5-9 6 4"/>'
    + '<circle cx="14" cy="50" r="5.5"/>'
    + '<circle class="lt" cx="49" cy="21" r="3.6"/>',
  decoder: '<rect x="10" y="15" width="44" height="34" rx="10"/>'
    + '<circle class="lt" cx="22" cy="27" r="3.6"/>'
    + '<circle class="lt" cx="32" cy="27" r="3.6"/>'
    + '<circle class="lt" cx="42" cy="27" r="3.6"/><path d="M24 40h16"/>',
  ghost: '<circle cx="20" cy="32" r="10"/>'
    + '<circle class="lt" cx="20" cy="32" r="3.4"/>'
    + '<path d="M30 32h24"/><circle class="lt" cx="44" cy="41" r="3.4"/>'
    + '<circle class="lt" cx="53" cy="41" r="3.4"/>',
  soon: '<rect x="12" y="14" width="40" height="36" rx="11" '
    + 'stroke-dasharray="5 6"/><path d="M27 27c0-6 10-6 10 0 0 4-5 4-5 8"/>'
    + '<circle class="lt" cx="32" cy="42" r="2.4"/>',
};
export function icon(id, size = 56) {
  const s = el('span', 'ico'), it = item(id);
  s.style.setProperty('--c', it ? it.color : '#6f8591');
  s.style.setProperty('--rgb', it ? it.rgb : '111,133,145');
  s.style.width = s.style.height = size + 'px';
  s.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${ICONS[id]}`
    + '</svg>';
  return s;
}
function tierDots(it) {
  const s = el('span', 'tier'); s.style.setProperty('--c', it.color);
  const n = Number.isFinite(it.moves) ? it.moves : 7;
  for (let i = 0; i < n; i++) s.append(el('i'));
  if (!Number.isFinite(it.moves)) s.classList.add('all');
  return s;
}
export function walletEl(value) {
  const w = el('span', 'wallet');
  const b = el('b', '', fmt(value)); b.dataset.wallet = '';
  w.append(el('i', 'coin'), b); return w;
}
// count a wallet number from `from` to `to` (ease-out cubic)
export function tickTo(node, from, to, ms = 700) {
  const t0 = performance.now();
  const f = (now) => {
    const u = Math.min(1, (now - t0) / ms);
    node.textContent = fmt(from + (to - from) * (1 - (1 - u) ** 3));
    if (u < 1 && node.isConnected) requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
}
const bump = (n) => n?.animate([{ transform: 'scale(1)' },
  { transform: 'scale(1.07)' }, { transform: 'scale(1)' }],
{ duration: 240, easing: 'ease-out' });

export function buildShop() {
  const s = el('section', 'screen shop'); s.dataset.screen = 'shop';
  const wrap = el('div', 'v01');
  const head = el('header', 'head');
  const ttl = el('div', 'ttl');
  ttl.append(el('h1', 't-title', SHOP_NAME), el('p', 't-small', SHOP_LINE));
  const W = walletEl(load().coins); W.classList.add('big');
  head.append(ttl, W);
  const list = el('div', 'list');
  const cards = {};
  for (const it of ITEMS) {
    const c = el('div', 'card'); c.dataset.item = it.id; cards[it.id] = c;
    c.style.setProperty('--c', it.color); c.style.setProperty('--rgb', it.rgb);
    const info = el('div', 'info');
    const nm = el('div', 'nm'); nm.append(el('span', '', it.name), tierDots(it));
    const own = el('span', 'owned-count'); own.dataset.owned = it.id;
    const need = el('span', 'need'); need.dataset.need = it.id;
    info.append(nm, el('span', 'lab', it.label), own, need);
    const side = el('div', 'side');
    const pr = el('span', 'price'); pr.append(el('i', 'coin'),
      el('b', '', fmt(it.price)));
    const b = el('button', 'item btn', 'Buy'); b.dataset.buy = it.id;
    b.setAttribute('aria-label', `Buy ${it.name}`);
    side.append(pr, b);
    c.append(icon(it.id, 52), info, side);
    list.append(c);
  }
  const soon = el('div', 'soon-slot');
  soon.append(icon('soon', 48), el('span', '', 'More gear soon'));
  list.append(soon);
  wrap.append(head, list);
  s.append(wrap, back());

  const wb = W.querySelector('b');
  function render() {
    const w = load();
    for (const it of ITEMS) {
      const n = w.inv[it.id] || 0, can = w.coins >= it.price;
      const c = cards[it.id];
      c.querySelector('[data-owned]').textContent = n ? `\u00d7${n} owned`
        : 'none yet';
      c.querySelector('[data-need]').textContent = can ? ''
        : `Need ${fmt(it.price - w.coins)} more`;
      c.classList.toggle('cant', !can); c.classList.toggle('owned', n > 0);
      c.querySelector('[data-buy]').dataset.afford = can ? '1' : '0';
    }
  }
  render();

  let sheet = null, toastEl = null;
  function toast(a, b) {
    toastEl?.remove();
    const t = el('div', 'shoptoast'); t.append(el('b', '', a));
    if (b) t.append(el('span', '', b));
    s.append(t); toastEl = t;
    t.animate([{ opacity: 0, transform: 'translate(-50%, 8px)' },
      { opacity: 1, transform: 'translate(-50%, 0)' }],
    { duration: 260, fill: 'both', easing: 'ease-out' });
    setTimeout(() => t.animate([{ opacity: 1 }, { opacity: 0 }],
      { duration: 400, fill: 'forwards' }).finished.then(() => t.remove()),
    2200);
  }
  function closeSheet() {
    if (!sheet) return;
    const w = sheet; sheet = null;
    w.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200,
      fill: 'forwards' }).finished.then(() => w.remove());
  }
  function openSheet(it) {
    const coins = load().coins;
    const wrapS = el('div', 'sheet-wrap');
    const sh = el('div', 'sheet');
    sh.style.setProperty('--c', it.color); sh.style.setProperty('--rgb', it.rgb);
    const hd = el('div', 'head'), ht = el('div');
    ht.append(el('h2', '', it.name), el('p', 'sub', it.label));
    hd.append(icon(it.id, 64), ht);
    const rows = el('div', 'rows');
    for (const [l, v] of [['Price', it.price], ['Left after', coins - it.price]]) {
      const r = el('div', 'row'), p = el('span', 'price');
      p.append(el('i', 'coin'), el('b', '', fmt(v)));
      r.append(el('span', '', l), p); rows.append(r);
    }
    const acts = el('div', 'acts');
    const yes = el('button', 'btn primary', `Buy ${it.name}`);
    yes.dataset.confirm = '';
    const no = el('button', 'btn plain', 'Not now'); no.dataset.cancel = '';
    acts.append(yes, no);
    sh.append(hd, el('p', 'line', it.line), rows, acts);
    wrapS.append(sh); s.append(wrapS); sheet = wrapS;
    wrapS.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, fill: 'both' });
    sh.animate([{ transform: 'translateY(40px)', opacity: .2 },
      { transform: 'none', opacity: 1 }],
    { duration: 300, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'both' });
    wrapS.addEventListener('click', (e) => {
      if (e.target.closest('[data-confirm]')) confirm(it);
      else if (e.target.closest('[data-cancel]') || e.target === wrapS) {
        closeSheet();
      }
    });
  }
  function confirm(it) {
    const before = load().coins;
    closeSheet();
    if (!buy(it.id)) { render(); return; }
    csfx.buy();
    tickTo(wb, before, load().coins, 750);
    render(); bump(cards[it.id]);
  }
  s.addEventListener('click', (e) => {
    const b = e.target.closest('[data-buy]'); if (!b || sheet) return;
    const it = item(b.dataset.buy), coins = load().coins;
    if (coins < it.price) {
      csfx.deny();
      cards[it.id].animate([{ boxShadow: '0 0 0 0 rgba(255,190,60,0)' },
        { boxShadow: '0 0 0 3px rgba(255,190,60,.45)' },
        { boxShadow: '0 0 0 0 rgba(255,190,60,0)' }], { duration: 900 });
      toast(`Not enough coins \u00b7 ${fmt(it.price - coins)} more`,
        'Clear a vault to earn');
      return;
    }
    csfx.tap(); openSheet(it);
  });
  window.shopScreen = { render, coins: () => load().coins,
    sheetOpen: () => !!sheet };
  return s;
}
