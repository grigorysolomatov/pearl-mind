// Quiet synthesized lift sounds (WebAudio, no files): a low servo hum
// for the ride, a soft two-note chime on arrival, a short air hiss for
// the doors. Starts only after a user gesture; ?mute=1 and gallery tiles
// (?tile=1) stay silent.
const QS = new URLSearchParams(location.search);
const MUTE = QS.get('mute') === '1' || !!QS.get('tile');
let ac = null, bus = null;
function ctx() {
  if (MUTE) return null;
  if (navigator.userActivation && !navigator.userActivation.hasBeenActive) {
    return null;
  }
  if (!ac) {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return null;
    ac = new A(); bus = ac.createGain(); bus.gain.value = .55;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass';
    lp.frequency.value = 5200; bus.connect(lp); lp.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
  return ac;
}
// Servo hum for a ride of ms milliseconds (pitch rises while moving).
export function hum(ms) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime, d = Math.max(.4, ms / 1000);
  const g = a.createGain(); g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.05, t + .25);
  g.gain.setValueAtTime(.05, t + d - .3);
  g.gain.linearRampToValueAtTime(0, t + d);
  const lp = a.createBiquadFilter(); lp.type = 'lowpass';
  lp.frequency.value = 520; lp.Q.value = .7;
  g.connect(lp); lp.connect(bus);
  for (const [f, k, w] of [[110, 1, 'triangle'], [220, .45, 'sine'],
    [331, .2, 'sine']]) {
    const o = a.createOscillator(); o.type = w;
    o.frequency.setValueAtTime(f * .94, t);
    o.frequency.linearRampToValueAtTime(f * 1.04, t + d / 2);
    o.frequency.linearRampToValueAtTime(f * .96, t + d);
    const og = a.createGain(); og.gain.value = k;
    o.connect(og); og.connect(g); o.start(t); o.stop(t + d + .05);
  }
}
function note(a, f, t, v, dec) {
  const g = a.createGain(); g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(v, t + .008);
  g.gain.exponentialRampToValueAtTime(.0005, t + dec);
  g.connect(bus);
  for (const [m, k] of [[1, 1], [2.01, .18], [3, .06]]) {
    const o = a.createOscillator(); o.type = 'sine'; o.frequency.value = f * m;
    const og = a.createGain(); og.gain.value = k;
    o.connect(og); og.connect(g); o.start(t); o.stop(t + dec + .05);
  }
}
// Arrival chime: two soft bell notes (high, then a third lower).
export function chime(up = false) {
  const a = ctx(); if (!a) return;
  const t = a.currentTime + .02;
  const [p, q] = up ? [1046.5, 1318.5] : [1318.5, 1046.5];
  note(a, p, t, .07, 1.2); note(a, q, t + .3, .06, 1.6);
}
// Doors: a short, soft air hiss.
export function doors() {
  const a = ctx(); if (!a) return;
  const t = a.currentTime, n = Math.floor(a.sampleRate * .45);
  const buf = a.createBuffer(1, n, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(); s.buffer = buf;
  const bp = a.createBiquadFilter(); bp.type = 'bandpass';
  bp.frequency.setValueAtTime(900, t);
  bp.frequency.linearRampToValueAtTime(1500, t + .4); bp.Q.value = .8;
  const g = a.createGain(); g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(.025, t + .08);
  g.gain.linearRampToValueAtTime(0, t + .42);
  s.connect(bp); bp.connect(g); g.connect(bus); s.start(t);
}
// count of sound events (QA)
export const audioOn = () => !!ac;
