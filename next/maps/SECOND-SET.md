# Maps 11–20

These are standalone presentation options, not a replacement for the game.
All state and input use the existing map kit. The second set adds contour
islands, hex chambers, braided lanes, isometric terraces, drawer rails,
flower safes, horizontal portals, circuit sockets, a pannable bubble
atlas, and descending waves.

`second-kit.js` shares geometry and viewport culling. Every layout and
path receives only `kit.visible()`, and connections require a visible
parent. No future placeholders or paths are painted. Black space beyond
existing shapes is intentionally empty. Tube strokes use layered strokes,
not shadow blur. Sprite colours are stable, so their cache is bounded.
The drawing canvas inherits the kit's DPR cap of 2.

The braid uses three fixed, permuting lanes: sine positions were rejected
after screenshot review because adjacent vault hit areas overlapped.
Posters capture the settled reveal rather than its empty middle frame.

## Reproduce QA

Run with `uv run --no-project --with websockets python`:

- `qa-second.py`: all ten options at 393x851; early/late leak audit,
  reveal, real pointer tap into the level placeholder and screenshots.
- `qa-input-second.py`: 360x640 and 1280x800; exact visible/hotspot keys,
  real pointer pan (must not open a level), demo preset and unlock taps,
  screenshots, and all 20 gallery slots with at most one live iframe.

Set `SHOTS` to an output directory and `URL` to the local or published
maps folder. Each runner allocates its own port, starts one nice'd browser,
and terminates it in `finally`. Run the scripts sequentially.

Screenshots were reviewed at early, late and mid-reveal states, plus
small-phone and desktop settled states. No actual phone finger test or
phone frame-rate measurement was performed; 60 fps is a design target,
not a measured claim.
