# Unlock celebrations, round 3

Order: the solved picture traces its CONSTELLATION (neon line through the
white balls, a chime per ball), then the LOCK (the board's square rings
turn and click open, celebration 07), then a DOOR opens with the board as
its lock (door styles from design/doors/). 3.4-4.1 s; tap skips. Mockups
only, nothing is wired into the game. Medal: later.

- `stage.js`: shared timeline and drawing. A version is a config:
  `play({ name, trace: {step, order: 'bfs'|'pen', hold}, hand:
  'fade'|'ride'|'rewind'|'key', lock: {mode: 'circle'|'notch'|'seq', dur},
  door })`.
- `doors.js`: door openings `{fn(k, g, o), dur, behind, sound, haptic}`.
- URL: `?tile=1` silent loop, `?t=<s>` frozen frame (seconds since the
  solve), `?bench=1` frame times via `window.perf()`.
- Hooks: `window.cel = { replay, skip, time, total, times, running, errs }`,
  `window.alignProbe` (grid vs board ball centres).

Performance (his phone lagged on rounds 2 and doors): one 2D canvas per
page, no WebGL, dpr cap 2 (1.25 in tiles), all glows are cached sprites or
offscreen layers made once per layout, no shadowBlur or CSS filters per
frame, typed arrays for per-frame state. The gallery runs ONE live iframe
(the tile nearest the middle of the screen, or the last tapped); the rest
show `posters/NN.jpg`.

The grid behind a door is drawn at the board's own pitch and phase
(`alignProbe`: board and grid centres agree within 0.003 px).
