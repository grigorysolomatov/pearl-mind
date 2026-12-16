# Access granted (unlock2)

Win transitions after Grigory's verdict on design/unlock (12-16):
06 'Typed in the lock' (constellation + ACCESS GRANTED) opened the way
08 'Quiet glow' opens (four sections parting), some with 18's diamond.
No lock-ring rotation. Calm, 3.2-4.2 s from accept to black (about 2.6-
3.4 s from the ENTER press, tap anywhere to skip).

Gallery: index.html (one live tile, posters for the rest), list in
unlock.json `{n, file, name, desc}` (`file: null` = coming).
Published: next/unlock2/ (+ next/unlock2-gallery.html redirect).

## Contract (card B: versions 11-20)

A version is `NN.html` importing `./stage.js?v=ag1` and calling
`play(cfg)`; see the header of stage.js. New in unlock2:

- `['trace', { mode: 'trace'|'pulse', step, rise, hold }]`: 'pulse'
  lights the whole picture at once (glow), 'trace' draws each
  component in turn.
- `['readout', { where: 'lock'|'top'|'key', reveal: 'typed'|'fade'|
  'centre', col: 'light'|'rainbow'|'cyan'|'pink', ride, hold }]`;
  `ride: true` paints the words on the door so they split and leave
  with the sections. Every version must show ACCESS GRANTED.
- `['vanish', { style: 'shrink'|'drop'|'suck'|'rise'|'fade'|'pop',
  order: 'center'|'outer'|'rows'|'cols'|'dark-first'|'spiral', ... }]`.
- `door: { kind: 'wedges'|'quarters'|'diamond', dur, spread, twist,
  lag, order: [4 ranks], push, beyond }`: four sections part (wedges =
  08, quarters = cross seams, diamond = 18's frame).
- `key: { label, mode: 'arm'|'always'|'hold', press, lit: 'rainbow' }`
  or `null` (auto accept).
- `hue` (0..1) turns the door's rainbow lattice; `wave: 'accept'` lights
  the lattice on accept instead of with the readout; `waveSpeed`.
- Door look: black, a rainbow lattice of neon discs at the board pitch
  (the 'Turning wheel' look), rainbow tube frames and seams. No panels,
  metal, scanlines or grids. `cfg.lights: true` brings back amber bolts.

## Invisible balls (fixed in stage.js)

Cause: before the last move lands (t < 0) lit balls follow the START
picture, but the trace order `C.at` only lists balls of the TARGET
picture. A lit ball outside the target got `C.at.get(i) = undefined`,
so its glow became NaN, its size NaN, and `drawImage` silently drew
nothing until t = 0 (when the target takes over). The intro fade from
black also hid the very first frames. Fix: trace glow only for balls in
`C.at`; `spr()` skips non-finite sizes; the black fade now runs only at
the loop seam, never on first start or Replay.

## Checks

- `cel.pix()` counts board cells with a lit centre pixel; with
  `cel.inspect().balls` it must be 49 at frame 0 and 100 ms.
- `qa.py` (beats, durations, one live tile) and `inputqa.py` (phone and
  desktop sizes, real pointer skip/replay/loop, WebAudio):
  `SHOTS=<dir> URL=http://127.0.0.1:8187/design/unlock2 uv run
  --no-project --with websockets qa.py`. NUMS selects versions.
- Posters: `NN.html?tile=1&t=.05` at 412x860 into posters/NN.jpg.
