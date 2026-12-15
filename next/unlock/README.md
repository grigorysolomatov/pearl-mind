# Unlock transitions (design/unlock -> next/unlock/)

Level solved -> balls disappear -> door opens. Each NN.html calls
`play(cfg)` from stage.js; nothing else. Gallery: index.html reads
unlock.json ({n, file, name, desc}; file null = 'coming'), posters in
posters/NN.jpg, ONE live iframe (`NN.html?tile=1`) at a time.

Contract (see the header of stage.js for all options):

    play({
      key: null | { label, mode: 'arm' | 'always' | 'hold', press },
      seq: [['trace'|'glow'|'readout'|'rings'|'vanish'|'door', opts]],
      door: { kind: 'wedges'|'iris'|'split'|'lift'|'shutters'|'swing'
              |'vault', dur, push, beyond },
    })

Times are seconds since the last move lands (t=0). The stage plays the
last move of 'Two = Three' (a half turn) before t=0, then the phases in
order. A version may add a new door kind in leafShapes() or a new phase
in compile()/draw(); keep the perf rules: one 2D canvas, dpr cap 2
(1.25 in tiles), cached sprites/layers only, no shadowBlur, no CSS
filters, no per-frame gradients.

URL: ?tile=1 silent loop, ?t=<s> one frozen frame (drawn once),
?bench=1 + perf(). Hooks: window.cel = {replay, skip, time, total,
beats, errs, running, hold(t), inspect}. Posters: `?tile=1&t=.05` at 412x860.

Second set (11–20): doors2.js adds counterweight, chevron, zipper,
fan, quarters, bifold, dropgate, diamond, curtain and pinwheel releases.
Each opens in roughly three seconds after the last move. All lock
balls are gone before any door motion. Static seams use both inset
sides, clipped to each leaf; bolts must belong to painted material.

These are choreographed last-move and key-state demonstrations, not
full playable levels: the last move, refusal, press and hold are
scripted; real taps skip, replay and enable sound. No chosen transition
is wired into neon-game. Sound/haptics need a user gesture.

Tests: `node design/unlock/doors2.test.mjs` checks geometry. qa.py takes
beat screenshots, checks all ten timelines and the single live tile;
inputqa.py checks all 20 at phone/desktop sizes and real pointer
skip/replay, loop restart and WebAudio activation for 11–20. Run with
`uv run --no-project --with websockets <script>`, setting URL to the
local or published gallery and SHOTS to an output folder. One browser,
nice 19, closed on exit. Input tests mute system output for quiet hours.
Physical phone audio/haptic quality still needs human review.
