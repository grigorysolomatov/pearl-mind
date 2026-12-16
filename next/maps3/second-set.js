// Second elevator collection. Geometry is decorative; the shared lift
// owns available floors, hit targets, travel, door timing and sound.
import { mapKit } from './lib/kit.js?v=maps3a';
import { lift, neonText, rr, PINK, CYAN, AMBER }
  from './lib/lift.js?v=maps3a';
import { tube, drawPair, seal, floor } from './lib/plan.js?v=maps3a';

const TAU = Math.PI * 2;
const configs = [
  ['down', 168, PINK, CYAN, 'prism', 'ribbon', 'diamond'],
  ['down', 176, CYAN, AMBER, 'oval', 'beads', 'pill'],
  ['down', 164, AMBER, PINK, 'rib', 'ladder', 'gate'],
  ['up', 180, CYAN, PINK, 'bay', 'ribbon', 'glass'],
  ['down', 184, PINK, AMBER, 'iris', 'beads', 'iris'],
  ['up', 166, PINK, CYAN, 'wing', 'wave', 'diamond'],
  ['down', 172, AMBER, CYAN, 'cassette', 'ladder', 'gate'],
  ['down', 170, CYAN, PINK, 'twin', 'twin', 'glass'],
  ['up', 188, PINK, AMBER, 'arch', 'beads', 'pill'],
  ['down', 192, CYAN, PINK, 'threshold', 'twin', 'iris'],
];
function ellipse(cx, cy, rx, ry, a = 0, b = TAU) {
  return Array.from({ length: 49 }, (_, i) => {
    const t = a + (b - a) * i / 48;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
  });
}
function octagon(a, b, c, d, cut = 15) {
  return [[a + cut, b], [c - cut, b], [c, b + cut],
    [c, d - cut], [c - cut, d], [a + cut, d],
    [a, d - cut], [a, b + cut], [a + cut, b]];
}
export async function start(n) {
  const [dir, FH, primary, accent, shape, track, cabin] = configs[n - 11];
  const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
  const stroke = (g, p, c, a = .7, u = 1, w = 2.4) =>
    tube(g, p, c, a, u, w);
  function room(g, x, f) {
    const [a, b, c, d] = f.rect, cy = f.y, cx = (a + c) / 2;
    const { p, s } = f.rv, col = f.node.palette.light;
    if (p <= 0 && s <= 0) return;
    floor(g, f.rect, .92 * s, 20);
    const edge = (pts, color = col, alpha = .78, width = 2.4) =>
      stroke(g, pts, color, alpha, p, width);
    if (shape === 'prism') {
      edge(octagon(a, b, c, d, 26));
      edge([[a + 26, b + 8], [c - 30, b + 8]], accent, .45);
      edge([[a + 26, d - 8], [c - 30, d - 8]], accent, .45);
    } else if (shape === 'oval') {
      const capsule = (inset) => {
        const ry = (d - b) / 2 - inset, rx = 22;
        const left = ellipse(a + inset + rx, cy, rx, ry,
          Math.PI / 2, Math.PI * 1.5);
        const right = ellipse(c - inset - rx, cy, rx, ry,
          -Math.PI / 2, Math.PI / 2);
        return [...left, ...right, left[0]];
      };
      edge(capsule(0));
      edge(capsule(5), primary, .25, 1.3);
    } else if (shape === 'rib') {
      edge(octagon(a + 7, b + 5, c - 7, d - 5, 10));
      for (const xx of [a, c]) for (const yy of [b + 20, d - 20]) {
        edge([[xx, yy - 12], [xx, yy + 12]], primary, .95, 5);
      }
      edge([[a + 28, b], [c - 28, b]], accent);
    } else if (shape === 'bay') {
      edge([[a + 24, b], [a, b + 24], [a, d - 24],
        [a + 24, d], [c - 10, d]], primary);
      edge([[c - 10, b], [c, b], [c, d]], accent);
      edge([[a + 26, b + 7], [c - 28, b + 7]], col, .4);
    } else if (shape === 'iris') {
      edge(octagon(a, b + 4, c, d - 4, 30));
      edge(ellipse(cx, cy, 46, (d - b) / 2 - 10,
        Math.PI * 1.2, Math.PI * 1.8), accent, .65);
      edge(ellipse(cx, cy, 46, (d - b) / 2 - 10,
        Math.PI * .2, Math.PI * .8), accent, .65);
    } else if (shape === 'wing') {
      edge([[c, cy - 28], [c - 26, b], [a + 20, b],
        [a, cy], [a + 20, d], [c - 26, d], [c, cy + 28]]);
      edge([[a + 22, b + 7], [c - 40, b + 7]], primary, .4);
    } else if (shape === 'cassette') {
      edge(octagon(a, b, c, d, 8), primary, .85, 3.3);
      for (const yy of [b + 10, d - 10]) {
        edge([[a + 25, yy], [c - 25, yy]], col, .45, 1.7);
      }
      for (const xx of [a + 10, c - 10]) {
        kit.ball(g, xx, cy - 20, 8, accent, s);
        kit.ball(g, xx, cy + 20, 8, accent, s);
      }
    } else if (shape === 'twin') {
      edge([[a + 24, b], [a, b + 24], [a, d - 24],
        [a + 24, d], [cx, d]], primary, .85, 3);
      edge([[cx, b], [c - 24, b], [c, b + 24],
        [c, d - 24], [c - 24, d]], accent, .85, 3);
      edge([[cx + 8, d], [c - 25, d]], col, .5);
    } else if (shape === 'arch') {
      const path = ellipse(cx, b + 42, (c - a) / 2, 42, Math.PI, TAU);
      edge([[a, d - 12], [a, b + 42], ...path,
        [c, d - 12], [c - 12, d], [a + 12, d], [a, d - 12]]);
      for (let j = 0; j < 9; j++) {
        const t = Math.PI + j / 8 * Math.PI;
        kit.ball(g, cx + (c - a - 18) / 2 * Math.cos(t),
          b + 42 + 34 * Math.sin(t), 6, accent, .7 * s);
      }
    } else {
      for (const xx of [a + 3, c - 3]) {
        edge([[xx, b + 14], [xx, d - 14]], primary, .9, 4);
      }
      edge([[a + 18, b], [c - 18, b]], accent, .75, 3);
      edge([[a + 18, d], [c - 18, d]], col, .5, 2);
    }
    // A seal and floor label share the left margin, away from previews.
    neonText(g, x.label(f.k), a + 31, cy - 21, 24, accent, s);
    seal(kit, g, f.node, a + 31, cy + 22, 11, x.t, s);
    const px = Math.min(84, Math.max(72, (c - a - 106) / 2));
    drawPair(g, f.node, (a + 62 + c) / 2, cy,
      { px, dir: 'h', gap: 6, aw: 20 }, s, .96 + .04 * s);
    // Short landing bridge, never a line across the picture itself.
    edge([[c, cy - 13], [x.sx0, cy - 13]], accent, .65);
    edge([[c, cy + 13], [x.sx0, cy + 13]], accent, .65);
    if (f.here) {
      for (const yy of [cy - 13, cy + 13]) {
        kit.ball(g, c + 5, yy, 7, accent, .9 * s);
      }
    }
  }
  function shaft(g, x) {
    const first = x.yOf(0) - x.sgn * 70;
    const lo = Math.min(first, x.front), hi = Math.max(first, x.front);
    const cx = (x.sx0 + x.sx1) / 2;
    // Clip both rails to the known frontier, including curved tracks.
    g.save(); g.beginPath(); g.rect(x.sx0 - 4, lo, 70, hi - lo); g.clip();
    if (track === 'wave') {
      for (const sd of [-1, 1]) {
        const pts = [];
        for (let y = lo; y <= hi + 8; y += 8) {
          pts.push([cx + sd * (19 + 5 * Math.sin(y / 68)), y]);
        }
        stroke(g, pts, sd < 0 ? primary : accent, .55);
      }
    } else if (track === 'beads') {
      for (const xx of [x.sx0 + 4, x.sx1 - 4]) {
        kit.dots(g, [[xx, lo], [xx, hi]], {
          gap: 14, cell: 5, rgb: primary, a: .7 });
      }
    } else {
      for (const [j, xx] of [x.sx0 + 4, x.sx1 - 4].entries()) {
        stroke(g, [[xx, lo], [xx, hi]], j ? accent : primary,
          .5, 1, track === 'ribbon' ? 4 : 2);
        if (track === 'twin') stroke(g, [[xx + (j ? -5 : 5), lo],
          [xx + (j ? -5 : 5), hi]], j ? primary : accent, .2, 1, 1);
      }
    }
    // Landing bars exist only for visible floors and the ground lobby.
    for (let k = 0; k <= x.M; k++) {
      const y = x.yOf(k);
      if (y < x.cam.y - FH || y > x.cam.y + x.h + FH) continue;
      if (track === 'ladder') {
        stroke(g, [[x.sx0 + 5, y - 42], [x.sx1 - 5, y - 42]],
          accent, .35, 1, 3);
      }
      for (const xx of [x.sx0 + 3, x.sx1 - 3]) {
        kit.ball(g, xx, y, 7, accent, .85);
      }
    }
    g.restore();
  }
  function car(g, x) {
    const cx = (x.sx0 + x.sx1) / 2, cy = x.carY;
    const w = 39, h = cabin === 'pill' ? 74 : 62;
    g.save(); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#020108'; rr(g, cx - w / 2, cy - h / 2, w, h, 16);
    g.fill(); g.restore();
    let path;
    if (cabin === 'diamond') {
      path = [[cx, cy - 35], [cx + 22, cy - 13], [cx + 22, cy + 13],
        [cx, cy + 35], [cx - 22, cy + 13], [cx - 22, cy - 13],
        [cx, cy - 35]];
    } else if (cabin === 'pill') {
      path = ellipse(cx, cy, 20, 38);
    } else {
      path = octagon(cx - 21, cy - 32, cx + 21, cy + 32,
        cabin === 'glass' ? 12 : 7);
    }
    stroke(g, path, accent, .95, 1, 3);
    const opening = 15 * x.doors;
    for (const sd of [-1, 1]) {
      const xx = cx + sd * (2 + opening);
      if (cabin === 'iris') {
        stroke(g, ellipse(xx, cy, 9 * (1 - .75 * x.doors), 19,
          sd < 0 ? Math.PI / 2 : -Math.PI / 2,
          sd < 0 ? 1.5 * Math.PI : Math.PI / 2), primary, .8);
      } else {
        stroke(g, [[xx, cy - 21], [xx, cy + 21]], primary, .8, 1, 2.2);
      }
    }
    if (cabin === 'gate') {
      for (const yy of [-14, 0, 14]) {
        stroke(g, [[cx - 14, cy + yy], [cx - opening, cy + yy]],
          primary, .5, 1, 1.5);
        stroke(g, [[cx + opening, cy + yy], [cx + 14, cy + yy]],
          primary, .5, 1, 1.5);
      }
    }
    if (x.moving) {
      for (const yy of [-25, 25]) {
        kit.ball(g, cx, cy + yy, 6, primary, .8);
      }
    }
  }
  const app = lift(kit, { dir, FH, SW: 58, PX: 76, park: 'ground',
    room, shaft, car,
    theme: { rail: primary, car: accent, slab: primary, cable: false },
  });
  // Read-only geometry probe for phone/desktop QA.
  window.elevatorVariant = () => ({ n, dir, shape, track, cabin,
    previewDirection: 'right', groundStart: true,
    dpr: app.c.dpr, known: kit.visible().map((v) => v.key) });
}
