// Game sounds, all synthesized with WebAudio (no sound files): a glassy
// pearl click per quarter turn, a soft undo tick, a calm three-note
// solve chime with a delay-feedback echo, and a quiet menu tap. The
// AudioContext is created on the first user gesture (browsers block
// audio before one). On/off is kept in localStorage, default on.

const KEY = 'pm.sound';
const VOL = 0.16; // master volume: low, it should sit under the scene
let on = localStorage.getItem(KEY) !== 'off';
let ac = null; let master = null; let wet = null;

export const soundOn = () => on;
export function setSound(v) {
  on = !!v;
  localStorage.setItem(KEY, on ? 'on' : 'off');
  if (master) master.gain.value = on ? VOL : 0;
}

function ensure() {
  if (ac) {
    if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ac = new AC();
  master = ac.createGain(); master.gain.value = on ? VOL : 0;
  master.connect(ac.destination);
  // Echo bus: a delay feeding back through a lowpass, a cheap
  // reverb-like tail for the chime.
  const d = ac.createDelay(1); d.delayTime.value = 0.21;
  const fb = ac.createGain(); fb.gain.value = 0.42;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.value = 2600;
  wet = ac.createGain(); wet.gain.value = 0.55;
  wet.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d);
  lp.connect(master);
  return ac;
}

// Create / resume the context on user gestures (iOS also needs a
// resume after the page was in the background).
export function initSound() {
  const go = () => { ensure(); };
  for (const ev of ['pointerdown', 'touchend', 'keydown']) {
    addEventListener(ev, go, { capture: true, passive: true });
  }
}

// One enveloped oscillator: fast attack, exponential decay.
function tone(f, at, dur, type, g, send = 0) {
  const o = ac.createOscillator(); o.type = type; o.frequency.value = f;
  const e = ac.createGain();
  e.gain.setValueAtTime(0, at);
  e.gain.linearRampToValueAtTime(g, at + 0.004);
  e.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(e); e.connect(master);
  if (send) {
    const s = ac.createGain(); s.gain.value = send;
    e.connect(s); s.connect(wet);
  }
  o.start(at); o.stop(at + dur + 0.05);
}
const ready = () => on && ensure() && ac.state === 'running';
const jitter = (k) => 1 + (Math.random() * 2 - 1) * k;

// Glassy pearl click: a high sine with an inharmonic triangle partial,
// slightly detuned each time so repeats do not sound mechanical.
export function click(delay = 0) {
  if (!ready()) return;
  const t = ac.currentTime + delay; const f = 1900 * jitter(0.04);
  tone(f, t, 0.09, 'sine', 0.55, 0.12);
  tone(f * 2.76, t, 0.05, 'triangle', 0.12);
}

// Undo: a lower, shorter tick.
export function undoTick() {
  if (!ready()) return;
  const t = ac.currentTime;
  tone(1250 * jitter(0.02), t, 0.06, 'sine', 0.4);
}

// Solve chime: three rising notes of a pentatonic scale, echoing.
export function chime() {
  if (!ready()) return;
  const t = ac.currentTime;
  [784, 1047, 1319].forEach((f, i) => { // G5 C6 E6
    tone(f, t + i * 0.15, 1.3, 'sine', 0.42, 0.6);
    tone(f * 2, t + i * 0.15, 0.5, 'sine', 0.06, 0.3);
  });
}

// Free-turn shrug: a muted, lower click (a lowpassed triangle well
// under the pearl click) meaning "heard, nothing changed".
export function shrug(delay = 0) {
  if (!ready()) return;
  const t = ac.currentTime + delay; const f = 520 * jitter(0.02);
  const o = ac.createOscillator(); o.type = 'triangle';
  o.frequency.setValueAtTime(f, t);
  o.frequency.exponentialRampToValueAtTime(f * 0.8, t + 0.08);
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.value = 900;
  const e = ac.createGain();
  e.gain.setValueAtTime(0, t);
  e.gain.linearRampToValueAtTime(0.32, t + 0.006);
  e.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
  o.connect(lp); lp.connect(e); e.connect(master);
  o.start(t); o.stop(t + 0.16);
}

// Menu tap: a soft, low, very short blip.
export function tap() {
  if (!ready()) return;
  tone(660 * jitter(0.01), ac.currentTime, 0.07, 'sine', 0.3);
}
