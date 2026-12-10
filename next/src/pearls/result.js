// Result card after Submit: a darkened backdrop with plain text
// bubbles on it (no box), like the menus: the move count, the best
// possible count, this device's best, a small histogram and the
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
  if (HIST_RANGE) {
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

export function showResult({ n, optimal, exact = true, picture, start,
  best, newBest, local, shared, onShare, onNext, onBack }) {
  hideResult(true);
  el = node('div'); el.id = 'result';
  const col = node('div', 'col');
  if (CARD_PAIR && start && picture && picture.length) {
    const pair = node('div', 'pair');
    pair.append(thumb(start), node('span', 'eq bubble', '='), thumb(picture));
    col.append(pair);
  } else if (picture && picture.length) col.append(thumb(picture));
  col.append(bubble('div', 'big bubble', plural(n)));
  if (PLAIN_COPY) {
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
  if (!PLAIN_COPY) {
    col.append(node('div', 'line bubble',
      newBest && best === n ? `your best: ${best}` : `your best: ${best}`));
  }
  let hist = null;
  if (!HIST_SHARED_ONLY) {
    hist = histogram(local, n, optimal,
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
  mk('Next', onNext);
  mk('Back', onBack);
  col.append(acts);
  if (SHARE_PREVIEW) col.append(note);
  el.append(col);
  document.body.append(el);
  el.animate([{ opacity: 0 }, { opacity: 1 }],
    { duration: MS, easing: EASE_OUT, fill: 'forwards' });
  const mine = el;
  Promise.resolve(shared).then((h) => {
    if (!h || el !== mine || !h.total) return;
    // solves by others: the service counts this player once if it
    // recorded their solve
    const others = h.total - (h.self ? 1 : 0);
    if (HIST_SHARED_ONLY && others < HIST_MIN_OTHERS) return;
    const fresh = histogram(h.counts, n, optimal,
      PLAIN_COPY ? 'all players' : `all players (${h.total})`);
    if (hist) hist.replaceWith(fresh);
    else {
      histSlot.before(fresh);
      fresh.animate([{ opacity: 0 }, { opacity: 1 }],
        { duration: MS, easing: EASE_OUT });
    }
    hist = fresh;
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
