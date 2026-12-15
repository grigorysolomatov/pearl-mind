// Scores: this device's results per level (localStorage) and the shared
// histogram service. The service may be unreachable; callers then show
// only this device's own results, never made-up data from others.

// Tried in order; the first that answers is kept for the session. The
// public address is a quick tunnel and changes when its host restarts
// (see design/server.md); the second works only on the private network.
export const SCORE_APIS = [
  'https://genetic-core-jackie-ultimately.trycloudflare.com',
  'https://agents.tailc0c1fd.ts.net:10000',
];
let apiAt = 0;
const TIMEOUT_MS = 3000;
const PREFIX = 'bt-neon.lv.'; // per level: { best, runs: [n, ...] }

const load = (k, d) => {
  try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; }
  catch (_) { return d; }
};
const save = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* */ }
};

// Anonymous client id, so the service counts one result per player.
export function clientId() {
  let id = localStorage.getItem('pm.cid') || localStorage.getItem('bt-neon.cid');
  if (!id) {
    const a = new Uint8Array(12); crypto.getRandomValues(a);
    id = [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('bt-neon.cid', id);
  }
  return id;
}

export const levelStats = (id) => load(PREFIX + id, null);
export const isSolved = (id) => !!levelStats(id);
export const bestOf = (id) => levelStats(id)?.best ?? null;

// Record one solve of `n` moves; returns the updated stats.
export function record(id, n) {
  const s = levelStats(id) || { best: n, runs: [] };
  s.best = Math.min(s.best, n);
  s.runs.push(n); if (s.runs.length > 100) s.runs.shift();
  save(PREFIX + id, s);
  return s;
}

// Medals (12-10): every solve earns one; tiers come from the move
// count and the level's optimum, which itself is never shown.
// diamond: n <= optimal; gold: within max(1, round(optimal / 4));
// silver: within max(3, round(optimal * 3 / 4)); bronze: any other.
export const MEDALS = ['bronze', 'silver', 'gold', 'diamond'];
export function medalFor(n, optimal) {
  if (!optimal || !Number.isFinite(n)) return 'bronze';
  if (n <= optimal) return 'diamond';
  if (n <= optimal + Math.max(1, Math.round(0.25 * optimal))) return 'gold';
  if (n <= optimal + Math.max(3, Math.round(0.75 * optimal))) return 'silver';
  return 'bronze';
}
export const medalRank = (m) => MEDALS.indexOf(m);

// This device's solves of a level as histogram counts { n: times }.
export function localCounts(id) {
  const counts = {};
  for (const n of levelStats(id)?.runs || []) counts[n] = (counts[n] || 0) + 1;
  return counts;
}

async function callOne(base, path, init) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(base + path, { ...init, signal: ctl.signal });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}
// Address relay (12-10): a small JSON file kept current by a timer on
// the laptop holds the quick tunnel's present URL; it is read once per
// session and tried before SCORE_APIS (see design/server.md). false:
// only the compiled addresses.
const API_RELAY = true;
const RELAY_URL = 'https://gist.githubusercontent.com/grigorysolomatov/'
  + 'a41da290320adfc79ce71b31d444e569/raw/pearl-mind-scores.json';
let relayed = null;
function relay() {
  if (!API_RELAY) return Promise.resolve();
  relayed ??= (async () => {
    try {
      const r = await callOne(RELAY_URL, '', {});
      const u = r && r.api;
      if (typeof u === 'string' && /^https:\/\/[a-z0-9.-]+$/.test(u)
        && !SCORE_APIS.includes(u)) SCORE_APIS.unshift(u);
    } catch (_) { /* fall back to the compiled list */ }
  })();
  return relayed;
}
// HTTP errors (e.g. 422) are answers, so only network failures move on
// to the next address.
async function call(path, init) {
  await relay();
  let err;
  for (let i = apiAt; i < SCORE_APIS.length; i++) {
    try {
      const v = await callOne(SCORE_APIS[i], path, init);
      apiAt = i; return v;
    } catch (e) {
      err = e;
      if (/^HTTP /.test(e.message)) { apiAt = i; throw e; }
    }
  }
  throw err;
}

// Send a solve, then fetch the level's shared histogram. Resolves to
// { total, counts, self } or null when the service can't be reached.
// God mode (?dev=1) and automated browsers only read, so test runs
// never count as players.
const READ_ONLY = new URLSearchParams(location.search).get('dev') === '1'
  || (typeof navigator !== 'undefined' && navigator.webdriver);
// self: the service holds a solve from this player (so the shared
// counts include it once).
export async function submitSolve(level, moves) {
  let self = false;
  if (!READ_ONLY && localStorage.getItem('bt-neon.god') !== '1') try {
    const r = await call('/solve', { method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ level, moves, cid: clientId(), v: 1 }) });
    self = !!(r && r.ok);
  } catch (_) { /* still try to read the histogram */ }
  try {
    const h = await call(`/hist?level=${encodeURIComponent(level)}`);
    if (!h || typeof h.counts !== 'object') return null;
    return { total: h.total ?? Object.values(h.counts)
      .reduce((a, b) => a + b, 0), counts: h.counts, self };
  } catch (_) { return null; }
}