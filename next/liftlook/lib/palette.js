// Palette choice applies to every new look, not the unchanged reference.
// Snapshots from design/palettes keep this gallery independently deployable.
const q = new URLSearchParams(location.search);
const raw = q.get('pal') || '13';
const chosen = /^(0[1-9]|1[0-4])$/.test(raw) ? raw : '13';
const reference = /(?:^|\/)00\.html$/.test(location.pathname);
const module = await import(reference ? './palette-current.js'
  : `./palettes/${chosen}.js`);
export const paletteId = reference ? 'current' : chosen;
document.documentElement.dataset.palette = paletteId;
export function paletteFor(id) {
  const p = module.paletteFor(id);
  return { ...p, key: paletteId + ':' + p.key };
}
