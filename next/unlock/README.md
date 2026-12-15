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
beats, errs, running}. Posters: `?tile=1&t=.05` at 412x860.
