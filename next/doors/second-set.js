// Additional door studies. Geometry is expressed in CSS pixels.
import { play, seg, ease, EDGE, ACC } from './stage.js';

const rect = (x, y, w, h) => [[x, y], [x + w, y],
  [x + w, y + h], [x, y + h]];
const trim = (k, alpha = .19) => {
  const { cx, cy, cell: c } = k, s = k.half(.55);
  k.stroke(p => p.roundRect(cx - s, cy - s, 2 * s, 2 * s,
    c * .4), EDGE, alpha, 1.2);
};
const line = (k, ...args) => k.outsideBoard(() => k.line(...args));
const motor = (s) => {
  s.latch(0, .045); s.servo(.12, 1.45, .026, 125);
  s.latch(1.7, .035);
};
const entries = {
  11: {
    name: 'Counterweight', dur: 1.85, behind: 'corridor',
    door(k, g, o) {
      const { W, H, cx, cy, cell: c } = k;
      const u = seg(o, .12, 1), d = (H + c) * u;
      k.leaf(rect(0, 0, W, H), 0, -d, () => {
        trim(k); const s = k.half(.55);
        for (const side of [-1, 1]) {
          const x = cx + side * (s - c * .22);
          line(k, x, 0, x, H, EDGE, .13, 1);
        }
        k.line(cx - c * .65, cy + s + c * .45,
          cx + c * .65, cy + s + c * .45, ACC, .26, 2);
      });
      // Slim counterweights descend as the broad leaf rises.
      for (const side of [-1, 1]) {
        const x = side < 0 ? 7 : W - 12;
        const y = cy - c * 2 + u * (H - cy + c * 3);
        k.stroke(p => p.roundRect(x, y, 5, c * 1.6, 2),
          EDGE, .2 * (1 - seg(o, .8, 1)), 1);
      }
    },
    sound(s) { motor(s); s.hiss(.15, 1.1, .018); },
  },
  12: {
    name: 'Concertina', dur: 1.8, behind: 'light',
    door(k, g, o) {
      const { W, H, cx, cell: c } = k;
      const u = seg(o, .06, 1), span = W / 4 * (1 - u);
      // Two hinged pairs fold flat into opposite jambs.
      for (const side of [-1, 1]) for (let i = 0; i < 2; i++) {
        const x = side < 0 ? i * span : W - (i + 1) * span;
        if (span < .05) continue;
        k.leaf(rect(x, 0, span + .1, H), 0, 0, () => {
          g.fillStyle = i ? '#03050a' : '#010103';
          g.fillRect(x, 0, span, H);
          line(k, x, 0, x, H, EDGE, .16 * (1 - u), 1);
          line(k, x + span, 0, x + span, H, EDGE, .16 * (1 - u), 1);
          const handle = side < 0 ? x + span - c * .16 : x + c * .16;
          if (i === 1) line(k, handle, k.cy - c * .65,
            handle, k.cy + c * .65, ACC, .23 * (1 - u), 1.5);
        });
      }
      if (o === 0) trim(k);
      else trim(k, .19 * (1 - seg(o, 0, .25)));
    }, sound: motor,
  },
  13: {
    name: 'Zip seal', dur: 1.9, behind: 'grid',
    door(k, g, o) {
      const { W, H, cx, cy, cell: c } = k;
      const count = Math.ceil(H / (c * 1.6)), h = H / count;
      for (let i = 0; i < count; i++) {
        const y = i * h, delay = i / count * .25;
        const u = seg(o, delay, .7 + delay);
        for (const side of [-1, 1]) {
          const x = side < 0 ? 0 : cx;
          k.leaf(rect(x, y, W / 2, h + .15), side * (cx + 10) * u,
            0, () => {
              line(k, cx, y, cx, y + h, EDGE, .22, 1.2);
              line(k, cx - c * .16, y + h * .5,
                cx + c * .16, y + h * .5, ACC, .18, 1.4);
              if (i % 2 === 0) line(k, x, y, x + W / 2, y,
                EDGE, .065, 1);
              trim(k, .15);
            });
        }
      }
    },
    sound(s) {
      s.hiss(0, 1.5, .021);
      for (let i = 0; i < 5; i++) s.latch(.18 + i * .25, .022);
    },
  },
  14: {
    name: 'Threshold', dur: 1.75, behind: 'corridor',
    door(k, g, o) {
      const { W, H, cx, cy, cell: c } = k;
      const u = seg(o, .06, 1), r = k.half(.55);
      const x = r + W * u, y = r + H * u;
      // The lock is the opening: four quiet corners retreat together.
      g.save(); g.beginPath(); g.rect(-4, -4, W + 8, H + 8);
      g.roundRect(cx - x, cy - y, 2 * x, 2 * y, c * .4);
      g.fillStyle = '#010103'; g.fill('evenodd'); g.restore();
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
        const px = cx + sx * x, py = cy + sy * y;
        k.stroke(p => {
          p.moveTo(px - sx * c * 1.1, py); p.lineTo(px, py);
          p.lineTo(px, py - sy * c * 1.1);
        }, EDGE, .28 * (1 - u), 1.4);
      }
      k.stroke(p => p.roundRect(cx - x, cy - y, 2 * x, 2 * y,
        c * .4), EDGE, .09 * (1 - u), 1);
    },
    sound(s) { s.hiss(0, 1.5, .025); s.servo(.15, 1.3, .02, 240); },
  },
  15: {
    name: 'Diamond gate', dur: 1.85, behind: 'light',
    door(k, g, o) {
      const { W, H, cx, cy, cell: c } = k;
      const R = Math.hypot(W, H) * 1.5, u = seg(o, .1, 1);
      const a = k.half(.55) * 1.43 + R * u;
      // A growing rhombus aperture; no circular iris or turning blades.
      g.save(); g.beginPath(); g.rect(-R, -R, W + 2 * R, H + 2 * R);
      g.moveTo(cx, cy - a); g.lineTo(cx + a, cy);
      g.lineTo(cx, cy + a); g.lineTo(cx - a, cy); g.closePath();
      g.fillStyle = '#010103'; g.fill('evenodd'); g.restore();
      k.outsideBoard(() => {
        for (const gap of [0, c * .18]) k.stroke(p => {
          p.moveTo(cx, cy - a - gap); p.lineTo(cx + a + gap, cy);
          p.lineTo(cx, cy + a + gap); p.lineTo(cx - a - gap, cy);
          p.closePath();
        }, gap ? ACC : EDGE, (gap ? .08 : .24) * (1 - u), 1.1);
      });
      trim(k, .16 * (1 - seg(o, 0, .3)));
    }, sound: motor,
  },
  16: {
    name: 'Drop lock', dur: 1.9, behind: 'corridor',
    door(k, g, o) {
      const { W, H, cx, cy, cell: c } = k;
      const release = seg(o, 0, .25), u = seg(o, .25, 1);
      const s = k.half(.55);
      k.leaf(rect(0, 0, W, H), 0, H * u, () => {
        trim(k); k.stroke(p => p.roundRect(9, 9, W - 18, H - 18, 12),
          EDGE, .09, 1);
        for (const side of [-1, 1]) {
          const y = cy + side * (s + c * .5);
          for (const sx of [-1, 1]) {
            const x = cx + sx * c * (1.2 + release * .8);
            k.line(x, y - c * .22, x, y + c * .22,
              ACC, .25 * (1 - release * .55), 2);
          }
          k.line(cx - c * .7, y, cx + c * .7, y, EDGE, .13, 1);
        }
      });
    },
    sound(s) { s.latch(.08, .05); s.latch(.33, .04);
      s.servo(.45, 1.35, .027, 85); s.thump(1.82, .065); },
  },
  17: {
    name: 'Cross seal', dur: 1.9, behind: 'grid',
    door(k, g, o) {
      const { W, H, cx, cy, cell: c } = k;
      const a = seg(o, 0, .38), b = seg(o, .3, 1);
      // First the transverse safety bars part, then top/bottom leaves.
      for (const sy of [-1, 1]) {
        const y = sy < 0 ? 0 : cy, h = sy < 0 ? cy : H - cy;
        k.leaf(rect(0, y, W, h), 0, sy * H * b, () => {
          trim(k); line(k, 0, cy, W, cy, EDGE, .23, 1.2);
          for (const sx of [-1, 1]) {
            const x = cx + sx * (c * .8 + W * a);
            line(k, x, cy - k.half(.8), x,
              cy + k.half(.8), ACC, .2, 2);
          }
        });
      }
    },
    sound(s) { s.servo(0, .55, .022, 210); s.latch(.6, .04);
      s.hiss(.6, .9, .02); s.servo(.62, 1.2, .024, 130); },
  },
  18: {
    name: 'Nested lift', dur: 1.9, behind: 'light',
    door(k, g, o) {
      const { W, H, cx, cy, cell: c } = k;
      const s = k.half(.55);
      // Three broad nested shells lift, outer first, rather than slats.
      for (let i = 2; i >= 0; i--) {
        const delay = (2 - i) * .12, u = seg(o, delay, .72 + delay);
        const half = s + i * c * .25;
        k.leaf(rect(cx - half, -4, half * 2, H + 8),
          0, -(H + 12) * u, () => {
            k.stroke(p => p.roundRect(cx - half + 1, cy - half,
              2 * half - 2, 2 * half, c * .3),
              i === 1 ? ACC : EDGE, .14 + (i === 0 ? .05 : 0), 1.1);
            if (i === 0) k.line(cx - c * .45, cy + s + c * .32,
              cx + c * .45, cy + s + c * .32, EDGE, .2, 1.5);
          });
      }
      // Outer wall covers only what the nested shells never occupy.
      k.fill(p => { p.rect(-2, -2, Math.max(0, cx - s - c * .5), H + 4);
        p.rect(cx + s + c * .5, -2, W, H + 4); });
    },
    sound(s) { for (let i = 0; i < 3; i++) {
      s.servo(i * .23, 1.1, .018, 140 + i * 35);
      s.latch(1.25 + i * .22, .025);
    } },
  },
  19: {
    name: 'Folded corners', dur: 1.85, behind: 'grid',
    door(k, g, o) {
      const { W, H, cx, cy } = k;
      const u = seg(o, .08, 1), scale = 1 - ease.sine(u);
      const corners = [[0, 0], [W, 0], [W, H], [0, H]];
      for (let i = 0; i < 4; i++) {
        const a = corners[i], b = corners[(i + 1) % 4];
        // Each triangular panel folds back about its exterior edge.
        const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
        const tip = [mx + (cx - mx) * scale, my + (cy - my) * scale];
        if (scale < .001) continue;
        k.leaf([a, b, tip], 0, 0, () => {
          k.outsideBoard(() => {
            k.line(...a, ...tip, EDGE, .18 * scale, 1);
            k.line(...b, ...tip, EDGE, .18 * scale, 1);
          });
        });
      }
      trim(k, .17 * (1 - seg(o, 0, .35)));
    },
    sound(s) { s.servo(0, 1.65, .026, 180); s.hiss(.2, 1.2, .018); },
  },
  20: {
    name: 'Alternating fins', dur: 1.85, behind: 'corridor',
    door(k, g, o) {
      const { W, H, cx, cy, cell: c } = k;
      const N = 6, w = W / N;
      for (let i = 0; i < N; i++) {
        const side = i % 2 ? 1 : -1;
        const delay = Math.abs(i - 2.5) * .045;
        const u = seg(o, delay, .84 + delay);
        const x = i * w;
        k.leaf(rect(x, 0, w + .1, H), 0, side * (H + 5) * u, () => {
          line(k, x, 0, x, H, EDGE, .105, 1);
          const y = cy + side * (k.half(.55) + c * .35);
          k.line(x + w * .38, y, x + w * .62, y,
            i % 2 ? ACC : EDGE, .23, 1.5);
          trim(k, .16);
        });
      }
    },
    sound(s) { s.hiss(0, 1.5, .021);
      s.servo(.05, 1.6, .026, 170); s.latch(1.75, .04); },
  },
};

export function launch(n) {
  const spec = entries[n];
  if (!spec) throw new Error(`Unknown door ${n}`);
  play({ haptic: [7, 1350, 10], ...spec });
}
