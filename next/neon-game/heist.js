// Heist win sounds: the level win as a cool break-in (spy / lounge-jazz
// mood). Everything is synthesized with WebAudio; no samples, no quoted
// melodies. Six variants share one small instrument kit (upright bass,
// vibraphone, electric piano, muted brass, surf guitar, organ, brushes,
// hi-hat, finger snap, tumbler clicks, door air) and are scored onto the
// unlock's beats:
//   ENTER press -> tension (trace, tumbler ticks, typing)
//   -> ACCESS GRANTED sting (words complete) -> wedges part (bass + tail).
// Key of E minor; the tension walks up to B, the sting lands on E.
//
//   heistCue(ac, dest, t0, P, n, v)  schedule variant v (1..6); P are the
//     unlock beats (celebrate.js / stage.js compile()), t0 the context
//     time of P-time 0, n the traced balls. Returns { stop() }.
//   heistArm(ac, dest, t0, v)        the 'got it' note when ENTER lights.
//   gameBeats(n)                     the game's beats for n traced balls.
//   VARIANTS                         [{ n, name, desc }]
//   variantFromURL(def)              ?sfx=N (0 = the old glass sounds).
// Works with OfflineAudioContext (gallery renders, QA).

export const DEFAULT_SFX = 1;
export const VARIANTS = [
  { n: 1, name: 'Vault lounge', desc: 'Finger snaps and a walking bass up '
    + 'to B, tumbler ticks, a vibraphone E minor 9 on ACCESS GRANTED.' },
  { n: 2, name: 'Surf spy', desc: 'Tremolo surf guitar chugs on low E, '
    + 'a sliding minor-major-7 chord sting and a low twang bend.' },
  { n: 3, name: 'Brass swell', desc: 'Muted brass crescendo with a brush '
    + 'roll, a punchy stab with a fall-off, then a warm E major pad.' },
  { n: 4, name: 'Safecracker', desc: 'Near silence: heartbeat, one '
    + 'tumbler click per ball, a bolt clunk, a soft electric-piano chord.' },
  { n: 5, name: 'Caper bounce', desc: 'Bouncy octave bass, organ '
    + 'off-beats, a two-hit ba-DAH and a bass walk down (60s caper).' },
  { n: 6, name: 'Smoky exit', desc: 'Slow and smoky: a hazy C major 7 '
    + 'swell resolves to E major 9 on vibes, bass sliding up.' },
];
export function variantFromURL(def = DEFAULT_SFX) {
  const v = new URLSearchParams(location.search).get('sfx');
  if (v === null || v === '') return def;
  const k = Math.round(+v);
  return k >= 0 && k <= VARIANTS.length ? k : def;
}

// Loudness trims (from offline renders: equal RMS across variants).
const TRIM = [1, .8, 1.12, 1, 1.15, .9, .82];
const LEVEL = 0.45;

// unlock2/01 beats as the game compiles them (celebrate.js compile())
export function gameBeats(n = 11) {
  const P = { press: 0, acc: .1 };
  const tr = { o: { step: .043 }, t0: .1 };
  tr.te = tr.t0 + n * .043; tr.t1 = tr.te + .09;
  const vn = { t0: tr.t1 }; vn.t1 = vn.t0 + .34 + .03 * 7;
  const rd = { t0: vn.t1, o: { text: 'ACCESS GRANTED' } };
  rd.tt = rd.t0 + 14 * .045; rd.t1 = rd.tt + .18;
  const dr = { t0: rd.t1, t1: rd.t1 + 1.25 };
  Object.assign(P, { trace: tr, vanish: vn, readout: rd, door: dr,
    end: dr.t1 + .45 });
  return P;
}

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
const cache = new WeakMap();
function assets(ac) {
  let a = cache.get(ac); if (a) return a;
  const sr = ac.sampleRate;
  let seed = 12345;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 2 ** 32)
    * 2 - 1;
  const nb = ac.createBuffer(1, sr * 2, sr);
  const d = nb.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = rnd();
  // small dark room: decaying, lowpassed noise, slightly different L/R
  const len = Math.round(sr * 1.3);
  const ir = ac.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const x = ir.getChannelData(ch); let y = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      y += .3 * (rnd() - y);
      x[i] = t < .008 ? 0 : y * Math.exp(-t * 4.6) * .5;
    }
  }
  a = { nb, ir }; cache.set(ac, a); return a;
}

function kit(ac, dest, t0, level) {
  const { nb, ir } = assets(ac);
  const out = ac.createGain(); out.gain.value = level;
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -18; comp.knee.value = 10; comp.ratio.value = 3;
  comp.attack.value = .004; comp.release.value = .18;
  // phone speakers: nothing useful below ~70 Hz, keep the highs soft
  const hp = ac.createBiquadFilter(); hp.type = 'highpass';
  hp.frequency.value = 100; hp.Q.value = .8;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.value = 6500; lp.Q.value = .5;
  const dry = ac.createGain();
  const revIn = ac.createGain();
  const conv = ac.createConvolver(); conv.normalize = false; conv.buffer = ir;
  dry.connect(hp); revIn.connect(conv); conv.connect(hp);
  hp.connect(lp); lp.connect(comp); comp.connect(out); out.connect(dest);
  const T = (x) => t0 + x;
  const now = () => ac.currentTime;
  const ok = (at) => T(at) >= now() - .01;

  function env(e, at, g, a, dur, hold = 0) {
    e.gain.setValueAtTime(0, T(at));
    e.gain.linearRampToValueAtTime(g, T(at + a));
    if (hold) e.gain.setValueAtTime(g, T(at + a + hold));
    e.gain.exponentialRampToValueAtTime(1e-4, T(at + dur));
  }
  function send(node, rev) {
    node.connect(dry);
    if (rev) { const r = ac.createGain(); r.gain.value = rev;
      node.connect(r); r.connect(revIn); }
  }
  function trem(node, at, dur, rate, depth) {
    // amplitude tremolo on a gain node
    const tg = ac.createGain(); tg.gain.value = 1 - depth / 2;
    const l = ac.createOscillator(); l.frequency.value = rate;
    const lg = ac.createGain(); lg.gain.value = depth / 2;
    l.connect(lg); lg.connect(tg.gain);
    l.start(T(at)); l.stop(T(at + dur) + .05);
    node.connect(tg); return tg;
  }
  // one oscillator voice
  function v({ type = 'sine', f, at, dur, g, a = .005, hold = 0, glide = 0,
    glideT, det = 0, filt, rev = 0, tr }) {
    if (!ok(at)) return;
    const o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f, T(at)); if (det) o.detune.value = det;
    if (glide) o.frequency.exponentialRampToValueAtTime(f * glide,
      T(at + (glideT ?? dur)));
    let n = o;
    if (filt) {
      const b = ac.createBiquadFilter(); b.type = filt[0];
      b.frequency.setValueAtTime(filt[1], T(at)); b.Q.value = filt[2] ?? .7;
      if (filt[3]) b.frequency.exponentialRampToValueAtTime(filt[3],
        T(at + (filt[4] ?? dur)));
      n.connect(b); n = b;
    }
    const e = ac.createGain(); env(e, at, g, a, dur, hold); n.connect(e);
    send(tr ? trem(e, at, dur, tr[0], tr[1]) : e, rev);
    o.start(T(at)); o.stop(T(at + dur) + .05);
    return o;
  }
  function nz({ at, dur, g, type = 'bandpass', f, f1, Q = 1, a = .002,
    hold = 0, rev = 0 }) {
    if (!ok(at)) return;
    const s = ac.createBufferSource(); s.buffer = nb;
    const b = ac.createBiquadFilter(); b.type = type; b.Q.value = Q;
    b.frequency.setValueAtTime(f, T(at));
    if (f1) b.frequency.exponentialRampToValueAtTime(f1, T(at + dur));
    const e = ac.createGain(); env(e, at, g, a, dur, hold);
    s.connect(b); b.connect(e); send(e, rev);
    s.start(T(at), (Math.abs(at * 7.31) % 1.5)); s.stop(T(at + dur) + .05);
  }
  const k = {
    T, out,
    bass(m, at, dur = .5, g = .5, glide = 0) {
      const f = mtof(m);
      // phone speakers drop the fundamental: the body sits in the
      // 2nd-4th harmonics (a sawtooth through a closing lowpass)
      v({ type: 'triangle', f, at, dur, g: g * .7, a: .004, glide,
        filt: ['lowpass', 1300, 1, 380, .25] });
      v({ type: 'sawtooth', f: f * 2, at, dur: dur * .8, g: g * .32, a: .004,
        glide, filt: ['lowpass', 1100, 1.2, 420, .3] });
      v({ f: f * 3, at, dur: dur * .4, g: g * .1, glide });
      nz({ at, dur: .03, g: g * .18, f: 900, Q: 2 });          // finger
    },
    vibes(m, at, dur = 1.6, g = .2, rev = .5) {
      const f = mtof(m);
      v({ f, at, dur, g, a: .002, rev, tr: [5.2, .35] });
      v({ f: f * 4, at, dur: .22, g: g * .1, a: .001 });
    },
    rhodes(m, at, dur = 1.6, g = .2, rev = .35) {
      if (!ok(at)) return;
      const f = mtof(m);
      const c = ac.createOscillator(); c.frequency.value = f;
      const mo = ac.createOscillator(); mo.frequency.value = f;
      const mg = ac.createGain();
      mg.gain.setValueAtTime(f * 1.4, T(at));
      mg.gain.exponentialRampToValueAtTime(f * .12, T(at + .5));
      mo.connect(mg); mg.connect(c.frequency);
      const e = ac.createGain(); env(e, at, g, .004, dur);
      c.connect(e); send(trem(e, at, dur, 4.4, .25), rev);
      c.start(T(at)); mo.start(T(at));
      c.stop(T(at + dur) + .05); mo.stop(T(at + dur) + .05);
    },
    brass(m, at, dur = .4, g = .12, { a = .03, hold = 0, fall = 0, f0 = 500,
      f1 = 1700 } = {}) {
      const f = mtof(m);
      for (const det of [-7, 7]) {
        if (!ok(at)) return;
        const o = ac.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(f, T(at)); o.detune.value = det;
        if (fall) o.frequency.setValueAtTime(f, T(at + dur * .45));
        if (fall) o.frequency.exponentialRampToValueAtTime(f * fall,
          T(at + dur));
        const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = 1.6;
        b.frequency.setValueAtTime(f0, T(at));
        b.frequency.linearRampToValueAtTime(f1, T(at + a));
        b.frequency.exponentialRampToValueAtTime(Math.max(300, f1 * .45),
          T(at + dur));
        const e = ac.createGain(); env(e, at, g / 2, a, dur, hold);
        o.connect(b); b.connect(e); send(e, .3);
        o.start(T(at)); o.stop(T(at + dur) + .05);
      }
    },
    guitar(m, at, dur = .6, g = .14, { slide = 0, bend = 0, tr = [6.5, .55],
      mute = false, rev = .55 } = {}) {
      const f = mtof(m);
      if (!ok(at)) return;
      const o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 2 ** (slide / 12), T(at));
      if (slide) o.frequency.exponentialRampToValueAtTime(f, T(at + .07));
      if (bend) { o.frequency.setValueAtTime(f, T(at + dur * .25));
        o.frequency.exponentialRampToValueAtTime(f * 2 ** (bend / 12),
          T(at + dur)); }
      const b = ac.createBiquadFilter(); b.type = 'lowpass'; b.Q.value = 3;
      b.frequency.setValueAtTime(mute ? 900 : 2800, T(at));
      b.frequency.exponentialRampToValueAtTime(mute ? 300 : 650,
        T(at + (mute ? .08 : dur * .5)));
      const e = ac.createGain(); env(e, at, g, .002, mute ? .14 : dur);
      o.connect(b); b.connect(e);
      send(tr && !mute ? trem(e, at, dur, tr[0], tr[1]) : e, rev);
      o.start(T(at)); o.stop(T(at + dur) + .05);
    },
    organ(m, at, dur = .2, g = .1) {
      const f = mtof(m);
      [[1, 1], [2, .55], [3, .3], [4, .12]].forEach(([h, w]) =>
        v({ f: f * h, at, dur, g: g * w, a: .006, hold: dur * .5,
          det: h === 2 ? 6 : 0, rev: .25 }));
      nz({ at, dur: .015, g: g * .3, f: 2500, Q: 2 });           // key click
    },
    snap(at, g = .3) {
      nz({ at, dur: .06, g, f: 2300, Q: 3.5, a: .001, rev: .35 });
      nz({ at, dur: .02, g: g * .5, f: 1200, Q: 2, a: .0008 });
    },
    brush(at, dur = .25, g = .12) {
      nz({ at, dur, g, f: 2600, Q: .6, a: dur * .55, rev: .2 });
    },
    hat(at, g = .05, dur = .045) {
      nz({ at, dur, g, f: 5800, Q: 1.4, a: .001 });
    },
    snare(at, g = .2) {
      nz({ at, dur: .16, g, f: 1700, Q: .8, a: .001, rev: .3 });
      v({ f: 190, at, dur: .08, g: g * .6, glide: .8 });
    },
    tick(at, f = 1800, g = .12) {
      nz({ at, dur: .028, g, f, Q: 14, a: .0012, rev: .15 });
      v({ f: f * .5, at, dur: .022, g: g * .35, a: .001 });
    },
    clunk(at, g = .35) {
      nz({ at, dur: .09, g, f: 650, Q: 3, a: .001, rev: .2 });
      v({ f: 150, at, dur: .14, g: g * .8, glide: .6, a: .002 });
    },
    thump(at, g = .4) {
      v({ f: 115, at, dur: .3, g, glide: .5, a: .003 });
      v({ f: 230, at, dur: .12, g: g * .3, glide: .5, a: .003 });
    },
    air(at, dur, g = .12, f0 = 450, f1 = 1300) {
      nz({ at, dur, g, f: f0, f1, Q: .5, a: dur * .35, rev: .35 });
    },
    chord(fn, ms, at, ...rest) { ms.forEach((m) => fn(m, at, ...rest)); },
  };
  return k;
}

// ---- the six scores
function score(k, P, n, v) {
  const b = {
    p: P.press, tr0: P.trace.t0, step: P.trace.o?.step ?? .043,
    v0: P.vanish.t0, v1: P.vanish.t1, rd0: P.readout.t0, rdT: P.readout.tt,
    d0: P.door.t0, d1: P.door.t1, end: P.end,
  };
  const q = (b.rdT - b.p) / 4;                    // four beats to the sting
  const sw = q * 2 / 3;                           // swung off-beat
  const balls = (fn) => { for (let i = 0; i < n; i++)
    fn(b.tr0 + i * b.step, i / Math.max(1, n - 1)); };
  const typing = (g = .02) => { for (let i = 0; i < 14; i++)
    if (i !== 6) k.hat(b.rd0 + i * .045, g, .03); };
  const dd = b.d1 - b.d0;
  const EM9 = [55, 59, 62, 66];                   // G B D F#  (E minor 9)
  const EMM7 = [52, 55, 59, 63];                  // E G B D#  (minor-major 7)
  const EMAJ9 = [56, 59, 63, 66];                 // G# B D# F# (E major 9)

  if (v === 1) {                                  // Vault lounge
    k.snap(b.p, .3); k.bass(40, b.p, .45, .5);
    [40, 43, 45, 47].forEach((m, i) => {
      if (i) k.bass(m, b.p + i * q, q * .95, .45);
      if (i % 2) { k.snap(b.p + i * q, .28); k.brush(b.p + i * q - .05, .2,
        .07); }
      k.hat(b.p + i * q + sw, .045);
    });
    balls((t, u) => k.tick(t, 1500 + 900 * u, .09));
    typing(.018);
    k.chord(k.vibes, EM9, b.rdT, 1.9, .13);
    k.chord((m, t) => k.brass(m, t, .32, .07, { a: .015 }), [52, 59, 62],
      b.rdT);
    k.bass(40, b.rdT, 1.3, .6); k.thump(b.rdT, .35); k.snare(b.rdT, .12);
    k.air(b.d0, dd, .1);
    [59, 62, 66, 71].forEach((m, i) => k.vibes(m, b.d0 + .1 + i * .13, 1.2,
      .07, .6));
    k.bass(47, b.d0 + dd * .45, .3, .35); k.bass(40, b.d0 + dd * .62,
      1.3, .5);
    k.chord((m, t) => k.rhodes(m, t, 1.6, .06), [52, 55, 59, 62, 66],
      b.d0 + dd * .62);
    k.snap(b.d0 + dd * .62, .2);
  } else if (v === 2) {                           // Surf spy
    k.guitar(40, b.p, .7, .16, { slide: 2 }); k.bass(40, b.p, .4, .4);
    const riff = [40, 40, 43, 40, 45, 40, 43, 46];
    riff.forEach((m, i) => { if (i) k.guitar(m, b.p + i * q / 2, .14, .13,
      { mute: true, rev: .3 }); });
    for (let i = 1; i < 4; i++) k.hat(b.p + i * q, .035);
    balls((t, u) => k.tick(t, 1400 + 700 * u, .07));
    typing(.016);
    EMM7.forEach((m, i) => k.guitar(m, b.rdT + i * .012, 1.6, .075,
      { slide: -2 }));
    k.bass(40, b.rdT, 1.2, .55); k.thump(b.rdT, .3);
    k.brush(b.rdT - .12, .4, .12);
    k.guitar(40, b.d0 + .05, dd + .3, .14, { bend: -3, tr: [5, .6] });
    k.air(b.d0, dd, .11, 380, 1100);
    k.bass(47, b.d0 + dd * .5, .3, .3); k.bass(40, b.d0 + dd * .65, 1.2,
      .45);
    k.chord((m, t) => k.guitar(m, t, 1.4, .045, { slide: -1, rev: .7 }),
      [55, 59, 62, 66], b.d0 + dd * .65);
  } else if (v === 3) {                           // Brass swell
    k.tick(b.p, 1800, .1);
    k.chord((m, t) => k.brass(m, t, b.rdT - b.p - .02, .09,
      { a: b.rdT - b.p - .08, hold: 0, f0: 250, f1: 1300 }), [40, 47, 52, 55],
      b.p + .02);
    balls((t, u) => k.tick(t, 1300 + 1100 * u, .085));
    for (let i = 0; i < 10; i++) k.snare(b.rdT - .5 + i * .05, .02 + i * .006);
    typing(.014);
    k.chord((m, t) => k.brass(m, t, .42, .11, { a: .012, fall: m === 66 ? .82
      : 0 }), [52, 55, 59, 62, 66], b.rdT);
    k.bass(40, b.rdT, .9, .6); k.thump(b.rdT, .45); k.snare(b.rdT, .18);
    k.air(b.d0, dd, .1);
    k.chord((m, t) => k.brass(m, t, dd + .4, .075, { a: .35, f0: 300,
      f1: 1100 }), EMAJ9, b.d0 + .1);
    k.bass(40, b.d0 + .1, dd + .3, .45);
    k.vibes(71, b.d0 + dd * .6, 1.2, .06);
  } else if (v === 4) {                           // Safecracker
    k.clunk(b.p, .22);
    for (let t = b.p + .05; t < b.rdT - .2; t += q * 1.6) {
      k.thump(t, .22); k.thump(t + .17, .14); }
    balls((t, u) => k.tick(t, 1100 + 1400 * u, .14));
    k.clunk(b.v1 - .02, .4);
    typing(.02);
    k.chord((m, t) => k.rhodes(m, t, 2, .1), [52, 55, 59, 62, 66], b.rdT);
    k.bass(40, b.rdT, 1.1, .45); k.snap(b.rdT, .26);
    k.air(b.d0, dd + .2, .17, 300, 1100);
    [59, 62, 66, 69, 71].forEach((m, i) => k.rhodes(m, b.d0 + .15 + i * .14,
      1, .05));
    k.bass(40, b.d0 + dd * .7, 1, .35);
  } else if (v === 5) {                           // Caper bounce
    const e8 = q / 2;
    for (let i = 0; i < 8; i++) {
      k.bass(i % 2 ? 52 : 40, b.p + i * e8, e8 * .8, .38);
      if (i % 2) k.organ(i < 6 ? 59 : 62, b.p + i * e8, .09, .05),
      k.organ(i < 6 ? 55 : 57, b.p + i * e8, .09, .05);
      k.hat(b.p + i * e8 + e8 * .55, .035, .03);
    }
    balls((t, u) => k.tick(t, 1600 + 800 * u, .06));
    typing(.016);
    k.chord((m, t) => k.organ(m, t, .09, .06), [55, 59, 62], b.rdT - e8);
    k.chord((m, t) => k.organ(m, t, .9, .06), [55, 59, 62, 66], b.rdT);
    k.chord((m, t) => k.brass(m, t, .5, .07, { a: .012 }), [52, 59, 62],
      b.rdT);
    k.bass(40, b.rdT - e8, e8 * .8, .45); k.bass(40, b.rdT, .5, .55);
    k.snare(b.rdT - e8, .12); k.snare(b.rdT, .18); k.thump(b.rdT, .35);
    const walk = [52, 50, 47, 45, 43, 40];
    walk.forEach((m, i) => k.bass(m, b.d0 + .05 + i * dd / 7,
      i === 5 ? 1.1 : dd / 7 * .9, .42));
    k.chord((m, t) => k.organ(m, t, 1.2, .045), [55, 59, 62, 66],
      b.d0 + .05 + 5 * dd / 7);
    k.air(b.d0, dd, .07);
  } else {                                        // 6 Smoky exit
    k.chord((m, t) => k.rhodes(m, t, b.rdT - b.p + .2, .055),
      [48, 52, 55, 59, 66], b.p);
    k.bass(36, b.p, q * 1.9, .5); k.bass(35, b.p + q * 2, q * 1.9, .45);
    k.brush(b.p + .3, b.rdT - b.p - .3, .1);
    balls((t, u) => k.tick(t, 1200 + 600 * u, .05));
    typing(.012);
    k.bass(35, b.rdT - .06, 1.6, .55, 2 ** (5 / 12));          // B -> E
    k.chord((m, t) => k.vibes(m, t, 2.2, .11), EMAJ9, b.rdT);
    k.chord((m, t) => k.rhodes(m, t, 2, .05), [52, 56, 59], b.rdT);
    k.snap(b.rdT, .22);
    k.air(b.d0, dd + .2, .1, 350, 1000);
    [63, 66, 68, 71].forEach((m, i) => k.vibes(m, b.d0 + .2 + i * .17, 1.1,
      .05, .6));
    k.bass(40, b.d0 + dd * .7, 1.1, .35);
  }
}

// everything fades out shortly after the door is open (<= ~4 s total)
function tailFade(k, P) {
  const g = k.out.gain, v = g.value, a = P.door.t1 + .15,
    b = Math.max(a + .3, P.end + .2);
  g.setValueAtTime(v, k.T(a)); g.linearRampToValueAtTime(0, k.T(b));
}
function handle(ac, k) {
  return {
    stop() {
      const t = ac.currentTime, g = k.out.gain;
      g.cancelScheduledValues(t); g.setValueAtTime(g.value, t);
      g.linearRampToValueAtTime(0, t + .12);
    },
  };
}
export function heistCue(ac, dest, t0, P, n, v = DEFAULT_SFX) {
  const k = kit(ac, dest, t0, LEVEL * TRIM[v]);
  score(k, P, Math.max(1, n | 0), v);
  tailFade(k, P);
  return handle(ac, k);
}
// one cool 'got it' note when the ENTER key lights up
export function heistArm(ac, dest, t0, v = DEFAULT_SFX) {
  const k = kit(ac, dest, t0, LEVEL * .9);
  if (v === 1) k.vibes(71, 0, 1.2, .16);
  else if (v === 2) k.guitar(64, 0, .8, .1, { slide: -1 });
  else if (v === 3) k.brass(59, 0, .5, .1, { a: .05, f0: 300, f1: 1100 });
  else if (v === 4) { k.tick(0, 2200, .1); k.rhodes(66, .03, 1, .13); }
  else if (v === 5) k.organ(71, 0, .18, .1);
  else k.rhodes(64, 0, 1.1, .14);
  return handle(ac, k);
}
