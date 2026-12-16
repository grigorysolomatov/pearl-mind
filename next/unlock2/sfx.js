// Celebration sounds, all synthesized with WebAudio (no sound files).
// Same voice as the neon game's sfx.js: quiet sine/glass notes with a
// short lowpassed echo, plus filtered noise. Every celebration gets its
// own bus, so tapping through fades its sound out at once.
//
//   import { audio } from './sfx.js';
//   const s = audio.run();          // null when muted or not allowed
//   s.glass(880, 0.2, 0.5, 0.2)     // freq, at (s from now), dur, gain
//   s.tone(f, at, dur, gain, type)  s.noise(at, dur, f0, f1, gain)
//   s.thump(at, gain)               s.stop()  (fast fade)
//   audio.muted() / audio.setMuted(v)   shared with the gallery page

const VOL = 0.2;
const KEY = 'bt-cel.sound';
let ac = null, master = null, wet = null, noiseBuf = null;

export const audio = {
  muted: () => localStorage.getItem(KEY) === '0',
  setMuted(v) {
    localStorage.setItem(KEY, v ? '0' : '1');
    if (master) master.gain.value = v ? 0 : VOL;
  },
  unlock() { ensure(); },
  ready() {
    return !this.muted() && !!ensure() && ac.state === 'running';
  },
  run() { return this.ready() ? makeRun() : null; },
};
addEventListener('storage', (e) => {
  if (e.key === KEY && master) master.gain.value = audio.muted() ? 0 : VOL;
});

function ensure() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = audio.muted() ? 0 : VOL;
  master.connect(ac.destination);
  const d = ac.createDelay(1); d.delayTime.value = 0.19;
  const fb = ac.createGain(); fb.gain.value = 0.3;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.value = 2600;
  wet = ac.createGain(); wet.gain.value = 0.55;
  wet.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d);
  lp.connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const a = noiseBuf.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  return ac;
}
for (const ev of ['pointerdown', 'touchend', 'keydown']) {
  addEventListener(ev, () => ensure(), { capture: true, passive: true });
}

function makeRun() {
  const t0 = ac.currentTime + 0.03;
  const bus = ac.createGain(); bus.connect(master);
  const send = ac.createGain(); send.gain.value = 1; send.connect(wet);
  const env = (g, at, dur, a = 0.006) => {
    const e = ac.createGain();
    e.gain.setValueAtTime(0, t0 + at);
    e.gain.linearRampToValueAtTime(g, t0 + at + a);
    e.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
    return e;
  };
  const s = {
    ac, bus, t0,          // heist sounds (design/heist-sound) use the bus
    tone(f, at, dur, g, type = 'sine', echo = 0.25, glide = 0) {
      const o = ac.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f, t0 + at);
      if (glide) o.frequency.exponentialRampToValueAtTime(f * glide,
        t0 + at + dur);
      const e = env(g, at, dur);
      o.connect(e); e.connect(bus);
      if (echo) { const k = ac.createGain(); k.gain.value = echo;
        e.connect(k); k.connect(send); }
      o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
    },
    // struck glass: sine plus a quiet inharmonic partial
    glass(f, at, dur, g, echo = 0.3) {
      s.tone(f, at, dur, g, 'sine', echo);
      s.tone(f * 2.76, at, dur * 0.35, g * 0.12, 'sine', 0);
    },
    // soft round pad note (slow attack)
    pad(f, at, dur, g) {
      for (const [m, k] of [[1, 1], [2.001, 0.25], [0.5, 0.35]]) {
        const o = ac.createOscillator(); o.type = 'sine';
        o.frequency.value = f * m;
        const e = ac.createGain();
        e.gain.setValueAtTime(0, t0 + at);
        e.gain.linearRampToValueAtTime(g * k, t0 + at + dur * 0.3);
        e.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
        o.connect(e); e.connect(bus);
        const w = ac.createGain(); w.gain.value = 0.3; e.connect(w);
        w.connect(send);
        o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
      }
    },
    noise(at, dur, f0, f1, g, q = 1.2) {
      const src = ac.createBufferSource(); src.buffer = noiseBuf;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass';
      bp.Q.value = q;
      bp.frequency.setValueAtTime(f0, t0 + at);
      bp.frequency.exponentialRampToValueAtTime(f1, t0 + at + dur);
      const e = ac.createGain();
      e.gain.setValueAtTime(0, t0 + at);
      e.gain.linearRampToValueAtTime(g, t0 + at + dur * 0.3);
      e.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      src.connect(bp); bp.connect(e); e.connect(bus);
      src.start(t0 + at, Math.random() * 0.4); src.stop(t0 + at + dur + 0.05);
    },
    // low, soft body thump (felt more than heard)
    thump(at, g = 0.5) { s.tone(110, at, 0.28, g, 'sine', 0, 0.55); },
    stop() {
      const n = ac.currentTime;
      bus.gain.setValueAtTime(bus.gain.value, n);
      bus.gain.linearRampToValueAtTime(0, n + 0.12);
      send.gain.setValueAtTime(send.gain.value, n);
      send.gain.linearRampToValueAtTime(0, n + 0.12);
    },
  };
  return s;
}

// Notes (Hz) of a C major pentatonic ladder, for chimes.
export const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66,
  1318.51, 1567.98, 1760, 2093];
