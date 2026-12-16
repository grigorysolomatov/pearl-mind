// Ten door releases. All geometry is built once, then cached by stage.
export const KINDS = ['counterweight', 'chevron', 'zipper', 'fan',
  'quarters', 'bifold', 'dropgate', 'diamond', 'curtain', 'pinwheel'];
const clamp = u => Math.max(0, Math.min(1, u));
const ramp = (u, a, b) => {
  const t = clamp((u - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export function secondDoors(kind, k) {
  if (!KINDS.includes(kind)) return null;
  const { W, H, cx, cy } = k, B = Math.hypot(W, H) * 1.2;
  const leaves = [], seams = [];
  const rect = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]];
  const add = (poly, mv) => leaves.push({ poly, mv });
  if (kind === 'counterweight' || kind === 'dropgate') {
    if (kind === 'dropgate') {
      add(rect(0, 0, W, H), u => ({ dy: H * 1.1 * u }));
    } else {
      add(rect(0, 0, W, cy), u => ({ dy: -H * .6 * u }));
      add(rect(0, cy, W, H), u => ({ dy: H * .65 * u }));
      seams.push([0, cy, W, cy]);
    }
  } else if (kind === 'chevron') {
    const tip = cx + W * .2;
    add([[0, 0], [cx, 0], [tip, cy], [cx, H], [0, H]],
      u => ({ dx: -W * .85 * u }));
    add([[cx, 0], [W, 0], [W, H], [cx, H], [tip, cy]],
      u => ({ dx: W * .85 * u }));
    seams.push([cx, 0, tip, cy], [tip, cy, cx, H]);
  } else if (kind === 'zipper' || kind === 'curtain') {
    const vertical = kind === 'curtain', n = vertical ? 8 : 10;
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n;
      const delay = vertical ? Math.abs(i - 3.5) * .07 : i * .035;
      add(vertical ? rect(W * a, 0, W * b, H)
        : rect(0, H * a, W, H * b), u => {
        const v = ramp(u, delay, .72 + delay);
        return vertical ? { dy: -H * 1.1 * v }
          : { dx: (i % 2 ? 1 : -1) * W * 1.1 * v };
      });
      if (i) seams.push(vertical ? [W * a, 0, W * a, H]
        : [0, H * a, W, H * a]);
    }
  } else if (kind === 'bifold') {
    for (let i = 0; i < 4; i++) {
      const a = W * i / 4, b = W * (i + 1) / 4;
      const left = i < 2, anchor = left ? a : b;
      add(rect(a, 0, b, H), u => ({
        sx: 1 - u, ax: anchor, ay: cy,
        dx: (left ? -1 : 1) * W * .55 * u,
      }));
      if (i) seams.push([a, 0, a, H]);
    }
  } else if (kind === 'quarters') {
    for (let i = 0; i < 4; i++) {
      const right = i % 2, bottom = i > 1;
      add(rect(right ? cx : 0, bottom ? cy : 0,
        right ? W : cx, bottom ? H : cy), u => ({
        dx: (right ? 1 : -1) * W * .65 * u,
        dy: (bottom ? 1 : -1) * H * .6 * u,
      }));
    }
    seams.push([cx, 0, cx, H], [0, cy, W, cy]);
  } else {
    const n = kind === 'fan' ? 6 : 4;
    const da = 2 * Math.PI / n;
    for (let i = 0; i < n; i++) {
      const mid = -Math.PI / 2 + i * da;
      const point = a => [cx + B * Math.cos(a), cy + B * Math.sin(a)];
      const a = mid - da / 2, b = mid + da / 2;
      add([[cx, cy], point(a), point(mid), point(b)], u => {
        const v = kind === 'fan' ? ramp(u, i * .04, .78 + i * .04) : u;
        return { dx: Math.cos(mid) * B * .8 * v,
          dy: Math.sin(mid) * B * .8 * v,
          rot: kind === 'diamond' ? 0 : v * (kind === 'fan' ? -.65 : .9),
          ax: cx, ay: cy };
      });
      seams.push([cx, cy, ...point(a)]);
    }
  }
  leaves.seams = seams;
  leaves.doubleSeams = true;
  return leaves;
}
