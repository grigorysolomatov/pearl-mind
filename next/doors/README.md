# Door versions (every level is a door you unlock)

Twenty door backgrounds for the neon Ball Twister, each with its opening
animation after the solve, shown as a gallery of phone frames. Published
as `next/doors/` (redirect `next/doors-gallery.html`) by
`~/.hermes/scripts/publish-pearl-mind-next.sh`; the whole folder is
copied, so new files here need no script change.

## Files

- `index.html`: gallery. Reads `doors.json`; slots 1-20; a slot without
  an entry shows "coming". Tiles are lazy iframes of `NN.html?tile=1`
  (412x860 scaled). Mute toggle shared with every page (localStorage
  `bt-cel.sound`, '0' = off).
- `doors.json`: `[{ "n": 11, "file": "11.html", "name": "...",
  "desc": "one line" }, ...]`. Add your entries; keep 1-10.
- `stage.js`: shared stage (header, solved board of 'Two = Three' as
  flat neon discs in that level's own colours, the shared lock
  acknowledgement, what is behind the door, loop/skip/replay, sound,
  haptics). `level.js`: the level. `sfx.js`: WebAudio voice (copy from
  celebrations). `fonts/`: Tilt Neon (OFL).
- `NN.html`: one door each, self-contained apart from the shared files.
  Copy `01.html` as the template.

## Timeline

`t` = seconds since the solve. `t < 0`: idle, door closed (2 s in
tiles). `0 .. LOCK` (1.05 s): shared lock acknowledgement drawn by the
stage, every door gets it for free: the board's three square rings make
one full turn (inner first, alternating), a latch click. Then the door
opens over `dur` seconds; `o` = opening progress 0..1. Tiles then hold
1.3 s, fade, reset.

## Contract for a door (NN.html)

```js
import { play, mix, clamp, ease, seg, hue, LIT, DARK, EDGE, ACC, WARM }
  from './stage.js';
play({
  name: 'Short name', dur: 1.9,     // opening seconds (0.9-2.2)
  behind: 'grid',                   // 'grid' | 'light' | 'corridor' | 'none'
  door(k, g, o, t) {},              // draw the door (o = 0 closed .. 1 open)
  ball(k, b, o, t) {},              // optional, after the lock: per-ball
                                    // { dx, dy, s, col, a, glow, hide }
  over(k, g, o, t) {},              // optional, above the balls
  sound(s, k) {},                   // times from the start of the opening
  haptic: [ms, pause, ...],         // appended after the lock's pattern
});
```

- `door()` must draw an OPAQUE door over the whole screen at `o = 0`
  (fill `#010103`), leaving the board square free so the board shows;
  `k.housing(a)` draws the lock frame round the board (opaque dark
  square + dim outline; the balls are drawn on top of it). What is
  behind (`behind`) is drawn first and is revealed by whatever the door
  stops covering. The board balls are drawn after `door()`, on top.
- `seg(o, a, b, f = ease.inOut)`: eased progress of the sub-step a..b.
- Kit `k`: `W, H, cell, size, cx, cy` (board centre), `half(m)` = half
  side of the board square + margin m cells (use `half(.55)` for the
  lock opening), `balls` (`{ r, c, i, lit, x, y, d, ring }`), `hdr`
  (bottom of the header text), `leaf(pts, dx, dy, fn)` (moving part:
  dark polygon in closed coordinates, shifted, `fn()` draws its details
  clipped to it), `fill(path)`, `stroke(path, col, a, w)`, `line(x1, y1,
  x2, y2, col, a, w)`, `housing(a, m)`, `glow(x, y, r, col, a)`,
  `disc(x, y, cell, col, a, glow)`, `outsideBoard(fn)`, `rgb(col, a)`.
- Sound `s` (null when muted, never in tiles): from sfx.js `tone`,
  `glass`, `pad`, `noise`, `thump`, plus `hiss(at, dur, g)`,
  `servo(at, dur, g, f)`, `latch(at, g)`. Gains <= ~0.1: quiet.

## Taste (Grigory)

Very mild: thematic hint, never dominating. Door lines dim (alpha .1-.3,
1-1.5 px, `EDGE` steel-cyan, `ACC` violet for one accent), low contrast,
no busy texture, no flashing, no shimmer. The board stays the readable
focus; nothing over the header. Calm motion, in-out easing.

## Modes and tests

- `?tile=1`: loops, silent, no buttons (gallery).
- default: idle 1.5 s, then opens once; tap while idle opens, tap during
  the opening skips to open; Replay closes and plays again.
- `?t=<s>`: frozen frame (`t = -1` idle, `t = LOCK + x` = x s into the
  opening).
- `window.door = { replay(), skip(), close(), time(), running(), errs }`.
- Verified for 01-10: frames at idle and 0.5 / 1.2 / 2 s into the
  opening at 393x851 in headless chromium, zero console errors.

## Second set (11-20)

`11.html` through `20.html` import `second-set.js`, which supplies ten
independent mechanisms without changing the stage or the playable game.
The openings take 1.75-1.9 s after the shared 1.05 s lock acknowledgement.
All board balls stay stationary during the door opening.

Verified in Chromium: frozen idle and 0.5/1.2/2 s opening frames at
393x851; actual CDP pointer start, skip and Replay events; sound-enabled
scheduling; layouts at 393x851, 360x640 and 1280x800; all twenty gallery
entries present. Canvas draw instrumentation checks the settled disc
centres against the board lattice, with a 0.5 CSS-pixel tolerance.
Sound timbre, physical-phone haptics and real-phone performance still
need a human check. No OS reduced-motion gate is introduced.

Seam strokes must use `outsideBoard` even inside a clipped door leaf:
leaf clipping alone does not prevent a seam crossing the lock's balls.
A screenshot test must assert `window.door` exists before accepting an
empty error list; an unavailable local server otherwise looks successful.
