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
const PREFIX = 'pm.lv.'; // per level: { best, runs: [n, ...] }

const load = (k, d) => {
  try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; }
  catch (_) { return d; }
};
const save = (k, v) => {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) { /* */ }
};

// Anonymous client id, so the service counts one result per player.
export function clientId() {
  let id = localStorage.getItem('pm.cid');
  if (!id) {
    const a = new Uint8Array(12); crypto.getRandomValues(a);
    id = [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem('pm.cid', id);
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
// HTTP errors (e.g. 422) are answers, so only network failures move on
// to the next address.
async function call(path, init) {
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
  if (!READ_ONLY) try {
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
