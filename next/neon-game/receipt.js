// Result screen: layout 20 'Luminous glass' (design/results) as a
// frosted card over the dimmed background. Counts come from this device
// or the real score service.
import { walletEl, tickTo, fmt } from './shop.js?v=neon22';
import { csfx } from './coinsfx.js?v=neon22';
import { el, pair, medal } from './visuals.js?v=neon22';
import { localCounts, submitSolve, medalFor } from './scores.js?v=neon22';
const submissions = new Map();
const time = s => {
  s = Math.round(s);
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)}:${String(s % 60)
    .padStart(2, '0')}`;
};
const ICON = {
  next: '<path d="M5 12h13M13 6l6 6-6 6"/>',
  retry: '<path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v5h5"/>',
  levels: [6, 12, 18].flatMap(y => [6, 12, 18].map(x =>
    `<circle cx="${x}" cy="${y}" r="2"/>`)).join(''),
  share: '<path d="M12 15V4M7 9l5-5 5 5M5 14v5h14v-5"/>',
};
function button(label, icon, cls) {
  const b = el('button', 'item btn ' + cls);
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[icon]}`
    + `</svg><span>${label}</span>`;
  b.setAttribute('aria-label', label);
  return b;
}
const add = (p, ...nodes) => { p.append(...nodes.filter(Boolean)); return p; };

export function buildResult(data) {
  const s = el('section', 'screen receipt'); s.dataset.screen = 'result';
  const wrap = el('div', 'r20');
  // hero: label, medal, title, the level pair
  const hero = add(el('header', 'hero'),
    el('p', 't-label', 'One more door, opened'),
    medal(data.medal, 'award'), el('h1', 't-title', 'Beautiful work'),
    pair(data.level, 46));
  // moves / time / undos
  const metrics = el('div', 'metrics');
  for (const [v, l] of [[String(data.n), data.n === 1 ? 'move' : 'moves'],
    [time(data.seconds), 'time'],
    [String(data.undos), data.undos === 1 ? 'undo' : 'undos']]) {
    metrics.append(add(el('div', 'metric'), el('strong', '', v),
      el('span', '', l)));
  }
  // records: 'your best' (only when better than this run), histogram
  const records = el('div', 'records');
  const reveal = localStorage.getItem('bt-neon.reveal-best') === '1';
  if (data.best < data.n || reveal) {
    const p = el('p', 'best');
    if (data.best < data.n) {
      p.append(el('span', '', 'Your best'),
        medal(medalFor(data.best, data.level.optimal), 'mini-medal'),
        el('span', '', String(data.best)));
    }
    if (reveal) p.append(el('span', 'reveal',
      `Best possible ${data.level.optimal}`));
    records.append(p);
  }
  const chart = el('div', 'hist'); records.append(chart);
  function hist(counts, label) {
    const rows = Object.entries(counts).map(([n, v]) => [+n, +v])
      .filter(([n, v]) => Number.isFinite(n) && v > 0)
      .sort((a, b) => a[0] - b[0]).slice(0, 12);
    chart.replaceChildren();
    if (!rows.length) return;
    chart.append(el('p', 't-label', label));
    const bars = el('div', 'bars'), max = Math.max(...rows.map(r => r[1]));
    for (const [n, v] of rows) {
      const col = el('div', 'col' + (n === data.n ? ' mine' : '')),
        bar = el('i');
      bar.style.height = Math.max(5, 24 * v / max) + 'px';
      col.append(bar, el('span', '', String(n))); bars.append(col);
    }
    chart.append(bars);
  }
  hist(localCounts(data.level.id), 'Your runs');
  if (!submissions.has(data.receiptId)) {
    submissions.set(data.receiptId, submitSolve(data.level.id, data.steps));
  }
  submissions.get(data.receiptId).then(h => {
    if (h && h.total - (h.self ? 1 : 0) >= 3) {
      hist(h.counts, 'Players’ best runs');
    }
  });
  // the newly opened level (first clear only)
  let unlock = null;
  if (data.unlocked.length) {
    unlock = el('button', 'item unlock'); unlock.dataset.action = 'unlocked';
    unlock.dataset.arg = data.unlocked[0].arg;
    unlock.append(el('span', 'unlock-label', 'A new picture awaits'),
      pair(data.unlocked[0].level, 30));
  }
  // SHOP (12-16): what this clear paid, and the balance ticking up
  let earnRow = null;
  if (data.earn) {
    const { amount, before, after } = data.earn;
    earnRow = el('div', 'earn'); earnRow.dataset.earn = String(amount);
    const w = walletEl(before), wb = w.querySelector('b');
    if (amount) earnRow.append(el('span', 'plus', `+${fmt(amount)}`));
    earnRow.append(w);
    if (amount) {
      setTimeout(() => {
        if (!earnRow.isConnected) return;
        tickTo(wb, before, after, 900);
        const k = Math.min(6, Math.max(2, Math.round(amount / 25)));
        for (let i = 0; i < k; i++) setTimeout(() => csfx.coin(i), i * 120);
        setTimeout(() => csfx.total(), k * 120 + 140);
      }, 900);
    }
  }
  const glass = add(el('div', 'glass'), hero, metrics, earnRow, records,
    unlock);
  // actions: Next (primary), Retry + Levels, Share
  const acts = el('div', 'acts');
  if (data.next) {
    const n = button('Next', 'next', 'primary'); n.dataset.action = 'next';
    acts.append(n);
  }
  const retry = button('Retry', 'retry', ''); retry.dataset.action = 'retry';
  const levels = button('Levels', 'levels', 'levels');
  levels.setAttribute('data-back', '');   // router: back to the level list
  const share = button('Share', 'share', 'plain share');
  share.dataset.action = 'share';
  const status = el('p', 'share-status'); status.setAttribute('role', 'status');
  acts.append(add(el('div', 'row'), retry, levels), share, status);
  wrap.append(glass, acts); s.append(wrap);
  // calm staggered entrance inside the card, after the passage brings it
  const parts = [...hero.children, metrics, earnRow, records, unlock]
    .filter(Boolean);
  parts.forEach((p, i) => p.animate(
    [{ opacity: 0, transform: 'translateY(10px)' },
      { opacity: 1, transform: 'none' }],
    { duration: 420, delay: 180 + i * 60,
      easing: 'cubic-bezier(.22,.8,.24,1)', fill: 'backwards' }));
  s.addEventListener('click', async e => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    if (b.dataset.action === 'retry') window.nav.replace('level', data.arg);
    if (b.dataset.action === 'next') window.nav.replace('level', data.next);
    if (b.dataset.action === 'unlocked') {
      window.nav.replace('level', b.dataset.arg);
    }
    if (b.dataset.action === 'share') {
      const text = `Ball Twister · ${data.n} moves\n`
        + 'https://grigorysolomatov.github.io/pearl-mind/next/neon-game/';
      try {
        if (navigator.share) await navigator.share({ text });
        else {
          await navigator.clipboard.writeText(text);
          status.textContent = 'Copied';
        }
      } catch (e) { if (e.name !== 'AbortError') status.textContent = text; }
    }
  });
  return s;
}
