// Starfield (Grigory 12-09): a very gentle, static space backdrop
// behind everything. Small dim stars, a few slightly brighter, a few
// faintly tinted; redrawn only on resize. Sits above the ripple layer
// (same z, later in the page) and below the pearls.

const DENSITY = 1 / 2600; // stars per CSS pixel of screen
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

export function startStars() {
  const cv = document.createElement('canvas');
  cv.id = 'stars'; cv.setAttribute('aria-hidden', 'true');
  Object.assign(cv.style, { position: 'fixed', inset: '0', width: '100%',
    height: '100%', zIndex: '-1', pointerEvents: 'none' });
  const ocean = document.getElementById('ocean');
  if (ocean) ocean.after(cv); else document.body.prepend(cv);
  const g = cv.getContext('2d');
  function draw() {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const W = window.innerWidth; const H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed = 7;
    const n = Math.round(W * H * DENSITY);
    for (let i = 0; i < n; i++) {
      const x = rnd() * W; const y = rnd() * H;
      const k = rnd() ** 3; // most stars tiny and dim
      const r = 0.35 + k * 0.75;
      const a = 0.12 + k * 0.33;
      const t = rnd();
      const col = t < 0.15 ? '200,180,255' : t < 0.25 ? '255,230,210'
        : '255,255,255';
      if (k > 0.5) { // the odd brighter star gets a soft halo
        const h = g.createRadialGradient(x, y, 0, x, y, r * 4);
        h.addColorStop(0, `rgba(${col},${a * 0.35})`);
        h.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = h; g.beginPath(); g.arc(x, y, r * 4, 0, 7); g.fill();
      }
      g.fillStyle = `rgba(${col},${a})`;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    }
  }
  window.addEventListener('resize', draw);
  draw();
}
