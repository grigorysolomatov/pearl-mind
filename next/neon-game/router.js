// Screen router shared by the navigation mockups. It owns everything
// that must behave the same in every version: the screen stack, browser
// history (back button / back gesture), Escape and keyboard focus,
// sounds and haptics, settings toggles, locked-level notices, the
// right-swipe back gesture and reduced motion. A version supplies only
// how screens animate.
//
//   import { createRouter } from './router.js?v=neon10';
//   const nav = createRouter({
//     root: document.getElementById('stage'),
//     transition: async (ctx) => { ... },   // required, see below
//     drag: { begin, move, end },           // optional, interactive back
//     whoosh: true,                         // sfx.whoosh on every change
//     onchange: (id, arg, dir) => {},       // optional, after each change
//   });
//
// transition(ctx) animates and resolves when done. ctx = { from, to,
// dir (+1 deeper, -1 back), fromId, toId, origin (the pressed item or
// null), root, reduced (true = keep it to a short fade) }. `to` is
// already in root (class "entering"), `from` has class "leaving"; the
// router removes `from` and the classes afterwards. Inputs are ignored
// while a change runs; one Back pressed meanwhile is queued.
//
// drag (interactive swipe back, optional): begin(ctx) is called when a
// right swipe starts on a sub screen (ctx as above, dir -1, `to` built
// and appended); move(p) with progress 0..1; end(commit, velocity)
// returns a Promise once the screen settled. Without drag a right swipe
// of 70 px simply runs back().
//
// window.nav exposes go/back/state for tests.

import { build, PARENT } from './tree.js?v=neon10';
import { sfx, settings } from './sfx.js?v=neon10';

const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
// Only the in-game Motion switch reduces motion: phones with battery
// saver report prefers-reduced-motion and lost the vertical passage.
export const reducedMotion = () => !settings.get('motion');
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const easeOut = 'cubic-bezier(.22, .8, .24, 1)';
export const easeIn = 'cubic-bezier(.5, 0, .75, .3)';
export const easeInOut = 'cubic-bezier(.65, 0, .35, 1)';

// WAAPI helper: animate and resolve on finish; keeps the end state.
export function anim(node, frames, opts) {
  if (!node) return Promise.resolve();
  const a = node.animate(frames, { fill: 'both', ...opts });
  return a.finished.catch(() => {});
}

function fadeSwap(ctx) {
  return Promise.all([
    anim(ctx.from, [{ opacity: 1 }, { opacity: 0 }], { duration: 140 }),
    anim(ctx.to, [{ opacity: 0 }, { opacity: 1 }],
      { duration: 180, delay: 60 }),
  ]);
}

export function createRouter(opts) {
  const root = opts.root;
  const stack = [];      // [{ id, arg, key }] key = item that opened it
  let cur = null;        // current section
  let busy = false;
  let queuedBack = false;
  let silentPops = 0;    // history pops we caused ourselves (swipe)
  const syncMotion = () => document.documentElement.classList
    .toggle('reduced', reducedMotion());
  syncMotion();
  mqReduce.addEventListener?.('change', syncMotion);
  settings.onchange((k) => { if (k === 'motion') syncMotion(); });

  // toast for locked levels
  const toast = document.createElement('div');
  toast.className = 'toast'; toast.setAttribute('role', 'status');
  document.body.append(toast);
  let toastT = 0;
  function say(text) {
    toast.textContent = text; toast.classList.add('on');
    clearTimeout(toastT);
    toastT = setTimeout(() => toast.classList.remove('on'), 1700);
  }

  // focus follows navigation only for keyboard users; after a tap the
  // focus ring would read as a stray highlight
  let keyboard = false;
  addEventListener('keydown', () => { keyboard = true; }, true);
  addEventListener('pointerdown', () => { keyboard = false; }, true);
  function focusIn(sec, key) {
    if (!keyboard) { document.activeElement?.blur?.(); return; }
    let t = key && sec.querySelector(`[data-key="${CSS.escape(key)}"]`);
    if (!t) t = sec.querySelector('.item');
    if (t) t.focus({ preventScroll: true });
    if (t && key) t.scrollIntoView({ block: 'nearest' });
  }

  async function change(id, arg, dir, origin, focusKey) {
    busy = true;
    const started = performance.now();
    const from = cur;
    const to = build(id, arg);
    const built = performance.now() - started;
    to.classList.add('entering');
    if (from) { from.classList.add('leaving'); from.inert = true; }
    to.inert = true;
    root.append(to);
    cur = to;
    toast.classList.remove('on');
    document.documentElement.dataset.screen = id;
    if (from) {
      if (opts.whoosh !== false) sfx.whoosh(dir);
      const ctx = { from, to, dir, origin, root, fromId: from.dataset.screen,
        toId: id, reduced: reducedMotion() };
      try {
        await (ctx.reduced && !opts.reducedTransition ? fadeSwap(ctx)
          : (ctx.reduced ? opts.reducedTransition : opts.transition)(ctx));
      } catch (e) { console.error(e); }
      from.remove();
    }
    to.classList.remove('entering'); to.inert = false;
    to.getAnimations({ subtree: true }).forEach((a) => {
      try { a.commitStyles(); } catch (_) { /* detached */ }
      a.cancel();
    });
    focusIn(to, focusKey);
    busy = false;
    window.neonTimings ??= [];
    window.neonTimings.push({ screen: id, build: built,
      settle: performance.now() - started });
    opts.onchange?.(id, arg, dir);
    if (queuedBack) { queuedBack = false; back(); }
  }

  function go(id, arg = null, origin = null) {
    if (busy) return;
    const key = origin?.dataset?.key ?? null;
    stack.push({ id, arg, key });
    history.pushState({ i: stack.length - 1, id, arg }, '');
    change(id, arg, 1, origin, null);
  }
  function back() {
    if (stack.length < 2) return false;
    if (busy) { queuedBack = true; return true; }
    sfx.back(); sfx.haptic();
    history.back(); // popstate runs the change
    return true;
  }
  addEventListener('popstate', (e) => {
    if (silentPops) { silentPops--; return; }
    const i = Math.max(0, e.state?.i ?? 0);
    if (busy) {
      // a pop during a change: settle afterwards
      const wait = setInterval(() => {
        if (!busy) { clearInterval(wait); applyPop(e.state, i); }
      }, 30);
      return;
    }
    applyPop(e.state, i);
  });
  function applyPop(state, i) {
    if (i < stack.length - 1) {
      const gone = stack.splice(i + 1);
      const t = stack[i];
      change(t.id, t.arg, -1, null, gone[0].key);
    } else if (i > stack.length - 1 && state?.id) {
      stack.push({ id: state.id, arg: state.arg, key: null });
      sfx.confirm();
      change(state.id, state.arg, 1, null, null);
    }
  }

  // clicks on items
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !cur || !cur.contains(b) || busy) return;
    if (b.hasAttribute('data-back')) { back(); return; }
    if (b.dataset.toggle) {
      const k = b.dataset.toggle, on = !settings.get(k);
      if (k === 'sound' && !on) sfx.toggle(false);
      settings.set(k, on);
      if (k !== 'sound' || on) sfx.toggle(on);
      if (k === 'haptics' && on) sfx.haptic();
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      return;
    }
    if (b.hasAttribute('data-locked')) {
      sfx.deny(); say('Solve an open level first'); return;
    }
    if (b.dataset.go) {
      sfx.confirm(); sfx.haptic();
      go(b.dataset.go, b.dataset.arg ?? null, b);
    }
  });
  // press feedback that also works on iOS (where :active needs a hook)
  root.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    b.classList.add('pressed');
    const up = () => {
      b.classList.remove('pressed');
      removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });

  // keyboard: arrows move focus by geometry, Escape/Backspace go back
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape' || e.key === 'Backspace'
      || (e.altKey && e.key === 'ArrowLeft')) {
      if (back()) e.preventDefault();
      return;
    }
    const dirs = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0],
      ArrowRight: [1, 0] };
    const d = dirs[e.key];
    if (!d || !cur || busy || e.altKey) return;
    e.preventDefault();
    const items = [...cur.querySelectorAll('.item, .back')];
    const a = document.activeElement;
    if (!items.includes(a)) { items[0]?.focus(); sfx.tap(); return; }
    const r0 = a.getBoundingClientRect();
    const c0 = [r0.left + r0.width / 2, r0.top + r0.height / 2];
    let best = null, bd = Infinity;
    for (const it of items) {
      if (it === a) continue;
      const r = it.getBoundingClientRect();
      const dx = r.left + r.width / 2 - c0[0], dy = r.top + r.height / 2 - c0[1];
      const along = dx * d[0] + dy * d[1];
      if (along <= 4) continue;
      const across = Math.abs(dx * d[1] - dy * d[0]);
      const score = along + across * 2.5;
      if (score < bd) { bd = score; best = it; }
    }
    if (best) {
      best.focus({ preventScroll: true });
      best.scrollIntoView({ block: 'nearest', behavior: reducedMotion()
        ? 'auto' : 'smooth' });
      sfx.tap();
    }
  });

  // right swipe = back (anywhere on a sub screen, horizontal gesture)
  let sw = null, suppressClickUntil = 0;
  addEventListener('click', (c) => {
    if (performance.now() < suppressClickUntil) {
      c.stopPropagation(); c.preventDefault();
    }
  }, { capture: true });
  root.addEventListener('pointerdown', (e) => {
    if (busy || stack.length < 2 || e.button > 0
      || cur?.dataset.screen === 'level') return;
    sw = { x: e.clientX, y: e.clientY, t: e.timeStamp, id: e.pointerId,
      on: false, ctx: null, lastX: e.clientX, lastT: e.timeStamp, v: 0 };
  });
  addEventListener('pointermove', (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
    if (!sw.on) {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { sw = null; return; }
      if (dx > 12 && dx > Math.abs(dy) * 1.5) {
        sw.on = true;
        if (opts.drag) startDrag();
      } else return;
    }
    const dt = Math.max(1, e.timeStamp - sw.lastT);
    sw.v = 0.7 * sw.v + 0.3 * ((e.clientX - sw.lastX) / dt);
    sw.lastX = e.clientX; sw.lastT = e.timeStamp;
    if (sw.ctx) opts.drag.move(Math.max(0, Math.min(1, dx / innerWidth)));
  }, { passive: true });
  function startDrag() {
    busy = true;
    const prev = stack[stack.length - 2];
    const from = cur, to = build(prev.id, prev.arg);
    to.classList.add('entering'); from.classList.add('leaving');
    to.inert = true; from.inert = true;
    root.insertBefore(to, from);
    sw.ctx = { from, to, dir: -1, origin: null, root, fromId: from.dataset.screen,
      toId: prev.id, reduced: false };
    opts.drag.begin(sw.ctx);
  }
  const endSwipe = async (e) => {
    if (!sw || e.pointerId !== sw.id) return;
    const s = sw; sw = null;
    if (!s.on) return;
    suppressClickUntil = performance.now() + 350; // the click after a drag
    const dx = e.clientX - s.x;
    if (!s.ctx) { if (dx > 70 || s.v > 0.5) back(); return; }
    const commit = dx > innerWidth * 0.35 || s.v > 0.45;
    if (commit) { sfx.back(); sfx.haptic(); }
    await opts.drag.end(commit, s.v);
    const { from, to } = s.ctx;
    if (commit) {
      const gone = stack.pop();
      from.remove(); cur = to;
      silentPops++; history.back();
      document.documentElement.dataset.screen = to.dataset.screen;
      to.classList.remove('entering'); to.inert = false;
      focusIn(to, gone.key);
      opts.onchange?.(to.dataset.screen, null, -1);
    } else {
      to.remove(); from.classList.remove('leaving'); from.inert = false;
    }
    busy = false;
  };
  addEventListener('pointerup', endSwipe);
  addEventListener('pointercancel', (e) => {
    if (sw && sw.ctx) endSwipe({ pointerId: e.pointerId, clientX: sw.x });
    else sw = null;
  });

  // start on the main menu; a reload always starts fresh
  stack.push({ id: 'main', arg: null, key: null });
  history.replaceState({ i: 0, id: 'main', arg: null }, '');
  change('main', null, 1, null, null);

  const api = {
    go: (id, arg) => go(id, arg, null), back,
    replace(id, arg) {
      if (busy) return;
      stack[stack.length - 1] = { id, arg, key: null };
      history.replaceState({ i: stack.length - 1, id, arg }, '');
      change(id, arg, 1, null, null);
    },
    state: () => ({ busy, stack: stack.map((s) => s.id),
      screen: cur?.dataset.screen }),
    current: () => cur, PARENT,
  };
  window.nav = api;
  return api;
}