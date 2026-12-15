# Celebration versions (level-solved reward)

Twenty versions of the level-solved celebration for the neon Ball
Twister, shown as a gallery of phone frames. Published as
`next/celebrations/` (redirect `next/celebrations-gallery.html`) by
`~/.hermes/scripts/publish-pearl-mind-next.sh`; the whole folder is
copied, so new files here need no script change.

## Files

- `index.html`: gallery. Reads `cel.json`; slots 1-20; a slot without a
  `cel.json` entry shows "coming". Tiles are iframes of `NN.html?tile=1`
  (412x860 scaled), created only while on screen. Mute toggle shared with
  every page (localStorage `bt-cel.sound`, '0' = off).
- `cel.json`: `[{ "n": 11, "file": "11.html", "name": "...",
  "desc": "one line" }, ...]`. Add your entries; keep 1-10.
- `stage.js`: shared stage; `level.js`: the solved board ('Two = Three'
  target); `sfx.js`: WebAudio voice; `bg.js`: copy of
  `design/menus/bg.js` ('Turning wheel'), never edit it; `fonts/` Tilt
  Neon (OFL); `medals/` coin art from neon-game.
- `NN.html`: one celebration each, self-contained apart from the shared
  files above. Copy `01.html` as the template.

## Contract for a celebration (NN.html)

```js
import { play, mix, clamp, ease, hue, rng, LIT, DARK, PINK, AMBER }
  from './stage.js';
import { PENTA } from './sfx.js';
play({
  name: 'Short name', dur: 2.2,   // seconds until fully settled (1.5-3)
  panel: 1,                       // dark board backing while bg shows
  start(k) {},                    // optional, each (re)start
  under(k, g, t) {},              // optional, drawn below the balls
  ball(k, b, t) { return { dx, dy, s, col, a, glow, hide }; },
  draw(k, g, t) {},               // optional, drawn above the balls
  sound(s, k) {},                 // schedule notes from t = 0
  haptic: [ms, pause, ms, ...],   // navigator.vibrate pattern
});
```

- `t` is seconds since the solve, clamped to `dur` once settled (and
  after a tap-through), so every function must render the settled state
  at `t = dur`: plain solved board, background hidden (`k.bg(0)`).
- `b`: `{ r, c, i, lit, x, y, d }` for all 49 balls (`d` = distance
  from the centre in cells). `ball()` returns null for "unchanged";
  sizes are in board cells.
- `k`: `W, H, cell, size, cx, cy` (board centre), `balls`, `pic` (lit
  balls), `bgCell` (background grid spacing in px), `tier` and `medals`
  (`?medal=bronze|silver|gold|diamond`, default gold), `disc(x, y,
  cell, col, a, glow)` (the flat neon disc), `ring(x, y, rad, col, a,
  w)`, `bg(v)` (background opacity 0..1, hidden by default), `text(s,
  a)` (caption under the board), `state` (cleared each start). Canvas
  `g` is in CSS px with 'lighter' compositing.
- Sound `s` (null when muted; never called in tiles): `glass(f, at,
  dur, g)`, `tone(f, at, dur, g, type)`, `pad(f, at, dur, g)`,
  `noise(at, dur, f0, f1, g)`, `thump(at, g)`. Keep gains <= ~0.17;
  quiet and pleasant, pentatonic `PENTA`.
- Haptics run only after the player has tapped (browsers block them
  otherwise).

## Modes and tests

- `?tile=1`: loops every 5 s, silent, no buttons (gallery).
- default: plays once ~0.7 s after load; tap anywhere skips to the
  settled state; Replay / Sound / All buttons at the bottom.
- `?t=<s>`: frozen frame for screenshots (bg.js reads the same `?t`,
  so the background freezes too).
- `window.cel = { replay(), skip(), time(), running(), errs }`; runtime
  errors in a celebration stop it and land in `cel.errs`.
- Verified for 01-10: screenshots at 0.3/0.8/1.5/2.5 s at 412x860 in
  headless chromium (Vulkan), real-tap gallery -> page -> Replay -> skip
  -> mute, zero console errors. Watch for: header overlap (keep effects
  below the logo, about `k.cy - k.size / 2`), JS `-x ** 2` (syntax
  error: write `-(x ** 2)`), a busy background behind the board.
