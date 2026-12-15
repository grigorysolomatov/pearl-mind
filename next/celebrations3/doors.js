// Door openings for round 3, ported from design/doors/ (same geometry
// and timing feel, made allocation-light): each is
//   { fn(k, g, o), dur, behind, sound(s), haptic: [[t, ms], ...] }
// fn draws an opaque door at o = 0 that leaves the board square free;
// o = 0..1 is the opening progress. The board balls are drawn on top.

import { seg, ease, EDGE, ACC } from './stage.js';

const rect = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h],
  [x, y + h]];

export const splitSlide = {           // doors/01
  name: 'Split slide', dur: 1.3, behind: 'grid',
  fn(k, g, o) {
    const { W, H, cx, cy } = k, s = k.half(.55), c = k.cell;
    const crack = 3 * seg(o, 0, .12, ease.out);
    const d = crack + (cx + s + 12) * seg(o, .14, 1);
    const seal = .3 + .35 * ease.bell(o / .3);
    const det = (side) => () => {
      k.housing(.3, .55);
      k.line(cx, -5, cx, cy - s, EDGE, seal, 1.3);
      k.line(cx, cy + s, cx, H + 5, EDGE, seal, 1.3);
      k.stroke((p) => p.roundRect(c * .35, c * .35, W - c * .7,
        H - c * .7, 16), EDGE, .12, 1);
      for (const i of [-1, 1]) k.line(cx + side * 11, cy + i * (s + c * .9),
        cx + side * 11, cy + i * (s + c * 2.1), ACC, .22, 1.3);
    };
    k.leaf([[0, 0], [cx, 0], [cx, H], [0, H]], -d, 0, det(-1));
    k.leaf([[cx, 0], [W, 0], [W, H], [cx, H]], d, 0, det(1));
  },
  sound(s) { s.hiss(0, .5, .04); s.servo(.15, 1, .03); s.latch(1.25, .05); },
  haptic: [[0, 8], [1.2, 14]],
};

export const iris = {                 // doors/04
  name: 'Iris', dur: 1.5, behind: 'grid',
  fn(k, g, o) {
    const { W, H, cx, cy } = k, s = k.half(.55);
    const R0 = s * 1.03, R1 = Math.hypot(W, H);
    const u = seg(o, .05, 1, ease.inOut);
    const r = R0 + (R1 - R0) * u, rot = .9 * u, N = 8;
    g.save(); g.beginPath(); g.rect(-9, -9, W + 18, H + 18);
    g.arc(cx, cy, r, 0, 7); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#010103'; g.fill('evenodd'); g.restore();
    const a = .3 * (1 - seg(o, .7, 1));
    k.stroke((p) => p.arc(cx, cy, r, 0, 7), EDGE, a + .1 * ease.bell(o / .3),
      1.3);
    for (let i = 0; i < N; i++) {
      const t = i / N * 6.2832 + rot - .35;
      const px = cx + r * Math.cos(t), py = cy + r * Math.sin(t);
      const L = R1 * 1.2, tx = -Math.sin(t), ty = Math.cos(t);
      k.line(px, py, px + tx * L, py + ty * L, i % 2 ? ACC : EDGE, a * .8,
        1.1);
    }
    k.housing(.22 * (1 - seg(o, 0, .3)), .55);
  },
  sound(s) { s.servo(0, 1.4, .035, 200); s.hiss(.05, .7, .03);
    s.glass(1046.5, 1.4, .8, .04); },
  haptic: [[0, 6], [.25, 6], [.5, 6], [.75, 6], [1, 6]],
};

export const vaultRoll = {            // doors/05
  name: 'Vault roll', dur: 1.8, behind: 'light',
  fn(k, g, o) {
    const { W, H, cx, cy } = k, s = k.half(.55), c = k.cell;
    const Rh = s * 1.12, Rd = Math.hypot(W, H) * .62;
    const bolt = seg(o, 0, .32);
    const u = seg(o, .32, 1, ease.inOut);
    const dx = u * (W * .5 + Rd + 10), ang = dx / Rd;
    g.save(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#010103'; g.beginPath(); g.rect(-9, -9, W + 18, H + 18);
    g.arc(cx, cy, Rd * .98, 0, 7); g.fill('evenodd'); g.restore();
    g.save(); g.translate(cx + dx, cy); g.rotate(ang);
    g.beginPath(); g.arc(0, 0, Rd, 0, 7);
    if (u > 0) g.arc(0, 0, Rh, 0, 7, true);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#010103';
    g.fill(u > 0 ? 'evenodd' : 'nonzero');
    k.stroke((p) => p.arc(0, 0, Rh, 0, 7), EDGE, .3, 1.3);
    k.stroke((p) => p.arc(0, 0, Rh + c * 1.6, 0, 7), EDGE, .12, 1);
    const e = (1 - bolt) * c * .9, r0 = Rh + c * .35, r1 = r0 + c * .5 + e;
    for (let i = 0; i < 16; i++) {
      const t = i / 16 * 6.2832, ct = Math.cos(t), st = Math.sin(t);
      k.line(r0 * ct, r0 * st, r1 * ct, r1 * st, i % 4 ? EDGE : ACC, .28,
        2.2);
    }
    g.restore();
  },
  sound(s) { for (let i = 0; i < 4; i++) s.latch(.06 + .1 * i, .045);
    s.servo(.55, 1.2, .033, 90); s.thump(1.75, .14); },
  haptic: [[.06, 8], [.16, 8], [.26, 8], [.36, 8], [1.7, 25]],
};

export const louvres = {             // doors/06
  name: 'Louvres', dur: 1.5, behind: 'grid',
  fn(k, g, o) {
    const { W, H, cx, cy } = k, s = k.half(.55), c = k.cell;
    k.fill((p) => p.roundRect(cx - s, cy - s, 2 * s, 2 * s, c * .45));
    const n = Math.ceil(H / c) + 2;
    for (let j = -n; j <= n; j++) {
      const y = cy + j * c;
      if (y < -c || y > H + c) continue;
      const far = Math.max(0, Math.abs(j) - 3.5);
      const u = seg(o, .04 + .07 * far, .45 + .07 * far, ease.inOut);
      const h = c * (1 - u) / 2;
      const a = .17 * (1 - u) + .1 * ease.bell(u);
      const inside = Math.abs(j) <= 3;
      if (inside) {
        if (h > .2) k.fill((p) => { p.rect(-5, y - h, cx - s - 2 + 5, 2 * h);
          p.rect(cx + s + 2, y - h, W - cx - s + 3, 2 * h); });
        k.line(-5, y - h, cx - s - 2, y - h, EDGE, a, 1);
        k.line(cx + s + 2, y - h, W + 5, y - h, EDGE, a, 1);
      } else {
        if (h > .2) k.fill((p) => p.rect(-5, y - h, W + 10, 2 * h));
        k.line(-5, y - h, W + 5, y - h, EDGE, a, 1);
      }
    }
    k.housing(.3 * (1 - seg(o, .2, .6)), .55);
  },
  sound(s) { for (let i = 0; i < 7; i++) s.tone(1500 - 90 * i, .05 + .11 * i,
    .04, .032, 'triangle', .1); s.hiss(.05, .9, .022); },
  haptic: [[0, 5], [.22, 5], [.44, 5], [.66, 5]],
};

export const airlock = {              // doors/07
  name: 'Airlock', dur: 1.7, behind: 'light',
  fn(k, g, o) {
    const { W, H, cx, cy } = k, c = k.cell;
    const B = Math.hypot(W, H);
    const vent = seg(o, 0, .35, ease.out);
    const u = seg(o, .32, 1, ease.inOut);
    for (let w = 0; w < 4; w++) {
      const ux = [0, 1, 0, -1][w], uy = [-1, 0, 1, 0][w];
      const px = -uy, py = ux;
      const pts = [[cx, cy], [cx + (ux + px) * B, cy + (uy + py) * B],
        [cx + (ux - px) * B, cy + (uy - py) * B]];
      const d = u * B * .55;
      k.leaf(pts, ux * d, uy * d, () => {
        k.outsideBoard(() => {
          k.line(cx, cy, cx + (ux + px) * B, cy + (uy + py) * B, EDGE, .24,
            1.2);
          k.line(cx, cy, cx + (ux - px) * B, cy + (uy - py) * B, EDGE, .24,
            1.2); }, .6);
        k.housing(.3, .55);
        for (let i = 0; i < 2; i++) {
          const m = i ? 1.55 : 1.05, q = k.half(.55 + m);
          k.stroke((p) => p.roundRect(cx - q, cy - q, 2 * q, 2 * q,
            c * (.5 + m * .4)), i ? EDGE : ACC, (i ? .12 : .2)
            * (1 - vent * .6) + (i ? 0 : .25 * ease.bell(vent)),
          i ? 1 : 2.2);
        }
      });
    }
  },
  sound(s) { s.hiss(0, .8, .055); s.servo(.55, 1.1, .03, 130);
    s.thump(1.65, .12); },
  haptic: [[0, 20], [.6, 8], [1.6, 12]],
};

export const ringDoor = {             // doors/08
  name: 'Ring door', dur: 1.8, behind: 'grid',
  fn(k, g, o) {
    const { W, H, cx, cy } = k, s = k.half(.55), c = k.cell;
    const R0 = s * 1.05, R1 = Math.hypot(W, H) * .72;
    const turn = seg(o, 0, .45);
    const u = seg(o, .45, 1, ease.inOut);
    const ex = (R1 - R0) * u, aim = -Math.PI / 2, gap = .32;
    g.save(); g.beginPath(); g.rect(-9, -9, W + 18, H + 18);
    g.arc(cx, cy, R0 + ex, 0, 7); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#010103'; g.fill('evenodd'); g.restore();
    for (let i = 0; i < 3; i++) {
      const r = R0 + c * (.25 + .95 * i);
      const ang = aim + [2.1, -1.6, 2.7][i] * (1 - turn);
      const R = r + ex * (1 + .3 * i), a = (i === 1 ? .26 : .2) * (1 - u * .8);
      k.stroke((p) => p.arc(cx, cy, R, ang + gap / 2, ang - gap / 2 + 6.2832),
        i === 1 ? ACC : EDGE, a + .15 * ease.bell((o - .4) / .15), 1.6);
    }
    k.housing(.28 * (1 - u), .55);
  },
  sound(s) {
    s.servo(0, .8, .03, 220);
    for (let i = 0; i < 3; i++) s.latch(.78 + .1 * i, .04 + .01 * i);
    s.hiss(.85, .8, .03);
  },
  haptic: [[.78, 6], [.88, 6], [.98, 10]],
};

export const blast = {                // doors/02
  name: 'Blast segments', dur: 1.7, behind: 'grid',
  fn(k, g, o) {
    const { W, H, cx, cy } = k, s = k.half(.55), c = k.cell;
    k.fill((p) => p.roundRect(cx - s, cy - s, 2 * s, 2 * s, c * .45));
    const top = cy - 3.5 * c, bot = cy + 3.5 * c;
    const band = (y0, y1, i) => {
      const dir = ((i + 4) % 2 ? 1 : -1);
      const st = .08 + .06 * Math.min(i, 6);
      const dx = dir * seg(o, st, st + .55) * (W + 20);
      k.leaf(rect(-5, y0, W + 10, y1 - y0), dx, 0, () => {
        k.line(-5, y0 + .5, W + 5, y0 + .5, EDGE, .2, 1.1);
        const lx = dir > 0 ? W - c * .7 : c * .7;
        k.line(lx, y0 + c * .55, lx, y1 - c * .55, ACC, .2, 1.3);
      });
    };
    for (let y = top, i = 0; y > -2 * c; y -= 2 * c, i++) band(y - 2 * c, y, i);
    for (let y = bot, i = 0; y < H + 2 * c; y += 2 * c, i++) band(y, y + 2 * c,
      i);
    const u = seg(o, 0, .55);
    k.leaf(rect(-5, top, cx - s + 3, bot - top), -u * (cx + 10), 0, () =>
      k.line(cx - s - 2, top + c * .3, cx - s - 2, bot - c * .3, EDGE, .26,
        1.3));
    k.leaf(rect(cx + s + 2, top, W - cx - s + 3, bot - top), u * (cx + 10), 0,
      () => k.line(cx + s + 2, top + c * .3, cx + s + 2, bot - c * .3, EDGE,
        .26, 1.3));
    k.housing(.3 * (1 - seg(o, 0, .3)), .55);
  },
  sound(s) {
    for (let i = 0; i < 5; i++) s.thump(.12 + .16 * i, .16);
    s.servo(.05, 1.3, .026, 120); s.hiss(0, .35, .03);
  },
  haptic: [[.12, 10], [.28, 10], [.44, 10], [.6, 10]],
};

export const hatch = {                // doors/10
  name: 'Hatch', dur: 1.6, behind: 'light',
  fn(k, g, o) {
    const { W, H, cx, cy } = k, s = k.half(.55), c = k.cell;
    const dog = seg(o, 0, .3);
    const u = seg(o, .3, 1, ease.inOut);
    const sy = Math.cos(u * 1.5708);
    g.save(); g.scale(1, sy);
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#010103';
    g.fillRect(-5, -5, W + 10, H + 10); g.restore();
    if (sy < .004) return;
    g.save(); g.scale(1, sy);
    const m = c * .4;
    k.stroke((p) => p.roundRect(m, m, W - 2 * m, H - 2 * m, 18), EDGE,
      .16 + .2 * u, 1.2);
    k.stroke((p) => p.roundRect(m * 2.4, m * 2.4, W - 4.8 * m, H - 4.8 * m,
      14), EDGE, .08, 1);
    k.housing(.3 * (1 - seg(o, .3, .6)), .55);
    for (let sd = -1; sd <= 1; sd += 2) {
      const y = cy + sd * (s + c * 1.15);
      const ang = sd * dog * 1.5708, L = c * 1.2;
      const ca = Math.cos(ang) * L, sa = Math.sin(ang) * L;
      k.line(cx - ca, y - sa, cx + ca, y + sa, ACC, .3, 2.4);
      k.stroke((p) => p.arc(cx, y, c * .16, 0, 7), EDGE, .3, 1.2);
    }
    g.restore();
  },
  sound(s) { s.latch(.04, .055); s.latch(.28, .055);
    s.servo(.48, 1.1, .03, 110); s.hiss(.5, .8, .03); },
  haptic: [[.04, 10], [.28, 10], [1.5, 20]],
};

export const diagonal = {             // doors/03
  name: 'Diagonal split', dur: 1.5, behind: 'corridor',
  fn(k, g, o) {
    const { W, H, cx, cy } = k, c = k.cell;
    const a = -1.05, dx = Math.cos(a), dy = Math.sin(a), nx = -dy, ny = dx;
    const B = Math.hypot(W, H) * 1.2;
    const crack = 2.5 * seg(o, 0, .12, ease.out);
    const d = crack + B * .62 * seg(o, .15, 1);
    const seal = .3 + .3 * ease.bell(o / .3);
    for (let sg = -1; sg <= 1; sg += 2) {
      const pts = [[cx - dx * B, cy - dy * B], [cx + dx * B, cy + dy * B],
        [cx + dx * B + sg * nx * B, cy + dy * B + sg * ny * B],
        [cx - dx * B + sg * nx * B, cy - dy * B + sg * ny * B]];
      k.leaf(pts, sg * nx * d, sg * ny * d, () => {
        k.housing(.3, .55);
        k.outsideBoard(() => {
          k.line(cx - dx * B, cy - dy * B, cx + dx * B, cy + dy * B, EDGE,
            seal, 1.3);
          const off = sg * c * .9;
          k.line(cx - dx * B + nx * off, cy - dy * B + ny * off,
            cx + dx * B + nx * off, cy + dy * B + ny * off, EDGE, .1, 1);
        }, .6);
      });
    }
  },
  sound(s) { s.hiss(0, .5, .04); s.servo(.18, 1.1, .03, 170);
    s.latch(1.45, .05); },
  haptic: [[0, 8], [1.4, 14]],
};

// The lock leaves with its door: one wall-high leaf holding the board
// sinks out of view and the aligned grid behind fills the whole screen,
// including the board's own cells (same pitch and phase).
export const liftAway = {
  name: 'Sink away', dur: 1.5, behind: 'grid', carry: true,
  fn(k, g, o) {
    const { W, H, cx, cy } = k, s = k.half(.55), c = k.cell;
    const u = seg(o, .1, 1, ease.inOut), d = (H + 12) * u;
    k.cdy = d;
    k.leaf(rect(-5, -5, W + 10, H + 10), 0, d, () => {
      k.housing(.3, .55);
      k.stroke((p) => p.roundRect(c * .35, c * .35, W - c * .7, H - c * .7,
        16), EDGE, .12, 1);
      k.line(cx - c * .7, cy + s + c * .5, cx + c * .7, cy + s + c * .5, ACC,
        .26, 2);
    });
    // board balls fade as they leave so the grid's own balls take over
    k.ca = 1 - seg(o, .1, .6, ease.sine);
  },
  sound(s) { s.latch(0, .05); s.servo(.1, 1.3, .03, 120);
    s.pad(392, .9, 1.2, .035); },
  haptic: [[0, 10], [1.4, 12]],
};
