# Ball Twister · playable neon preview

Public: https://grigorysolomatov.github.io/pearl-mind/next/neon-game/

An isolated full-game presentation in the Vertical-passage framework. It does not
replace the existing root or next game. No files in `design/nav/` were edited.

## Included

- Turning-wheel backdrop, Tilt Neon type and stationary soft dark oval.
- One campaign (Play) and UTC Daily start→target levels and solution data.
  No Learn menu (12-16): the campaign starts with level zero 'Line' on
  floor G, the only level with tap/drag tips (`TIPS` in game.js), then the
  two old Learn levels as ordinary vaults B1, B2, then the Play list
  (`CAMPAIGN`/`LEAD` and `migrateSeen()` in tree.js; `qa-campaign.py`).
- Tap a pivot, drag continuously, snap/flick, with the original wooden wheel geometry and timing.
  Quick turns retain the existing 450 ms pace. Circular rigid-block motion.
- Net-block move counting, free no-ops, manual cancellation, unlimited Undo,
  Restart, guided level zero, optional developer solution playback.
- Solve glow, then the unlock celebration; Motion
  off or `?cel=off` suppresses the unlock celebration (celebrate.js,
  port of celebrations3/04: trace, ring lock, neon airlock; tap skips). No ambient in-level animation.
- Submit, medal receipt, Retry, Next, Share, own-run histogram and real shared
  score-service integration. No fabricated player distributions. Local runs
  stay available when the score service is offline.
- Available-only lists: the campaign's first three levels open one by
  one, then the existing three-branch progression. No locks, hidden totals or level numbering.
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

No service worker is registered. Local imports/styles have `v=neon5` cache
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
solution replay using wheel drags, Retry, branch unlocking, browser forward,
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
## Phone fix round

Vertical passage (ported in 3e89808) moves the screen content together,
with Back/Settings excluded. Bottom controls now use fixed left/right
margin centering, independent of animation transforms. The wheel uses
100-unit radius, 5-unit outer / 4-unit pivot strokes, a 480 ms grow and
380 ms shrink, including closing on solve. Its pivot ring hugs the neon
ball core; no circular arrow controls remain. Quick swipe timing stays
450 ms; slow drags keep continuous circular motion.

`qa-fixes.py` checks nine navigation round trips at both 412x860 and
393x851 (DPR 2.75), exact Settings rectangle equality, centered Back,
forward/reverse mid-transition offsets, and the wheel grow animation.
Screenshots and measurements use real input in Chromium, not a physical
phone. The original persistent offset was not reproduced on a stable old
build: another session committed Vertical passage during the first probe.
Cache graph is now neon5; this preview has no service worker.

## Play = service lift (neon20)
`lift.js` (from maps3/01 'Service lift', flipped): shaft + car on the LEFT
is the scroll bar (drag the car, or the map), vault rooms B1, B2 ... show
start -> target, floor number + medal + best on the right. Tap a room: eased
ride (hum + chime, `liftsound.js`), doors, then the level. Back from a Play
level parks the car at that floor. Only open levels are drawn or in the DOM;
the shaft fades to black below the last open floor; a newly opened room
reveals once (`bt-neon.liftseen`). `LIFT_PLAY` in tree.js (false = old list).
QA: `uv run --no-project --with playwright python design/neon-game/qa-lift.py`
(fresh progress, real-input win, reveal, car floor, no-leak, console errors).

## Safehouse shop + hints (12-16, neon22)
- `economy.js`: wallet in localStorage `bt-neon.wallet`; `SHOP_NAME`
  (working title Safehouse, one constant); first clear pays by medal
  (bronze 30, silver 50, gold 100, diamond 150), replays pay only the
  upgrade; items pick 10 / decoder 30 / ghost 80.
- `lift.js`: the shop is the stop above G (`LO = -1`, label `$`), a
  `button.shopdoor[data-shop]` (not a vault); riding there opens `shop`.
- `shop.js` + `shop.css`: design/shop/01 without its header picture.
- `hints.js`: gadgets play stored `levels.js` solution moves only when
  the board is on that path; otherwise the player is offered a rewind
  (undo) to the last on-path position first. No live solving.
- `game.js`: gadget buttons under the board only for owned items.
- Tests: `node --test` (shop.test.mjs) and `qa-shop.py` (real taps).
