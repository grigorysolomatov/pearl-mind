# Level colour palettes

Options `01.js` .. `14.js`. Each is a drop-in for
`design/neon-game/palette.js`: it exports
`paletteFor(id) -> { key, light, dark }` (disc drive values, the picture
ball is `light`). `01` is the game's current palette.

- `gen.mjs` writes 02-12 and `palettes.json` (names, reasons, CVD check).
- `gen13.mjs` writes 13 'Background family' and 14 'Background, quiet'
  from the menu background's own ball recipe (bg.js `hue()`, 11.25-degree
  diagonal steps, full saturation) and appends them to `palettes.json`.
  Run it after `gen.mjs`.
- `index.html`: all options as boards and lists.
- `lift.html`: the real level select over the menu background.

## Choosing a palette by URL: `?pal=NN`

`liftlib/palette.js` reads `?pal=NN` (two digits; anything else = `01`)
and loads `../NN.js`. It has the same export as the game's `palette.js`,
so any copied page code that imports `./palette.js` follows the URL.
It also exports `PAL` (the chosen number). Sprite keys are prefixed
with the number so canvas caches never mix palettes.

To reuse it from another page under `design/`:

```js
// in a copied lib next to the page (e.g. design/liftlook/lib/)
const q = new URLSearchParams(location.search).get('pal');
export const PAL = /^\d\d$/.test(q || '') ? q : '01';
const mod = await import(`../../palettes/${PAL}.js`);
export const paletteFor = (id) =>
  ({ ...mod.paletteFor(id), key: PAL + ':' + id });
```

Then replace that lib's `palette.js` with this file. Published paths
keep the same layout (`next/palettes/NN.js`), so the relative import
works on the site too.

## lift.html

`liftlib/` holds unedited copies of `design/neon-game/` lift.js and its
dependencies (visuals, liftsound, sfx, economy, engine, levels, bg.js,
base.css, game.css, vendor/board.js, fonts). Only two files differ:
`palette.js` (above) and `router.js` (a stub with `reducedMotion`).
`lift.js` stores its 'seen' keys under `bt-palettes.liftseen`, not
the game's key. Medal images are in `medals/` (lift.js loads them from
the page's folder).

Parameters:

- `pal=NN`: palette option (switcher: 13, 14, 08, 10, 01)
- `at=early|mid|late`: progress over the real campaign (3, 16 or all
  but 4 levels solved; the game's own unlock rule then opens floors)
- `view=level`: three of the open levels as boards on black, as the game
  shows them (the background fades out on the level screen). Tapping a
  room in the lift opens this view with that level first.

When the game's lift.js changes, copy it again into `liftlib/` and
re-apply the one-line `SEEN` key change.
