// Quiet synthesized shop sounds (WebAudio, no files). Glass coin ticks,
// a soft purchase chord, a muted 'not enough'. Starts on the first
// gesture; in a gallery tile (no gesture) everything stays silent.
const VOL = 0.18;
let ac = null, master = null, wet = null;
function ensure() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {});
    return ac; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ac = new AC(); master = ac.createGain(); master.gain.value = VOL;
  master.connect(ac.destination);
  const d = ac.createDelay(1); d.delayTime.value = 0.14;
  const fb = ac.createGain(); fb.gain.value = 0.28;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.value = 2600;
  wet = ac.createGain(); wet.gain.value = 0.45;
  wet.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d);
  lp.connect(master);
  return ac;
}
for (const ev of ['pointerdown', 'keydown']) {
  addEventListener(ev, () => ensure(), { capture: true, passive: true });
}
const ok = () => ac && ac.state === 'running' && !window.SHOP_MUTE;
function tone(f, at, dur, g, type = 'sine', send = 0.2) {
  const o = ac.createOscillator(); o.type = type; o.frequency.value = f;
  const e = ac.createGain();
  e.gain.setValueAtTime(0, at);
  e.gain.linearRampToValueAtTime(g, at + 0.005);
  e.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(e); e.connect(master);
  if (send) { const s = ac.createGain(); s.gain.value = send;
    e.connect(s); s.connect(wet); }
  o.start(at); o.stop(at + dur + 0.05);
}
const glass = (f, at, dur, g) => { tone(f, at, dur, g);
  tone(f * 2.76, at, dur * 0.35, g * 0.1, 'sine', 0); };
window.sfxLog = [];
export const sfx = {
  // i-th coin of a payout: a small rising glass tick
  coin(i = 0) { window.sfxLog.push('coin'); if (!ok()) return;
    const t = ac.currentTime, f = 1568 * Math.pow(2, Math.min(i, 9) / 24);
    glass(f, t, 0.16, 0.16); },
  // payout settled: two soft notes
  total() { window.sfxLog.push('total'); if (!ok()) return;
    const t = ac.currentTime; glass(784, t, 0.5, 0.14);
    glass(1175, t + 0.07, 0.6, 0.1); },
  tap() { window.sfxLog.push('tap'); if (!ok()) return;
    tone(1046, ac.currentTime, 0.07, 0.08, 'sine', 0); },
  // purchase: a muted latch click and a calm major chord
  buy() { window.sfxLog.push('buy'); if (!ok()) return;
    const t = ac.currentTime;
    tone(196, t, 0.09, 0.22, 'triangle', 0);
    [523, 659, 784].forEach((f, i) => glass(f, t + 0.06 + i * 0.045,
      0.7, 0.09)); },
  // not enough: two low soft notes going down
  deny() { window.sfxLog.push('deny'); if (!ok()) return;
    const t = ac.currentTime; tone(392, t, 0.18, 0.1, 'sine', 0.1);
    tone(311, t + 0.11, 0.26, 0.09, 'sine', 0.1); },
  // elevator: low hum that rises with the car
  ride(dur = 1.8) { window.sfxLog.push('ride'); if (!ok()) return;
    const t = ac.currentTime, o = ac.createOscillator(),
      e = ac.createGain(), lp = ac.createBiquadFilter();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(55, t);
    o.frequency.linearRampToValueAtTime(82, t + dur);
    lp.type = 'lowpass'; lp.frequency.value = 240;
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(0.07, t + 0.3);
    e.gain.setValueAtTime(0.07, t + dur - 0.35);
    e.gain.linearRampToValueAtTime(0, t + dur);
    o.connect(lp); lp.connect(e); e.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
    glass(988, t + dur, 0.8, 0.09); },
};
