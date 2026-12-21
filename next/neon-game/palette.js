// Level colours (12-21): picked per level id, stable across order.
// PALETTE 14 = 'Background, quiet' (design/palettes/14.js): colours from
// the menu background shader's own rainbow, deep dim other ball.
// 13 = 'Background family' (louder magenta dark balls); 'old' = the
// neon18-22 radiant pairs. Hidden ?pal=13 | 14 | old switches for one
// visit only (nothing is stored).
import * as P14 from './palette-14.js?v=neon23';
import * as P13 from './palette-13.js?v=neon23';
import * as POLD from './palette-old.js?v=neon23';

export const PALETTE = 14;                  // 14 | 13 | 'old'
const SETS = { 14: P14, 13: P13, old: POLD };
const q = typeof location === 'undefined' ? null
  : new URLSearchParams(location.search).get('pal');
export const paletteId = q && SETS[q] ? q : String(PALETTE);
const set = SETS[paletteId] || P14;
export function paletteFor(id) {
  const p = set.paletteFor(id);
  return { ...p, key: paletteId + ':' + p.key };
}
