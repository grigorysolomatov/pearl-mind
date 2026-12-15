# Ball Twister · playable neon preview

Public: https://grigorysolomatov.github.io/pearl-mind/next/neon-game/

An isolated full-game presentation in the Vertical-passage framework. It does not
replace the existing root or next game. No files in `design/nav/` were edited.

## Included

- Turning-wheel backdrop, Tilt Neon type and stationary soft dark oval.
- Current Learn, Play and UTC Daily start→target levels and solution data.
- Tap a pivot, drag continuously, snap/flick, or use the curved turn buttons.
  Quick turns retain the existing 450 ms pace. Circular rigid-block motion.
- Net-block move counting, free no-ops, manual cancellation, unlimited Undo,
  Restart, guided Learn, optional developer solution playback.
- Solve glow and the existing escalating picture-burst celebration; Motion
  off or `?fw=off` suppresses fireworks. No ambient in-level animation.
- Submit, medal receipt, Retry, Next, Share, own-run histogram and real shared
  score-service integration. No fabricated player distributions. Local runs
  stay available when the score service is offline.
- Available-only lists: Learn opens sequentially, Play uses the existing
  three-branch progression. No locks, hidden totals or level numbering.
- Sound, vibration, motion and Open all levels settings; Escape, browser
  back/forward, menu swipe-back, focus restoration and persistent progress.

Random Shuffle/Release is intentionally not restored: it is retired in the
current game. Levels open on their designed start picture.

## Storage and reset

Progress and settings use `bt-neon.*`, separate from `pm.*` / `bt-nav.*`.
Settings → Reset preview progress → tap again clears only neon level records
and disables Open all levels. It does not delete original-game progress or
server histograms. When present, the existing `pm.cid` anonymous identity is
reused so a player is not counted twice across presentations.

`?dev=1` opens every level (read-only score transport). Open all levels also
suppresses shared submissions. `?best=1` reveals the optimum on receipts;
ordinary players never see it. Automated browsers do not submit test solves.

No service worker is registered. Local imports/styles have `v=neon4` cache
keys. The live build is a snapshot; future level changes must update this
folder's `levels.js` as well.

## Verification

```
node --test design/neon-game/*.test.mjs
GPU=1 uv run --no-project --with playwright python design/neon-game/qa.py
uv run --no-project --with playwright python design/neon-game/qa-extended.py
sudo sh tools/check-one-ball.sh
```

`URL` overrides the target and `SHOTS` the screenshot/report directory.
The browser checks use real touch taps and pointer drags, not solve hooks.
Extended checks cover half/full turns, manual cancellation, Undo, Play
solution replay using UI arrows, Retry, branch unlocking, browser forward,
reset and 360×640 / 390×700 / 412×860 / 1280×800 layouts. Test transport
fixtures in scores.test.mjs are explicitly synthetic unit fixtures only;
production reads the existing service.

Known verification limits: desktop Chromium mobile emulation, not a physical
Safari/Android finger test; vibration and physical sound output need a phone
check. Server POST formatting is unit-tested without adding bogus player
records; live shared data is checked read-only. Shared histograms appear
only when there are at least three other players.

Performance: thumbnails and pair templates warm during idle. The final
content stagger is 246 ms maximum; measured wall-clock numbers are in the
attached QA reports (system load can add scheduling latency). The background
stops drawing behind a level, instead of wasting GPU/CPU behind black.

## Publishing and rollback

The guarded block added to `~/.hermes/scripts/publish-pearl-mind-next.sh`
archives `design/neon-game`, copies it to `next/neon-game/`, and creates
`next/neon-game.html` as a redirect preserving query parameters. Publish
committed HEAD only. Only the separate public pearl-mind repo is pushed.

To remove this preview, remove that guarded block and republish. No current
game code changes need reverting. Source copies: board.js from src/core;
levels.js, scores.js and fireworks.js from src/pearls; router/sfx/base from
design/nav; background from design/menus. Font license: fonts/OFL.txt.
Sounds are synthesized in sfx.js, with no third-party sound recordings.