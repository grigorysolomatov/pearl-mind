// Palette chosen by URL for the palette previews: ?pal=NN loads
// design/palettes/NN.js (01 = the game's current palette.js). Same export
// as the game's palette.js, so lift.js and visuals.js run unchanged.
// Sprite keys carry the option number so caches never mix palettes.
const q = new URLSearchParams(location.search).get('pal');
export const PAL = /^\d\d$/.test(q || '') ? q : '01';
const mod = await import(`../${PAL}.js`);
export function paletteFor(id) {
  return { ...mod.paletteFor(id), key: PAL + ':' + id };
}
