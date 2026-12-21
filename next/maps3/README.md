# Elevator maps (maps3)

Level select as a lift into a vault complex (from maps2 01 'Side hall').
Gallery: index.html, NN.html (written by gen.py from maps.json), NN.js.
Published as next/maps3/ (publish-pearl-mind-next.sh block).

## Contract for a version

```js
import { mapKit } from './lib/kit.js?v=maps3a';
import { lift, neonText, rr, PINK, CYAN, AMBER } from './lib/lift.js?v=maps3a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
lift(kit, { dir: 'down' | 'up', park: 'ground'?, FH, SW, PX, theme,
  ground, room, extra, shaft, car, hud, under, over, label });
```

- `dir: 'down'` = basement floors B1, B2 ... under G; `'up'` = tower
  floors 1, 2 ... over G. Floor k (1..M) = visible vault k-1 in unlock
  order; `park: 'ground'` starts the car at G, else at the open vault.
- The shaft is on the right (`sx0..sx1`); the car is the scroll thumb:
  its screen y maps the car position over the known floors only. Drag on
  the shaft = car follows the finger; drag on the map = scroll; wheel
  works; release snaps to a floor. Tap a vault = `goTo`: eased ride
  (smootherstep, 650 ms + 480 ms * sqrt(floors), max 2.6 s), servo hum,
  chime, doors 520 ms + air hiss, then `kit.enter(node)` (Vertical
  passage placeholder). Back closes the doors.
- Hooks get `x` = { kit, t, w, h, cam, pos, M, floors, sx0, sx1, yOf(k),
  doors, moving, front, dir, sgn, theme, label, FH, PX, carY, step } and
  rooms get `f` = { k, node, y, rect, rv: {p, s}, here }. Draw in world
  coordinates (the camera translate is applied); `hud` draws in screen
  coordinates. `lift(...).parts` exposes the default drawers to wrap.
- theme: { rail, car, cable (false = none), slab, frame: 'tube'|'dots',
  roomA, clearedA, roomRgb(node,k), labelRgb(node,k) }.
- Sound: lib/sound.js (hum, chime, doors), quiet WebAudio, only after a
  user gesture; silent in gallery tiles (?tile=1) and with ?mute=1.

## Rules (no-reveal, look, load)

- Never import lib/levels.js in a version; only `kit.visible()` (cleared
  + open vaults). No totals, no lock icons, no floors past the frontier:
  the shaft and rails end at `x.front` and `kit.voidBeyond` fades it.
- Preview arrows point RIGHT (start -> target), never down.
- Colours: menu neons PINK/CYAN/AMBER, `kit.hue`, and the level palette
  (lib/palette.js = the active set of design/neon-game/palette.js;
  palette 14 'Background, quiet' since neon23).
  No grey panels, scanlines, retro grids; no flashing, no per-frame
  shadowBlur; one canvas, dpr <= 2.
- Thumbs >= 72 px (ball core >= 6 CSS px at 393x851).

## QA

`NUMS=1,2 nice -n 19 uv run --no-project --with playwright python qa.py`
(393x851; early/late audit, real tap -> ride -> level -> Back, shaft
drag, reveal frozen 700 ms; shots in $SHOTS, default
~/.hermes/cache/scratch/maps3-qa). Poster:
`magick $SHOTS/NN-late.jpg -resize 412x -quality 70 posters/NN.jpg`.
One browser at a time, close after.

## Second set (11–20)

`second-set.js` supplies the ten room, shaft and cabin combinations;
`11.js`–`20.js` select them. These all park at G initially. Versions
14, 16 and 19 ascend; the other seven descend. Travel timing and sound
remain the shared engine's calm ride; different floor pitches change
spatial travel distance without changing the input contract.

`qa-second.py` adds asserted real-pointer checks at 360x740 and 1280x800:
exact visible/hotspot key equality, ground start, preset switches,
shaft dragging, ride → level → Back, WebAudio oscillator activation,
unlock reveal, DPR cap, and the complete gallery's one-live-tile rule.
Use `SHOTS=<directory>` for evidence, `NUMS=11,12` to limit versions,
and `URL=https://grigorysolomatov.github.io/pearl-mind/next/maps3` for
published verification. Run with `nice -n 19` as above.
The screenshots are synthetic pointer tests, not physical-phone tests.
