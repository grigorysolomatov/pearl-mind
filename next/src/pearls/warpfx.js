// Space ripple as a real distortion (Grigory 12-09): while a ring from
// warp.js is alive, the whole page (pearls, dots, letters, wheel) is
// drawn through an SVG displacement filter, so everything bends
// slightly as the ring passes, like a lens. The displacement map is a
// small canvas (one pixel per RES CSS px), smoothly scaled up.

import { warp } from './warp.js?v=w2';

const RES = 4;      // CSS px per map pixel
const SCALE = 40;   // map range in px: a channel of 0..255 = -20..+20 px
const NS = 'http://www.w3.org/2000/svg';
let fe = null; let cv = null; let g = null; let on = false;

export function startWarpFx() {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  Object.assign(svg.style, { position: 'absolute', width: '0', height: '0' });
  // A grey flood under the map: if the map is not decoded yet, the
  // filter shows no bend instead of a jump.
  svg.innerHTML = `<filter id="spacewarp" x="0" y="0" width="1" height="1"
    color-interpolation-filters="sRGB">
    <feFlood flood-color="rgb(128,128,128)" result="grey"/>
    <feImage id="warpmap" preserveAspectRatio="none" result="img"/>
    <feComposite in="img" in2="grey" operator="over" result="map"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="${SCALE}"
      xChannelSelector="R" yChannelSelector="G"/></filter>`;
  document.body.append(svg);
  fe = svg.querySelector('#warpmap');
  cv = document.createElement('canvas'); g = cv.getContext('2d');
}

export function frameWarpFx(now) {
  if (!fe) return;
  if (!warp.live(now)) {
    if (on) { document.body.style.filter = ''; on = false; }
    return;
  }
  const W = window.innerWidth; const H = window.innerHeight;
  const w = Math.ceil(W / RES) + 1; const h = Math.ceil(H / RES) + 1;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const im = g.createImageData(w, h); const px = im.data;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // content appears pushed outward: sample from further in
      const [dx, dy] = warp.offset(x * RES, y * RES, now);
      const i = (y * w + x) * 4;
      px[i] = 255 * (0.5 - dx / SCALE);
      px[i + 1] = 255 * (0.5 - dy / SCALE);
      px[i + 2] = 128; px[i + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  fe.setAttribute('x', '0'); fe.setAttribute('y', '0');
  fe.setAttribute('width', String(w * RES)); fe.setAttribute('height', String(h * RES));
  fe.setAttribute('href', cv.toDataURL());
  if (!on) { document.body.style.filter = 'url(#spacewarp)'; on = true; }
}
