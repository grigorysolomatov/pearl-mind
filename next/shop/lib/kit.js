// Shop mockups: shared scaffold (economy, state, buy flow, coin-in,
// elevator shaft, demo bar, QA hooks). Contract: design/shop/README.md.
//
// A version is NN.html (own <style>) + NN.js:
//   import { boot } from './lib/kit.js?v=shop1';
//   boot({ bg, bgDim, sheet, build(k) })   build returns the screen element
// Markup hooks the kit keeps live (no version code needed):
//   [data-wallet]        balance text (ticks on pay / buy)
//   [data-coin-target]   where paid coins fly to (else first [data-wallet])
//   [data-buy="id"]      buy button: tap -> confirm sheet or 'not enough'
//   [data-item="id"]     item card: class .cant while unaffordable,
//                        .owned while you hold at least one, .bump briefly
//   [data-owned="id"]    owned count;  [data-need="id"] 'Need N more'
//   [data-price="id"]    price text;   [data-inv] bought gadgets fly here
//   [data-icon="id"]     where a purchase flight starts (else the card)
import { el } from './visuals.js';
import { sfx } from './sfx.js?v=shop1';
export { el, sfx };

const QS = new URLSearchParams(location.search);
export const TILE = QS.get('tile') === '1';
export const CLEAN = TILE || QS.get('clean') === '1';

// Placeholder economy (x10 numbers: you should feel rich).
export const ITEMS = [
  { id: 'pick', name: 'Tumbler pick', moves: 1, label: '1 perfect move',
    line: 'Shows one move toward the open vault.', price: 100,
    rgb: '47,230,255', color: '#7ff1ff' },
  { id: 'decoder', name: 'Decoder', moves: 3, label: '3 perfect moves',
    line: 'Plays the next three moves for you.', price: 250,
    rgb: '255,79,216', color: '#ff9ee8' },
  { id: 'ghost', name: 'Ghost key', moves: Infinity, label: 'Opens the vault',
    line: 'Finishes the vault from wherever you are.', price: 600,
    rgb: '255,190,60', color: '#ffd77a' },
];
export const item = id => ITEMS.find(i => i.id === id);
// Pay per clear by medal (placeholder).
export const PAY = { bronze: 150, silver: 250, gold: 400, diamond: 600 };
export const MEDALS = ['bronze', 'silver', 'gold', 'diamond'];
export const PRESETS = {
  rich: { coins: 1240, inv: { pick: 2, decoder: 0, ghost: 0 }, depth: 7 },
  broke: { coins: 60, inv: { pick: 0, decoder: 0, ghost: 0 }, depth: 3 },
};
export const fmt = n => Math.round(n).toLocaleString('en-US');

const S = { coins: 0, shown: 0, inv: {}, depth: 7 };
export const state = S;

// ---------- icons (neon tube SVG, still) ----------
const ICONS = {
  pick: '<path d="M14 50L38 26"/><path d="M38 26l5-9 6 4"/>'
    + '<circle cx="14" cy="50" r="5.5"/><circle class="lt" cx="49" cy="21" r="3.6"/>',
  decoder: '<rect x="10" y="15" width="44" height="34" rx="10"/>'
    + '<circle class="lt" cx="22" cy="27" r="3.6"/><circle class="lt" cx="32" cy="27" r="3.6"/>'
    + '<circle class="lt" cx="42" cy="27" r="3.6"/><path d="M24 40h16"/>',
  ghost: '<circle cx="20" cy="32" r="10"/><circle class="lt" cx="20" cy="32" r="3.4"/>'
    + '<path d="M30 32h24"/><circle class="lt" cx="44" cy="41" r="3.4"/>'
    + '<circle class="lt" cx="53" cy="41" r="3.4"/>',
  soon: '<rect x="12" y="14" width="40" height="36" rx="11" stroke-dasharray="5 6"/>'
    + '<path d="M27 27c0-6 10-6 10 0 0 4-5 4-5 8"/><circle class="lt" cx="32" cy="42" r="2.4"/>',
};
export function icon(id, size = 56, cls = '') {
  const s = el('span', 'ico ' + cls);
  const it = item(id);
  s.style.setProperty('--c', it ? it.color : '#6f8591');
  s.style.setProperty('--rgb', it ? it.rgb : '111,133,145');
  s.style.width = s.style.height = size + 'px';
  s.innerHTML = `<svg viewBox="0 0 64 64" aria-hidden="true">${ICONS[id]}</svg>`;
  return s;
}
// Tier lights: 1, 3 or a full ring for 'whole vault'.
export function tierDots(it, cls = '') {
  const s = el('span', 'tier ' + cls);
  s.style.setProperty('--c', it.color);
  const n = Number.isFinite(it.moves) ? it.moves : 7;
  for (let i = 0; i < n; i++) s.append(el('i'));
  if (!Number.isFinite(it.moves)) s.classList.add('all');
  return s;
}
// Small CSS coin (amber neon disc) used next to numbers.
export const coin = (cls = '') => el('i', 'coin ' + cls);
export function wallet(cls = '') {
  const w = el('span', 'wallet ' + cls);
  const b = el('b', '', fmt(S.shown)); b.dataset.wallet = '';
  w.append(coin(), b); return w;
}
export function price(it, cls = '') {
  const p = el('span', 'price ' + cls);
  const b = el('b', '', fmt(it.price)); b.dataset.price = it.id;
  p.append(coin(), b); return p;
}
export function owned(it, fmtFn = n => n ? `\u00d7${n} owned` : 'none yet',
  cls = '') {
  const o = el('span', 'owned-count ' + cls); o.dataset.owned = it.id;
  o.fmt = fmtFn; o.textContent = fmtFn(S.inv[it.id] || 0); return o;
}
export function need(it, cls = '') {
  const n = el('span', 'need ' + cls); n.dataset.need = it.id; return n;
}
export function buyBtn(it, label = 'Buy', cls = 'btn') {
  const b = el('button', cls, label); b.dataset.buy = it.id; return b;
}
// Inventory strip: each solver's icon + owned count; purchases fly here.
export function invStrip(size = 30, cls = 'inv') {
  const s = el('div', cls); s.dataset.inv = '';
  for (const it of ITEMS) {
    const c = el('span', 'inv-i'); c.dataset.item = it.id;
    c.append(icon(it.id, size), owned(it, n => '\u00d7' + n));
    s.append(c);
  }
  return s;
}
// A 'coming soon' slot, kept vague.
export function soon(text = 'More gear soon', size = 48, cls = 'soon-slot') {
  const s = el('div', cls); s.append(icon('soon', size), el('span', '', text));
  return s;
}

// ---------- shaft (canvas): shop on the surface, floors below ----------
// shaft({w, h, depth, inset}) -> { el, ride(ms) -> Promise, draw(u) }
// u = 0: car at the deepest cleared floor; u = 1: car at the shop.
export function shaft({ w = 96, h = 160, depth = S.depth, inset = true,
  label = true, top: topIn = null } = {}) {
  const cv = el('canvas', 'shaft' + (inset ? ' inset' : ''));
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  cv.style.width = w + 'px'; cv.style.height = h + 'px';
  const g = cv.getContext('2d');
  const top = topIn ?? (inset ? h * .3 : Math.max(52, h * .34));
  const sx = w - (inset ? 18 : 30);
  const step = Math.min((h - top - 14) / (depth + .6),
    inset ? Math.max(17, h / 14) : 60);
  const fy = i => top + (i - .35) * step;  // floor i (1-based) centre
  const ch = inset ? 11 : 24, cw = inset ? 9 : 17;
  function draw(u) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
    g.save(); g.beginPath(); g.roundRect(0, 0, w, h, 12); g.clip();
    // surface sky: deep violet to dark teal, a few still neon stars
    const sky = g.createLinearGradient(0, 0, 0, top);
    sky.addColorStop(0, '#1b0b33'); sky.addColorStop(1, '#0b2a36');
    g.fillStyle = sky; g.fillRect(0, 0, w, top);
    g.fillStyle = '#05060a'; g.fillRect(0, top, w, h - top);
    const st = [[.08, .25], [.22, .12], [.4, .3], [.6, .1], [.16, .55]];
    for (const [a, b] of st) { g.fillStyle = 'rgba(220,253,255,.5)';
      g.beginPath(); g.arc(a * w, b * top, 1.1, 0, 7); g.fill(); }
    // shop booth on the ground line, just left of the shaft
    const bh = inset ? top * .46 : Math.min(36, top * .58);
    const bw = inset ? w * .52 : Math.min(140, w * .4);
    const bx = sx - cw / 2 - 8 - bw, by = top - bh;
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.fillStyle = 'rgba(255,79,216,.1)';
    g.beginPath(); g.roundRect(bx, by, bw, bh, 7); g.fill();
    tube(g, () => { g.beginPath(); g.roundRect(bx, by, bw, bh, 7); },
      '255,79,216', inset ? 1.6 : 2.4);
    g.font = `${inset ? 10 : Math.round(bh * .52)}px "Tilt Neon"`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ffe6fb'; g.shadowColor = '#ff4fd8'; g.shadowBlur = 6;
    g.fillText('SHOP', bx + bw / 2, by + bh / 2 + 1); g.shadowBlur = 0;
    // ground line (cyan tube)
    tube(g, () => { g.beginPath(); g.moveTo(4, top); g.lineTo(w - 4, top); },
      '47,230,255', inset ? 1.6 : 2.2);
    // shaft rails
    g.strokeStyle = 'rgba(120,230,255,.22)'; g.lineWidth = 1;
    for (const dx of [-cw / 2 - 2, cw / 2 + 2]) { g.beginPath();
      g.moveTo(sx + dx, top); g.lineTo(sx + dx, h); g.stroke(); }
    // floors: amber disc at the shaft + floor line; nothing below
    const lab = label && step >= (inset ? 12 : 15);
    for (let i = 1; i <= depth; i++) {
      const y = fy(i);
      g.strokeStyle = 'rgba(255,190,60,.25)'; g.lineWidth = 1.2;
      g.beginPath(); g.moveTo(inset ? 6 : (lab ? 44 : 16), y);
      g.lineTo(sx - cw / 2 - 6, y); g.stroke();
      g.fillStyle = 'rgba(255,214,140,.85)';
      g.beginPath(); g.arc(sx - cw / 2 - 6, y, inset ? 1.6 : 2.4, 0, 7); g.fill();
      if (lab && !inset) {
        g.font = '13px "Tilt Neon"'; g.textAlign = 'left';
        g.fillStyle = 'rgba(159,179,190,.75)'; g.fillText('B' + i, 14, y);
      }
    }
    // fade into the unknown below the deepest floor
    const y0 = fy(depth) + step * .3;
    const fd = g.createLinearGradient(0, y0, 0, Math.min(h, y0 + step * 1.5));
    fd.addColorStop(0, 'rgba(5,6,10,0)'); fd.addColorStop(1, 'rgba(5,6,10,1)');
    g.fillStyle = fd; g.fillRect(0, y0, w, h - y0);
    // car: rides from the deepest floor to the ground beside the booth
    const e = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
    const yTop = top - ch / 2 - 3;
    const cy = fy(depth) + (yTop - fy(depth)) * e;
    g.fillStyle = 'rgba(255,79,216,.22)';
    g.beginPath(); g.roundRect(sx - cw / 2, cy - ch / 2, cw, ch, 3); g.fill();
    tube(g, () => { g.beginPath(); g.roundRect(sx - cw / 2, cy - ch / 2, cw,
      ch, inset ? 3 : 5); }, '255,158,232', inset ? 1.4 : 2);
    if (!inset && e < 1) {
      const m = Math.round(depth * 20 * (1 - e));
      g.globalAlpha = Math.min(1, (cy - top) / (step * .8));
      if (g.globalAlpha > 0) {
        g.font = '16px "Tilt Neon"'; g.textAlign = 'right';
        g.fillStyle = '#dcfdff'; g.shadowColor = '#2fe6ff'; g.shadowBlur = 5;
        g.fillText(`\u2212${m} m`, sx - cw / 2 - 14, cy - step * .5);
        g.shadowBlur = 0;
      }
      g.globalAlpha = 1;
    }
    g.restore();
  }
  const u0 = CLEAN && !TILE ? 1 : 0;  // stills: car parked at the shop
  draw(u0);
  const api = { el: cv, draw, u: u0, ride(ms = 1800, from = 0) {
    sfx.ride(ms / 1000);
    return new Promise(res => {
      const t0 = performance.now();
      const f = now => { const v = Math.min(1, from + (now - t0) / ms);
        api.u = v; draw(v); if (v < 1) requestAnimationFrame(f); else res(); };
      requestAnimationFrame(f);
    });
  } };
  return api;
}
// soft neon tube: wide faint stroke, then the bright core
export function tube(g, path, rgb, wd = 2) {
  path(); g.strokeStyle = `rgba(${rgb},.22)`; g.lineWidth = wd * 3.2; g.stroke();
  path(); g.strokeStyle = `rgba(${rgb},.95)`; g.lineWidth = wd; g.stroke();
  path(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = wd * .35;
  g.stroke();
}

// ---------- coin flight overlay (one canvas, idle when empty) ----------
let fx, fg, parts = [], loop = 0;
const coinSprite = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,246,220,1)'); r.addColorStop(.28, 'rgba(255,214,120,1)');
  r.addColorStop(.36, 'rgba(255,170,50,.9)'); r.addColorStop(.42, 'rgba(255,150,40,.35)');
  r.addColorStop(1, 'rgba(255,140,30,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = 'rgba(150,80,10,.55)'; g.lineWidth = 1.6;
  g.beginPath(); g.arc(32, 32, 7.2, 0, 7); g.stroke();
  return c;
})();
function sizeFx() {
  const d = Math.min(2, devicePixelRatio || 1);
  fx.width = Math.round(innerWidth * d); fx.height = Math.round(innerHeight * d);
  fg.setTransform(d, 0, 0, d, 0, 0);
}
function frame(now) {
  fg.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(p => {
    const u = (now - p.t0) / p.dur;
    if (u < 0) return true;
    if (u >= 1) { p.done && p.done(); return false; }
    const e = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
    const x = (1 - e) ** 2 * p.a[0] + 2 * (1 - e) * e * p.c[0] + e * e * p.b[0];
    const y = (1 - e) ** 2 * p.a[1] + 2 * (1 - e) * e * p.c[1] + e * e * p.b[1];
    const s = p.size * (1 - .35 * e) * Math.min(1, u * 6);
    if (p.img) {
      fg.globalAlpha = Math.min(1, (1 - u) * 5);
      fg.drawImage(p.img, x - s / 2, y - s / 2, s, s); fg.globalAlpha = 1;
    } else {
      fg.globalCompositeOperation = 'lighter';
      fg.drawImage(coinSprite, x - s, y - s, s * 2, s * 2);
      fg.globalCompositeOperation = 'source-over';
    }
    return true;
  });
  loop = parts.length ? requestAnimationFrame(frame) : 0;
}
function fly(p) { parts.push(p); if (!loop) loop = requestAnimationFrame(frame); }
const centre = n => { const r = n.getBoundingClientRect();
  return [r.left + r.width / 2, r.top + r.height / 2]; };
const vis = n => n && n.getClientRects().length && n.offsetParent !== null;
function first(sel) { return [...document.querySelectorAll(sel)].find(vis); }

// ---------- live bindings ----------
export function render() {
  for (const n of document.querySelectorAll('[data-wallet]'))
    n.textContent = fmt(S.shown);
  for (const n of document.querySelectorAll('[data-owned]')) {
    const v = S.inv[n.dataset.owned] || 0;
    n.textContent = n.fmt ? n.fmt(v) : String(v);
  }
  for (const it of ITEMS) {
    const can = S.coins >= it.price;
    document.querySelectorAll(`[data-buy="${it.id}"]`)
      .forEach(b => { b.dataset.afford = can ? '1' : '0'; });
    document.querySelectorAll(`[data-item="${it.id}"]`).forEach(c => {
      c.classList.toggle('cant', !can);
      c.classList.toggle('owned', (S.inv[it.id] || 0) > 0);
    });
    document.querySelectorAll(`[data-need="${it.id}"]`).forEach(n => {
      n.textContent = can ? '' : `Need ${fmt(it.price - S.coins)} more`;
    });
  }
  const total = ITEMS.reduce((a, it) => a + (S.inv[it.id] || 0), 0);
  document.querySelectorAll('[data-inv-total]').forEach(n => {
    n.textContent = String(total); });
  window.shop && (window.shop.coins = S.coins);
}
function bump(n) {
  if (!n) return;
  n.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.07)' },
    { transform: 'scale(1)' }], { duration: 240, easing: 'ease-out' });
}
let tw = 0;
function tickTo(to, ms = 700) {
  cancelAnimationFrame(tw);
  const from = S.shown, t0 = performance.now();
  const f = now => { const u = Math.min(1, (now - t0) / ms);
    S.shown = from + (to - from) * (1 - (1 - u) ** 3); render();
    if (u < 1) tw = requestAnimationFrame(f); };
  tw = requestAnimationFrame(f);
}

// ---------- level clear: payout toast + coins into the wallet ----------
let payBusy = false;
export function pay(medal = 'gold') {
  if (payBusy) return Promise.resolve();
  payBusy = true;
  const amount = PAY[medal];
  const t = el('div', 'payout');
  const m = el('img', 'pmedal'); m.src = `medals/coin-${medal}.webp`; m.alt = medal;
  const tx = el('div', 'ptext');
  tx.append(el('span', 'plabel', 'Vault cleared'), el('b', '', '+' + fmt(amount)));
  t.append(m, tx);
  const hook = opts.payAnchor && opts.payAnchor();
  (hook || document.body).append(t);
  t.animate([{ opacity: 0, transform: 'translate(-50%, 10px) scale(.96)' },
    { opacity: 1, transform: 'translate(-50%, 0) scale(1)' }],
  { duration: 320, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'both' });
  return new Promise(res => setTimeout(() => {
    const target = first('[data-coin-target]') || first('[data-wallet]');
    const a = centre(t.querySelector('b')), b = target ? centre(target) : [innerWidth - 40, 30];
    const n = Math.max(6, Math.min(12, Math.round(amount / 50)));
    const each = amount / n; let got = 0;
    S.coins += amount; opts.onPay && opts.onPay(medal, amount);
    for (let i = 0; i < n; i++) {
      const side = (i % 2 ? 1 : -1) * (30 + 14 * (i % 3));
      fly({ a: [a[0] + (i % 3 - 1) * 6, a[1]], b,
        c: [(a[0] + b[0]) / 2 + side, Math.min(a[1], b[1]) - 60 - 8 * (i % 4)],
        t0: performance.now() + i * 70, dur: 640, size: 9,
        done: () => { got++; sfx.coin(got - 1);
          tickTo(Math.min(S.coins, S.shown + each), 180); bump(target);
          if (got === n) { tickTo(S.coins, 200); sfx.total();
            t.animate([{ opacity: 1 }, { opacity: 0 }],
              { duration: 420, delay: 500, fill: 'forwards' })
              .finished.then(() => { t.remove(); payBusy = false; res(); });
          } } });
    }
  }, 520));
}

// ---------- buy flow ----------
let sheetOpen = null;
export function request(id) {
  const it = item(id); if (!it || sheetOpen) return;
  if (S.coins < it.price) return deny(it);
  sfx.tap(); openSheet(it);
}
function deny(it) {
  sfx.deny();
  const card = document.querySelector(`[data-item="${it.id}"]`);
  if (card) card.animate([{ boxShadow: `0 0 0 0 rgba(255,190,60,0)` },
    { boxShadow: `0 0 0 3px rgba(255,190,60,.45)` },
    { boxShadow: `0 0 0 0 rgba(255,190,60,0)` }], { duration: 900 });
  toast(`Not enough coins \u00b7 ${fmt(it.price - S.coins)} more`,
    'Clear a vault to earn');
}
let toastEl = null;
export function toast(a, b = '') {
  toastEl && toastEl.remove();
  const t = el('div', 'toast'); t.append(el('b', '', a));
  if (b) t.append(el('span', '', b));
  document.body.append(t); toastEl = t;
  t.animate([{ opacity: 0, transform: 'translate(-50%, 8px)' },
    { opacity: 1, transform: 'translate(-50%, 0)' }],
  { duration: 260, fill: 'both', easing: 'ease-out' });
  setTimeout(() => t.animate([{ opacity: 1 }, { opacity: 0 }],
    { duration: 400, fill: 'forwards' }).finished.then(() => t.remove()), 2200);
}
function openSheet(it) {
  const wrap = el('div', 'sheet-wrap ' + (opts.sheet || 'bottom'));
  const sh = el('div', 'sheet');
  sh.style.setProperty('--c', it.color); sh.style.setProperty('--rgb', it.rgb);
  const rows = el('div', 'rows');
  const r1 = el('div', 'row'); r1.append(el('span', '', 'Price'), price(it));
  const r2 = el('div', 'row');
  const after = el('span', 'price'); after.append(coin(), el('b', '', fmt(S.coins - it.price)));
  r2.append(el('span', '', 'Left after'), after);
  rows.append(r1, r2);
  const acts = el('div', 'acts');
  const yes = el('button', 'btn primary', `Buy ${it.name}`); yes.dataset.confirm = '';
  const no = el('button', 'btn plain', 'Not now'); no.dataset.cancel = '';
  acts.append(yes, no);
  const head = el('div', 'head');
  const ht = el('div'); ht.append(el('h2', '', it.name), el('p', 'sub', it.label));
  head.append(icon(it.id, 64), ht);
  sh.append(head, el('p', 'line', it.line), rows, acts);
  wrap.append(sh); document.body.append(wrap);
  sheetOpen = { wrap, it };
  wrap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 220, fill: 'both' });
  sh.animate([{ transform: opts.sheet === 'center' ? 'scale(.94)' : 'translateY(40px)',
    opacity: .2 }, { transform: 'none', opacity: 1 }],
  { duration: 300, easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'both' });
  wrap.addEventListener('click', e => {
    if (e.target.closest('[data-confirm]')) confirm();
    else if (e.target.closest('[data-cancel]') || e.target === wrap) closeSheet();
  });
}
export function closeSheet() {
  if (!sheetOpen) return Promise.resolve();
  const { wrap } = sheetOpen; sheetOpen = null;
  return wrap.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200,
    fill: 'forwards' }).finished.then(() => wrap.remove());
}
export function confirm() {
  if (!sheetOpen) return;
  const it = sheetOpen.it;
  const from = sheetOpen.wrap.querySelector('.ico');
  const a = centre(from);
  closeSheet();
  S.coins -= it.price; tickTo(S.coins, 750); sfx.buy();
  opts.onBuy && opts.onBuy(it);
  const dest = first(`[data-inv]`) || first(`[data-owned="${it.id}"]`)
    || first(`[data-item="${it.id}"]`);
  const img = new Image();
  img.src = 'data:image/svg+xml,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" fill="none" `
    + `stroke="${it.color}" stroke-width="3.4" stroke-linecap="round" `
    + `stroke-linejoin="round">${ICONS[it.id].replace(/class="lt"/g,
      `fill="${it.color}" stroke="none"`)}</svg>`);
  const b = dest ? centre(dest) : a;
  fly({ a, b, c: [(a[0] + b[0]) / 2, Math.min(a[1], b[1]) - 80],
    t0: performance.now() + 120, dur: 700, size: 48, img,
    done: () => { S.inv[it.id] = (S.inv[it.id] || 0) + 1; render();
      bump(dest); bump(first(`[data-owned="${it.id}"]`)); } });
}

// Calm staggered entrance for parts marked data-i="k" (<= 0.8 s total).
export function enter(scr) {
  const ps = [...scr.querySelectorAll('[data-i]')];
  for (const p of ps) p.animate([{ opacity: 0, transform: 'translateY(12px)' },
    { opacity: 1, transform: 'none' }], { duration: 420,
    delay: +p.dataset.i * 90, easing: 'cubic-bezier(.22,.8,.24,1)',
    fill: 'backwards' });
}
// ---------- boot, demo bar, presets, QA ----------
let opts = {};
export function preset(name) {
  const p = PRESETS[name]; S.coins = S.shown = p.coins;
  S.inv = { ...p.inv }; S.depth = p.depth; render();
}
export async function boot(o) {
  opts = o;
  const html = document.documentElement;
  html.dataset.bg = o.bg || 'none';
  html.style.setProperty('--bg-dim', o.bgDim ?? .4);
  if (o.bg && o.bg !== 'none') await import('./bg.js');
  await document.fonts.load('400 20px "Tilt Neon"').catch(() => {});
  const s0 = QS.get('s') || 'browse';
  const startPreset = s0 === 'broke' || s0 === 'deny' ? 'broke' : 'rich';
  const p = PRESETS[startPreset];
  S.coins = S.shown = s0 === 'coin' ? p.coins - 400 : p.coins;
  S.inv = { ...p.inv }; S.depth = p.depth;
  const app = document.getElementById('app');
  const k = { el, ITEMS, item, PAY, icon, tierDots, coin, wallet, price, owned,
    need, buyBtn, soon, invStrip, shaft, tube, fmt, state: S, pay, request, toast,
    render, rebuild: () => build() };
  function build() {
    const scr = o.build(k); scr.classList.add('scr');
    app.replaceChildren(scr); render();
    return scr;
  }
  const scr0 = build();
  if (!o.intro || CLEAN) enter(scr0);
  if (!fx) {
    fx = el('canvas', 'fx'); fg = fx.getContext('2d');
    document.body.append(fx); sizeFx(); addEventListener('resize', sizeFx);
  }
  app.addEventListener('click', e => {
    const b = e.target.closest('[data-buy]'); if (b) request(b.dataset.buy);
  });
  if (!CLEAN) {
    const bar = el('nav', 'demo');
    const btn = (t, f) => { const x = el('button', '', t); x.onclick = f; return x; };
    bar.append(el('span', '', 'Clear:'),
      ...['bronze', 'gold', 'diamond'].map(m => btn(m[0].toUpperCase()
        + m.slice(1), () => pay(m))),
      btn('Broke', () => { preset('broke'); o.onPreset && o.onPreset(k); }),
      btn('Rich', () => { preset('rich'); o.onPreset && o.onPreset(k); }));
    if (o.intro) bar.append(btn('Ride up', () => o.intro(k)));
    document.body.append(bar);
  }
  window.shop = { ready: false, state: S, pay, request, confirm, closeSheet,
    preset, check, coins: S.coins, busy: () => parts.length > 0 || payBusy };
  if (o.intro && !CLEAN) await o.intro(k);
  if (s0 === 'coin') setTimeout(() => pay('gold'), 300);
  if (s0 === 'buy') setTimeout(() => request('decoder'), 200);
  if (s0 === 'deny') setTimeout(() => request('decoder'), 200);
  if (TILE) {
    const cycle = async () => {
      preset('rich'); S.coins = S.shown = 840; render();
      await new Promise(r => setTimeout(r, 700)); await pay('gold');
      await new Promise(r => setTimeout(r, 900)); request('decoder');
      await new Promise(r => setTimeout(r, 1500)); confirm();
      await new Promise(r => setTimeout(r, 2600));
      if (o.intro) await o.intro(k);
      cycle();
    };
    cycle();
  }
  window.shop.ready = true;
}

// QA: text overflowing its box or leaving the screen, taps under 48 px.
export function check() {
  const out = [], W = innerWidth, H = innerHeight;
  for (const n of document.querySelectorAll('#app *, .sheet *')) {
    const r = n.getBoundingClientRect();
    if (!r.width && !r.height) continue;
    if (n.closest('.scroll')) continue;
    const own = [...n.childNodes].some(c => c.nodeType === 3 && c.data.trim());
    if (own && (r.left < -1 || r.right > W + 1 || r.top < -1 || r.bottom > H + 1
      || (n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).overflow !== 'visible'))) {
      out.push(['text', n.className || n.tagName, n.textContent.trim().slice(0, 30)]);
    }
    if (n.matches('button') && (r.width < 48 || r.height < 48))
      out.push(['tap', n.textContent.trim().slice(0, 20), Math.round(r.width),
        Math.round(r.height)]);
  }
  return out;
}
