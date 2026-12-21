# Lift looks (design/liftlook)

Twenty looks for the neon game's Play screen (the service lift), same
structure, more elegant. 00 = the game today, for reference.
Live: https://grigorysolomatov.github.io/pearl-mind/next/liftlook/

## Brief (Grigory, 12-21)

The level select looks "a little bit too weirdly sharp and simple".
Make it more elegant and pleasant; the overall shape is fine. Keep: the
shaft + car on the LEFT doubling as scroll bar, one vault per open level
with start -> target, floor / medal / best on the right, the shop stop
above G, Line at G, ride + doors, the no-reveal rule (nothing past the
frontier). Change only aesthetics: line weights, rounding, softness,
depth, spacing and type rhythm, colour harmony, light, subtle motion.
Use the game's neon vocabulary: flat glowing discs, soft rounded neon
tubes, Tilt Neon, pink / cyan / amber + level colours, soft dark regions,
frosted glass like the result screen ('Luminous glass').
Avoid: grey / metal panels, thin hard panel lines, scanlines, retro
grids, 80s palette, flashing / shimmer, per-frame shadowBlur.
Calm, phone first (393x851), smooth (one canvas, dpr <= 2).

## Files

- `NN.js` one version; `NN.html` is generated (`python3 gen.py`).
- `looks.json` manifest: `{n, file, name, desc}`; `file: null` = coming.
- `index.html` gallery: numbered tiles, one LIVE tile (iframe) at a time,
  the others show `posters/NN.jpg`.
- `lib/lift.js` fork of `neon-game/lift.js` (neon22): behaviour
  unchanged, drawing delegated to a look object.
- `lib/look00.js` the current look, verbatim; versions spread it.
- `lib/parts.js`, `lib/soft.js` shared parts and cached soft primitives.
- `lib/harness.js` the page: background, title, Back, router with the
  game's Vertical passage, real campaign data, presets, placeholder
  level and shop screens.
- `shoot.py` QA, `posters.py` posters.

## Contract for versions 11-20

1. One file `NN.js` per version, nothing else per version:

   ```js
   // NN Name: one or two lines on the idea.
   import { run } from './lib/harness.js';
   import LOOK00 from './lib/look00.js';
   import { ... } from './lib/parts.js';
   const look = { ...LOOK00, /* hooks you replace */ };
   run(look, { n: NN, name: 'Name' });
   ```

   Then add the entry to `looks.json` (replace the `coming` stub, set
   `file: "NN.html"`, a short `name`, one-line `desc`) and run
   `python3 gen.py`.
2. Do NOT edit `lib/lift.js`, `lib/harness.js`, `lib/look00.js` or any
   existing version. If a hook is missing, add a new helper to a NEW file
   `lib/partsB.js` (or inside your `NN.js`).
3. Hooks (all receive `K`, see the top of `lib/lift.js`):
   `backdrop`, `room(K, n, k, r)` (r.p = frame draw-in, r.s = contents;
   honour both, the reveal depends on them), `shop`, `ground` (unused),
   `shaft(K, fr)`, `car`, `frontier(K, fr)` (MUST fully black out below
   `fr`: no hint of deeper floors), `chrome` (screen space), `hud`
   (floor readout above the shaft). Data: `geom` overrides (`FH`, `SW`,
   `SX`, `inset`, `reward`, `pairMax`), `pair` (preview tile style, give
   it a unique `key`), `under: true` + `css` for DOM layers under the
   canvas (backdrop-filter glass, see 01), `idleFps`.
   `K.box(k)` gives `{x0,y0,x1,y1,my,wd,ht,px,rx}` (pair centre `px`,
   reward column `rx`); `K.near(k)` 0..1 car proximity; `K.hereOf(k)`;
   `K.pulse(period, amp)` (0 under reduced motion).
4. Performance: expensive things (blur, gradients) only through cached
   sprites (`slab`, `haloRect`, `fillCard`, `gradRing`, `K.glow`,
   `K.cache`). No `shadowBlur`, no `ctx.filter` per frame, dpr stays 2.
5. Keep: car on the left in the shaft, vault taps, the pink 'current'
   accent (pink = you are here), medal coins (`K.coin`), `best N`, Tilt
   Neon, the shop stop at `K.LO` with name, line, wallet.
6. Directions already taken (do not repeat): 01 Frosted glass, 02 Velvet
   (no outlines), 03 Pearl string, 04 Arches, 05 Open line, 06 Lantern
   (warm), 07 Halo cards, 08 Twin tones (gradient tubes), 09 Bubble shaft,
   10 Quiet gallery (taller floors, no frames). Ten clearly different
   new ideas, e.g. aquarium depth / bokeh, moonlit (cool, low contrast),
   neon signage typography, ribbon or rounded-wave dividers, layered
   parallax glass, dome or porthole windows, tiled-disc mosaic frames,
   twilight gradient by depth, compact two-line cards, soft 3D (inner
   light + rim). Each must still read clearly at 393x851.
7. QA before publishing (one browser, nice'd, close after):

   ```
   python3 ../../serve.py 8297 &   # from design/liftlook, repo root served
   NUMS=11,12 nice -n 19 uv run --no-project --with playwright python shoot.py
   NUMS=11,12 nice -n 19 uv run --no-project --with playwright python posters.py
   ```

   `shoot.py` does real taps: vault -> ride -> doors -> placeholder ->
   Back, shaft drag, shop stop, +1 reveal; fails on any console error.
   Look at the shots in `$SHOTS` (default scratch/liftlook) and fix what
   looks off. Then commit only `design/liftlook/` paths and run
   `~/.hermes/scripts/publish-pearl-mind-next.sh`.

## Second set and palette comparison

Versions 11–20 use `lib/partsB.js` for quiet shared chrome; each `NN.js`
owns its silhouette and room drawing. 11 Tide pools, 12 Moon recess,
13 Neon address, 14 Satin ribbon, 15 Suspended layers, 16 Observatory,
17 Light inlay, 18 Dusk descent, 19 Pocket vaults, 20 Soft porcelain.
The shared chrome masks scrolling floors under the title and Back.
All input, unlock ordering, travel and doors still use the unedited
scaffold engine; nothing is installed in `design/neon-game/`.

`?pal=NN` accepts palette 01–14; the default is 13, Background family.
Palette 00 is not an option. The **look** numbered 00 always retains the
original palette and drawing, even when the gallery palette is changed.
`lib/palettes/` contains independent snapshots of `design/palettes/NN.js`;
refresh these together if the source palettes change. Palette 13 and 14
use the background shader's smoothstep rainbow and diagonal hue spacing.
The gallery offers 13 / 14 / 08 and uses matching static posters, including
on phones; its only iframe gets the same query. Other palette URLs work
on individual version pages. No game progress is changed.

`gen.py` writes an import map for the palette module with `version.json`'s
cache key, so a visitor to the earlier 01–10 gallery sees the new palette
without manual cache clearing. The drawing and harness files are intact.

QA commands (run serially, not simultaneously):

```
NUMS=0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20 \
  nice -n 19 uv run --no-project --with playwright python shoot.py
nice -n 19 uv run --no-project --with playwright python postersB.py
nice -n 19 uv run --no-project --with playwright python qaB.py
```

`shoot.py` covers rides, doors, Back and shaft drag. Read `report.json`
and require every `ok` (the inherited shooter itself does not fail its
process for recorded failures). `qaB.py` fails closed: real touchscreen
preset, unlock, G and shop taps; exact visible/frontier keys; DPR cap;
393x851, 360x740 and 1280x900 screenshots; all 21 tiles including 00;
exactly one live tile while scrolling; palette controls and error logs.
`postersB.py` builds separate posters for 13 / 14 / 08 and rejects console
errors or a wrong palette. Set `URL` for the live site and `SHOTS` for
external evidence. All browser processes must be nice'd and closed.
