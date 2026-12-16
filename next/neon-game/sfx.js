// Menu sounds for the navigation mockups, all synthesized with WebAudio
// (no sound files). Calm and quiet, glassy: sine tones with a faint
// inharmonic partial and a short echo, plus a filtered-noise whoosh for
// screen changes. One master volume (VOL); mute and haptics persist in
// localStorage. The AudioContext starts on the first user gesture.
//
//   import { sfx, settings } from './sfx.js?v=neon14';
//   sfx.tap() sfx.confirm() sfx.back() sfx.toggle(on) sfx.whoosh(dir)
//   sfx.deny() sfx.haptic()
//   settings.get('sound'|'haptics'|'motion'|'god')  settings.set(k, v)

const VOL = 0.22;
const PREFIX = 'bt-neon.';
const DEFAULTS = { sound: true, haptics: true, motion: true, god: false };

const listeners = new Set();
export const settings = {
  get(k) {
    const v = localStorage.getItem(PREFIX + k);
    return v === null ? DEFAULTS[k] : v === '1';
  },
  set(k, v) {
    localStorage.setItem(PREFIX + k, v ? '1' : '0');
    if (k === 'sound' && master) master.gain.value = v ? VOL : 0;
    listeners.forEach((f) => f(k, !!v));
  },
  onchange(f) { listeners.add(f); },
};

let ac = null, master = null, wet = null, noise = null;
function ensure() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ac = new AC();
  master = ac.createGain();
  master.gain.value = settings.get('sound') ? VOL : 0;
  master.connect(ac.destination);
  // short glassy echo: delay with lowpassed feedback
  const d = ac.createDelay(1); d.delayTime.value = 0.17;
  const fb = ac.createGain(); fb.gain.value = 0.32;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.value = 2400;
  wet = ac.createGain(); wet.gain.value = 0.5;
  wet.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d);
  lp.connect(master);
  const n = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const a = n.getChannelData(0);
  for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  noise = n;
  return ac;
}
for (const ev of ['pointerdown', 'touchend', 'keydown']) {
  addEventListener(ev, () => ensure(), { capture: true, passive: true });
}
const ready = () => settings.get('sound') && ensure()
  && ac.state === 'running';
const jit = (k) => 1 + (Math.random() * 2 - 1) * k;

function tone(f, at, dur, g, type = 'sine', send = 0) {
  const o = ac.createOscillator(); o.type = type; o.frequency.value = f;
  const e = ac.createGain();
  e.gain.setValueAtTime(0, at);
  e.gain.linearRampToValueAtTime(g, at + 0.006);
  e.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(e); e.connect(master);
  if (send) {
    const s = ac.createGain(); s.gain.value = send;
    e.connect(s); s.connect(wet);
  }
  o.start(at); o.stop(at + dur + 0.05);
}
// glass note: sine plus a quiet partial at 2.76x (a struck glass)
function glass(f, at, dur, g, send = 0.25) {
  tone(f, at, dur, g, 'sine', send);
  tone(f * 2.76, at, dur * 0.4, g * 0.12, 'sine');
}

export const sfx = {
  // press on any control: a soft, low, very short blip
  tap() {
    if (!ready()) return;
    tone(700 * jit(0.015), ac.currentTime, 0.07, 0.22);
  },
  // choosing something that opens content: two rising glass notes
  confirm() {
    if (!ready()) return;
    const t = ac.currentTime;
    glass(784, t, 0.32, 0.22); glass(1175, t + 0.075, 0.42, 0.2);
  },
  // going back: the same pair falling, softer
  back() {
    if (!ready()) return;
    const t = ac.currentTime;
    glass(1047, t, 0.26, 0.16, 0.15); glass(784, t + 0.07, 0.34, 0.15, 0.15);
  },
  // switch: higher tick for on, lower for off
  toggle(on) {
    if (!ready()) return;
    const t = ac.currentTime;
    glass(on ? 1320 : 880, t, 0.12, 0.2, 0.1);
    tone(on ? 1760 : 660, t + 0.045, 0.08, 0.1);
  },
  // locked or nothing to do: muted low triangle
  deny() {
    if (!ready()) return;
    const t = ac.currentTime;
    const o = ac.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(330, t);
    o.frequency.exponentialRampToValueAtTime(260, t + 0.1);
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.value = 800;
    const e = ac.createGain();
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(0.3, t + 0.008);
    e.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
    o.connect(lp); lp.connect(e); e.connect(master);
    o.start(t); o.stop(t + 0.2);
  },
  // screen change: band-passed noise sweeping up (forward) or down
  whoosh(dir = 1, dur = 0.36) {
    if (!ready()) return;
    const t = ac.currentTime;
    const s = ac.createBufferSource(); s.buffer = noise;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
    const [f0, f1] = dir >= 0 ? [380, 1500] : [1300, 360];
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const e = ac.createGain();
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(0.12, t + dur * 0.35);
    e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp); bp.connect(e); e.connect(master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  },
  haptic() {
    if (settings.get('haptics') && navigator.vibrate) {
      try { navigator.vibrate(8); } catch (_) { /* not allowed */ }
    }
  },
};
// test hook: which sound names fired (headless checks)
window.sfxLog = [];
for (const k of Object.keys(sfx)) {
  const f = sfx[k];
  sfx[k] = (...a) => { window.sfxLog.push(k); return f(...a); };
}
// Celebration voice (celebrate.js): a schedule of notes on its own bus,
// so tapping through fades it at once. null when sound is off. Times
// are seconds from now. Same calls as design/celebrations3/sfx.js.
export const PENTA = [523.25, 587.33, 659.25, 783.99, 880, 1046.5,
  1174.66, 1318.51, 1567.98, 1760, 2093];
export function celebrationAudio() {
  if (!ready()) return null;
  const t0 = ac.currentTime + 0.03;
  const bus = ac.createGain(); bus.gain.value = 0.9; bus.connect(master);
  const send = ac.createGain(); send.connect(wet);
  const s = {
    ac, bus, t0,          // heist.js schedules straight onto this bus
    tone(f, at, dur, g, type = 'sine', echo = 0.25, glide = 0) {
      const o = ac.createOscillator(); o.type = type;
      o.frequency.setValueAtTime(f, t0 + at);
      if (glide) o.frequency.exponentialRampToValueAtTime(f * glide,
        t0 + at + dur);
      const e = ac.createGain();
      e.gain.setValueAtTime(0, t0 + at);
      e.gain.linearRampToValueAtTime(g, t0 + at + 0.006);
      e.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(e); e.connect(bus);
      if (echo) { const k = ac.createGain(); k.gain.value = echo;
        e.connect(k); k.connect(send); }
      o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
    },
    glass(f, at, dur, g, echo = 0.3) {
      s.tone(f, at, dur, g, 'sine', echo);
      s.tone(f * 2.76, at, dur * 0.35, g * 0.12, 'sine', 0);
    },
    noise(at, dur, f0, f1, g, q = 1.2) {
      const src = ac.createBufferSource(); src.buffer = noise;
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
    thump(at, g = 0.5) { s.tone(110, at, 0.28, g, 'sine', 0, 0.55); },
    stop() {
      const n = ac.currentTime;
      for (const x of [bus, send]) {
        x.gain.setValueAtTime(x.gain.value, n);
        x.gain.linearRampToValueAtTime(0, n + 0.12);
      }
    },
  };
  return s;
}
