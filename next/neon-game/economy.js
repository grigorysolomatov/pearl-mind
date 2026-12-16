// Wallet and gadgets (12-16, shop 01 in the game). Everything lives in
// localStorage under one key; the game stays completable without it.
// Placeholder numbers: about 10 coins per solver move.

// The shop's name in one place (working title; candidates: Safehouse,
// The Fixer, The Fence, Back Room, Shop).
export const SHOP_NAME = 'Safehouse';
export const SHOP_LINE = 'Gadgets for the next vault';

// First clear pays by medal; a replay with a better medal pays the
// difference. Diamond is not in the brief: one step above gold.
export const PAY = { bronze: 30, silver: 50, gold: 100, diamond: 150 };

export const ITEMS = [
  { id: 'pick', name: 'Tumbler pick', moves: 1, label: '1 perfect move',
    line: 'Plays one perfect move toward the open vault.', price: 10,
    rgb: '47,230,255', color: '#7ff1ff' },
  { id: 'decoder', name: 'Decoder', moves: 3, label: '3 perfect moves',
    line: 'Plays the next three perfect moves for you.', price: 30,
    rgb: '255,79,216', color: '#ff9ee8' },
  { id: 'ghost', name: 'Ghost key', moves: Infinity, label: 'Opens the vault',
    line: 'Plays every remaining move from where you are.', price: 80,
    rgb: '255,190,60', color: '#ffd77a' },
];
export const item = (id) => ITEMS.find((i) => i.id === id);

const KEY = 'bt-neon.wallet';     // { coins, inv: {id: n}, paid: {level: n} }
const fresh = () => ({ coins: 0, inv: {}, paid: {} });
export function load() {
  try {
    const w = JSON.parse(localStorage.getItem(KEY));
    if (w && typeof w === 'object') {
      return { coins: Math.max(0, +w.coins || 0), inv: { ...w.inv },
        paid: { ...w.paid } };
    }
  } catch (_) { /* corrupt: start over */ }
  return fresh();
}
function save(w) {
  try { localStorage.setItem(KEY, JSON.stringify(w)); } catch (_) { /* */ }
}
export const coins = () => load().coins;
export const owned = (id) => load().inv[id] || 0;
export const ownsAny = () => ITEMS.some((it) => owned(it.id) > 0);
export const reset = () => { try { localStorage.removeItem(KEY); }
  catch (_) { /* */ } };

// Pay for a clear of level `id` with `medal`. Returns
// { amount, before, after }; amount is 0 when nothing new was earned.
export function payClear(id, medal) {
  const w = load(), want = PAY[medal] || 0, had = w.paid[id] || 0;
  const amount = Math.max(0, want - had), before = w.coins;
  if (amount) { w.coins += amount; w.paid[id] = want; save(w); }
  return { amount, before, after: w.coins };
}
// Buy one item. Returns true when the coins were there.
export function buy(id) {
  const it = item(id), w = load();
  if (!it || w.coins < it.price) return false;
  w.coins -= it.price; w.inv[id] = (w.inv[id] || 0) + 1; save(w);
  return true;
}
// Use one item from the inventory. Returns true when one was owned.
export function use(id) {
  const w = load();
  if (!(w.inv[id] > 0)) return false;
  w.inv[id]--; save(w); return true;
}
// Test/QA helper: set the wallet outright.
export function set(coinsN, inv = {}) {
  const w = load(); w.coins = coinsN; w.inv = { ...inv }; save(w);
}
