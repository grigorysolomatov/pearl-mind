// Result card after Submit: a darkened backdrop with plain text
// bubbles on it (no box), like the menus: the move count, the best
// medal and quiet stats (moves, time, undos), a small histogram and the
// actions Share, Next and Back. The histogram first shows this
// device's own solves and switches to all players' results when the
// score service answers; it never shows made-up data.

const MS = 450;
// Histogram range (12-10): always the slots optimal .. max(mine,
// optimal + 3) (wider if real counts lie further out), at most
// HIST_MAX slots; empty slots are faint stubs, the optimum is
// labelled. false restores the data-driven range.
const HIST_RANGE = true;
const HIST_MAX = 12;
// Hidden optimum in the chart (12-10): with the receipt the histogram
// gets no optimum: the range follows the real counts and this result,
// no bar is marked or labelled "best". false restores the optimum
// slot (leftmost, labelled) whenever an optimum is passed in.
const HIST_HIDE_OPT = true;
// Share feedback (12-10): after Share the shared text (or "Copied")
// shows briefly under the buttons. false: only the button label.
const SHARE_PREVIEW = true;
// Plain copy (12-10): big "N moves", one line "best possible M" or
// "perfect", "your best K" only when it differs from this run, and the
// histogram labelled by its source. false restores the old three lines.
const PLAIN_COPY = true;
// Shared histogram only (12-10): no chart from this device's own solves;
// the chart shows only when the score service returns at least
// HIST_MIN_OTHERS solves from other players. false restores the
// device chart that the shared one replaces.
const HIST_SHARED_ONLY = true;
const HIST_MIN_OTHERS = 3;
// Best line wording (12-10): "best possible M" only for proven counts,
// "best known M" for upper bounds. false restores "best possible <= M".
const BEST_KNOWN = true;
// Proven wording (12-10): a perfect run on an exact count says so in a
// small "proven best" after "perfect". false: "perfect" alone.
const PROVEN = true;
// Proven one size (12-10): "perfect · proven best" is one calm line in
// one size (index.html .line.proven). false: "proven best" smaller.
const PROVEN_ONE = true;
const EASE_OUT = 'cubic-bezier(.33,1,.68,1)'; // ease-out cubic
let el = null;

// PAIR_ARROW (12-11, Grigory): a thin arrow from start to target
// between the two pictures instead of '='. false restores the '='.
// Same box as the '=' (.eq span, font-size driven), so nothing reflows.
export const PAIR_ARROW = true;
export function pairMark() {
  const e = document.createElement('span'); e.className = 'eq bubble';
  if (!PAIR_ARROW) { e.dataset.t = '='; e.textContent = '='; return e; }
  e.classList.add('arrow');
  e.innerHTML = '<svg viewBox="0 0 40 24" aria-hidden="true"><path d="M3 12H36M27 4L36 12L27 20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  return e;
}
export const resultOpen = () => !!el;

// Digits face (12-10): digits in the card's text bubbles go in span.dg
// (Baloo 2, a distinct 1); letters stay Cinzel. false: plain text.
const DIGITS_FACE = true;
const node = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) { e.textContent = text; }
  return e;
};
// a text bubble whose digits use the digits face
const bubble = (tag, cls, text) => {
  const e = node(tag, cls);
  if (!DIGITS_FACE) { e.textContent = text; return e; }
  for (const t of String(text).split(/(\d+)/).filter(Boolean)) {
    e.append(/^\d/.test(t) ? node('span', 'dg', t) : t);
  }
  return e;
};
const plural = (n) => `${n} move${n === 1 ? '' : 's'}`;

// counts: { n: how many }; mine: the bar to light up.
function histogram(counts, mine, optimal, label) {
  const box = node('div', 'hist');
  const ns = Object.keys(counts).map(Number).filter(Number.isFinite);
  if (mine) ns.push(mine);
  if (optimal) ns.push(optimal);
  let lo = Math.min(...ns); let hi = Math.max(...ns);
  if (HIST_RANGE && !optimal) {
    // data range from the lowest real count or this result, at least
    // four slots, at most HIST_MAX with this result kept in view
    hi = Math.max(hi, lo + 3);
    if (hi - lo > HIST_MAX - 1) {
      lo = Math.max(lo, Math.min(mine || lo, hi - HIST_MAX + 1));
      hi = lo + HIST_MAX - 1;
    }
  } else if (HIST_RANGE) {
    lo = optimal || Math.min(...ns);
    hi = Math.max(mine || lo, lo + 3);
    // too wide: keep this result in view (the optimum is in the line
    // above the histogram anyway)
    if (hi - lo > HIST_MAX - 1) lo = hi - HIST_MAX + 1;
  } else if (hi - lo > 11) { lo = Math.max(lo, mine - 6); hi = lo + 11; }
  const peak = Math.max(1, ...Object.values(counts));
  const bars = node('div', 'bars');
  for (let n = lo; n <= hi; n++) {
    const c = counts[n] || 0;
    const b = node('div', 'bar');
    if (n === mine) b.classList.add('mine');
    if (n === optimal) b.classList.add('opt');
    const fill = node('i');
    fill.style.height = c ? `${Math.max(6, (c / peak) * 100)}%` : '2px';
    if (!c) fill.classList.add('none');
    b.append(fill, node('span', DIGITS_FACE ? 'dg' : null, String(n)));
    if (HIST_RANGE && n === optimal) b.append(node('em', null, 'best'));
    b.title = `${n}: ${c}`;
    bars.append(b);
  }
  box.append(bars, node('div', 'hlabel bubble', label));
  return box;
}

// The solved picture as a small pearl thumbnail (white pearls listed
// as [dr, dc] offsets from the centre of the 7x7 board).
function thumb(pts) {
  const t = node('span', 'thumb');
  const on = new Set(pts.map(([r, c]) => `${r + 3},${c + 3}`));
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      t.append(node('i', on.has(`${r},${c}`) ? 'w' : null));
    }
  }
  return t;
}

// Card pair (12-10): the card shows the level's pair, start = target,
// as in the lists and the level header, instead of the target alone.
// false: the target picture only.
const CARD_PAIR = true;

// Medal art (12-10): small flat glowing shapes in inline SVG; the
// diamond a faceted gem in white and pink, the others muted metallic
// discs that sit on the dark purple card.
const MEDAL_TONES = {
  gold: ['#f3dc9a', '#c9a24e', '#7d5f22', 'rgba(240,200,110,.55)'],
  silver: ['#f1eef8', '#b9b3cc', '#6c6782', 'rgba(215,205,240,.5)'],
  bronze: ['#efb98f', '#b9764a', '#6b3f22', 'rgba(220,140,90,.5)'],
};
const GEM_THEMED = true;
const GEM = (window.PM_THEME && (window.PM_THEME.gem || window.PM_THEME.glow))
  || [255, 0, 136];
const tint = (t) => `rgb(${GEM.map((v) => Math.round(255 + (v - 255) * t))
  .join(',')})`;
const NAMES = { diamond: 'Diamond', gold: 'Gold', silver: 'Silver',
  bronze: 'Bronze' };
// MEDAL_ART (12-11, Grigory: the medals and diamond looked like emoji;
// "make some really juicy ones"): painted medal icons (OpenAI image gen,
// keyed to alpha) as 1x/2x/3x WebP in src/pearls/medals/. MEDAL_SET picks
// the set: 'coin' (live), 'ribbon' or 'gem' (next/medals-gallery.html);
// ?medals=ribbon|gem|coin overrides it for one visit, ?medals=svg shows
// the old SVG look. false: the old inline SVG medals below.
const MEDAL_ART = true;
const MEDAL_Q = new URLSearchParams(location.search).get('medals');
const MEDAL_SET = ['coin', 'ribbon', 'gem'].includes(MEDAL_Q) ? MEDAL_Q
  : 'coin';
const MEDAL_PATH = new URL('./medals/', import.meta.url).href;
export function medalArt(kind) {
  if (MEDAL_ART && MEDAL_Q !== 'svg') {
    const img = document.createElement('img');
    const f = (px) => `${MEDAL_PATH}${MEDAL_SET}-${kind}-${px}.webp`;
    img.src = f(64);
    img.srcset = `${f(64)} 1x, ${f(128)} 2x, ${f(192)} 3x`;
    img.alt = ''; img.draggable = false;
    img.setAttribute('class', `medal art ${kind}`);
    img.setAttribute('aria-hidden', 'true');
    return img;
  }
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 64 64');
  svg.setAttribute('class', `medal ${kind}`);
  svg.setAttribute('aria-hidden', 'true');
  const id = `m${Math.random().toString(36).slice(2, 8)}`;
  if (kind === 'diamond') {
    // crown above the girdle (y 24), pavilion down to the tip (y 58)
    // GEM_THEMED (12-11): facets are white tinted toward the theme's gem
    // colour by the same amounts as the old pink (#ffb3dc, #ffe6f4,
    // #ffd0ea, #ffc2e3, #ff9fd0, #ffe0f1); false restores those.
    const f = (t, old) => (GEM_THEMED ? tint(t) : old);
    svg.innerHTML = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0"
      y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1"
      stop-color="${f(0.3, '#ffb3dc')}"/></linearGradient></defs>
      <polygon points="18,10 46,10 58,24 32,58 6,24" fill="url(#${id})"/>
      <polygon points="18,10 26,24 6,24" fill="${f(0.1, '#ffe6f4')}"/>
      <polygon points="46,10 38,24 58,24" fill="${f(0.18, '#ffd0ea')}"/>
      <polygon points="26,24 32,10 38,24" fill="#fff"/>
      <polygon points="6,24 26,24 32,58" fill="${f(0.24, '#ffc2e3')}"/>
      <polygon points="58,24 38,24 32,58" fill="${f(0.38, '#ff9fd0')}"/>
      <polygon points="26,24 38,24 32,58" fill="${f(0.12, '#ffe0f1')}"/>`;
  } else {
    const [hi, mid, lo] = MEDAL_TONES[kind];
    svg.innerHTML = `<defs><radialGradient id="${id}" cx=".38" cy=".34"
      r=".75"><stop offset="0" stop-color="${hi}"/><stop offset=".55"
      stop-color="${mid}"/><stop offset="1" stop-color="${lo}"/>
      </radialGradient></defs>
      <circle cx="32" cy="32" r="24" fill="url(#${id})"/>
      <circle cx="32" cy="32" r="17" fill="none" stroke="${hi}"
        stroke-opacity=".45" stroke-width="1.5"/>`;
  }
  return svg;
}
// m:ss (h:mm:ss past an hour)
function clock(ms) {
  const t = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(t / 3600); const m = Math.floor(t / 60) % 60;
  const ss = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
// The receipt (12-10): pair, medal and its name, then a few quiet stat
// lines (moves, time, undos); the optimum is not shown. A worse run
// than before notes the earlier medal, quietly.
// Medal ladder (12-10): the four medals in a quiet row, bronze to
// diamond, the earned one full size and lit, the others small and dim,
// so the scale reads without words or numbers. false: the earned medal
// alone.
const MEDAL_LADDER = true;
// Quiet time (12-10): the time line goes last and faintest, so it reads
// as a note, not a race. false: moves, time, undos at one strength.
const TIME_QUIET = true;
const MEDAL_WORDLESS = true;
function receipt(col, { n, ms, undos, medal, bestMedal, reveal }) {
  const m = node('div', 'medalbox');
  if (MEDAL_LADDER) {
    const lad = node('div', 'ladder');
    for (const k of ['bronze', 'silver', 'gold', 'diamond']) {
      const a = medalArt(k);
      a.classList.add(k === medal ? 'won' : 'rung');
      lad.append(a);
    }
    m.append(lad);
  } else m.append(medalArt(medal));
  // MEDAL_WORDLESS (12-11, Grigory: the symbol, not the word): the
  // medal's name is no longer written under it; kept for screen readers
  if (MEDAL_WORDLESS) m.setAttribute('aria-label', NAMES[medal]);
  else m.append(node('div', `mname bubble ${medal}`, NAMES[medal]));
  col.append(m);
  const st = node('div', 'stats');
  const row = (k, v, cls) => {
    const a = node('span', 'k', k); const b = bubble('span', 'v', v);
    if (cls) { a.classList.add(cls); b.classList.add(cls); }
    st.append(a, b);
  };
  row('moves', String(n));
  if (ms >= 1000 && !TIME_QUIET) row('time', clock(ms));
  row('undos', String(undos || 0));
  if (ms >= 1000 && TIME_QUIET) row('time', clock(ms), 'quiet');
  col.append(st);
  const order = ['bronze', 'silver', 'gold', 'diamond'];
  if (bestMedal && order.indexOf(bestMedal) > order.indexOf(medal)) {
    if (MEDAL_WORDLESS) { // 'best' and the small medal symbol
      const b = node('div', 'line bubble earlier bestm', 'best ');
      const a = medalArt(bestMedal); a.classList.add('mini');
      b.setAttribute('aria-label', `best: ${NAMES[bestMedal]}`);
      b.append(a); col.append(b);
    } else col.append(node('div', 'line bubble earlier',
      `best: ${NAMES[bestMedal]}`));
  }
  // reveal (12-10): the optimum, for the designer only (?best=1); for
  // players it stays a mystery that the medal tiers hint at
  if (reveal) col.append(node('div', 'line bubble earlier', `best possible ${reveal}`));
}

// Fit (polish 12-11): a card taller than the screen minus a margin
// scales down as a whole (desktop with a histogram touched the top
// edge). CARD_FIT = false restores the unscaled card.
const CARD_FIT = true;
function fitCard(col) {
  if (!CARD_FIT) return;
  col.style.transform = '';
  const room = innerHeight * 0.92; const h = col.getBoundingClientRect().height;
  if (h > room) col.style.transform = `scale(${(room / h).toFixed(3)})`;
}
export function showResult({ n, optimal, exact = true, picture, start,
  best, newBest, local, shared, onShare, onNext, onBack, onRetry,
  receipt: asReceipt = false, ms = 0, undos = 0, medal = 'bronze',
  bestMedal = null, reveal = 0, name = '', unlocked = null,
  onUnlocked = null }) {
  hideResult(true);
  el = node('div'); el.id = 'result';
  const col = node('div', 'col');
  // Level name (12-10): the speakable name as a small title over the
  // pair (main.js LEVEL_LABEL passes it; empty: no title line).
  if (name) col.append(node('div', 'lname bubble', name));
  if (CARD_PAIR && start && picture && picture.length) {
    const pair = node('div', 'pair');
    pair.append(thumb(start), pairMark(), thumb(picture));
    col.append(pair);
  } else if (picture && picture.length) col.append(thumb(picture));
  if (asReceipt) receipt(col, { n, ms, undos, medal, bestMedal, reveal });
  else col.append(bubble('div', 'big bubble', plural(n)));
  if (asReceipt) { /* the receipt has its own lines */ } else if (PLAIN_COPY) {
    if (optimal) {
      const bound = BEST_KNOWN ? `best known ${optimal}`
        : `best possible \u2264 ${optimal}`;
      const line = bubble('div', 'line bubble', exact && n <= optimal
        ? 'perfect' : exact ? `best possible ${optimal}` : bound);
      if (PROVEN && exact && n <= optimal) {
        line.append(node('span', 'proof', ' \u00b7 proven best'));
        if (PROVEN_ONE) line.classList.add('proven');
      }
      col.append(line);
    }
    if (best !== undefined && best !== n) {
      col.append(bubble('div', 'line bubble', `your best ${best}`));
    }
  } else if (optimal) {
    col.append(node('div', 'line bubble',
      `best possible: ${exact ? '' : '\u2264 '}${optimal}`));
  }
  if (!PLAIN_COPY && !asReceipt) {
    col.append(node('div', 'line bubble',
      newBest && best === n ? `your best: ${best}` : `your best: ${best}`));
  }
  // Unlock reward (12-11, main.js UNLOCK_REWARD): a solve that opened
  // a new level says so under the stats, with the new pair small; a tap
  // on the pair plays it.
  if (unlocked) {
    const u = node('div', 'unlock');
    u.append(node('div', 'uline bubble', unlocked.count > 1
      ? 'You unlocked new levels' : 'You unlocked a new level'));
    const p = node(onUnlocked ? 'button' : 'div', 'upair');
    p.setAttribute('aria-label', 'play the new level');
    p.append(thumb(unlocked.start), pairMark(),
      thumb(unlocked.target));
    if (onUnlocked) p.addEventListener('click', onUnlocked);
    u.append(p);
    col.append(u);
  }
  let hist = null;
  const chartOpt = HIST_HIDE_OPT && asReceipt ? null : optimal;
  if (!HIST_SHARED_ONLY) {
    hist = histogram(local, n, chartOpt,
      PLAIN_COPY ? 'this device' : 'your solves');
    col.append(hist);
  }
  const acts = node('div', 'acts');
  const histSlot = acts; // the shared chart goes in before the actions
  const mk = (t, f) => {
    const b = node('button', 'bubble', t);
    b.addEventListener('click', f); acts.append(b); return b;
  };
  const note = node('div', 'sharenote');
  let noteT = 0;
  const sh = mk('Share', () => {
    const res = onShare() || {};
    const how = typeof res === 'string' ? res : res.how;
    if (SHARE_PREVIEW && how) {
      note.textContent = how === 'copied' ? `Copied:\n${res.text}`
        : res.text || '';
      note.classList.add('on'); clearTimeout(noteT);
      noteT = setTimeout(() => note.classList.remove('on'), 3200);
    }
    if (how === 'copied') {
      sh.textContent = 'Copied';
      setTimeout(() => { if (sh.isConnected) sh.textContent = 'Share'; },
        1600);
    }
  });
  // Retry (Grigory 12-10): play the same level again at once
  if (onRetry) mk('Retry', onRetry);
  mk('Next', onNext);
  mk('Back', onBack);
  col.append(acts);
  if (SHARE_PREVIEW) col.append(note);
  el.append(col);
  document.body.append(el);
  fitCard(col);
  el.animate([{ opacity: 0 }, { opacity: 1 }],
    { duration: MS, easing: EASE_OUT, fill: 'forwards' });
  const mine = el;
  Promise.resolve(shared).then((h) => {
    if (!h || el !== mine || !h.total) return;
    // solves by others: the service counts this player once if it
    // recorded their solve
    const others = h.total - (h.self ? 1 : 0);
    if (HIST_SHARED_ONLY && others < HIST_MIN_OTHERS) return;
    const fresh = histogram(h.counts, n, chartOpt,
      PLAIN_COPY ? 'all players' : `all players (${h.total})`);
    if (hist) hist.replaceWith(fresh);
    else {
      histSlot.before(fresh);
      fresh.animate([{ opacity: 0 }, { opacity: 1 }],
        { duration: MS, easing: EASE_OUT });
    }
    hist = fresh;
    fitCard(col);
  }).catch(() => {});
}

export function hideResult(now = false) {
  if (!el) return;
  const old = el; el = null;
  old.style.pointerEvents = 'none';
  if (now) { old.remove(); return; }
  old.animate([{ opacity: 1 }, { opacity: 0 }],
    { duration: MS * 0.7, easing: EASE_OUT, fill: 'forwards' })
    .finished.then(() => old.remove(), () => old.remove());
}
