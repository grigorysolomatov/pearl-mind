// Stand-in for the game's sfx.js settings (only what liftsound.js reads).
// Sound is on in full-page views, off in gallery tiles (?tile=1).
const QS = new URLSearchParams(location.search);
const vals = { sound: !QS.has('tile') && !QS.has('mute'), motion: true };
export const settings = {
  get: (k) => !!vals[k],
  set: (k, v) => { vals[k] = !!v; },
};
