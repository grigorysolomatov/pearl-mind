# Menu navigation mockups (design/nav)

Five versions of how the chosen start menu (menus2/02 'Neon in a soft
dark centre') navigates. Menus only, no game. Published at next/nav/
by `publish-pearl-mind-next.sh` (copies design/nav; pages load
`../menus/bg.js` and `../menus/fonts/`, which ship as next/menus/).

## Files
- `index.html`: gallery of five phone frames (lazy iframes of `N.html`),
  captions from `nav.json`. A slot without a file shows "coming".
- `nav.json`: `[{ n, file: "N.html", name, desc }]`, one line each.
- `base.css`: the shared 02 look (Tilt Neon, pink title, cyan words,
  amber Settings/Back, `#shade` oval) and all list/toggle styles,
  hover / focus-visible / press (`.pressed`) feedback, reduced motion.
- `tree.js`: menu tree. `build(id, arg)` returns a fresh
  `section.screen`; screens main, learn, play, daily, settings, about,
  level (arg `'<list>:<i>'`, placeholder "Level N would start here").
  Also `DEPTH`, `PARENT`, `TITLES`, `LISTS`, `thumb()`, `pair()`.
  Markup classes are documented at the top of tree.js.
- `levels.js`: generated snapshot of src/pearls/levels.js
  (`node design/nav/make-levels.mjs` from the repo root).
- `sfx.js`: WebAudio sounds `sfx.tap/confirm/back/toggle(on)/deny/
  whoosh(dir)/haptic()`, master volume `VOL`; `settings.get/set/
  onchange` for sound, haptics, motion, god (localStorage `bt-nav.*`).
- `router.js`: `createRouter({ root, transition, drag?, whoosh?,
  onchange?, reducedTransition? })`. It owns the stack, history
  (browser back), Escape/Backspace/Alt+Left, arrow-key focus moves,
  click handling (data-go / data-back / data-toggle),
  sounds + haptics and right-swipe back. Helpers
  `anim(node, frames, opts)` (WAAPI, resolves when done), `easeOut`,
  `easeIn`, `easeInOut`, `reducedMotion()`, `sleep()`, and
  `stagger(i, n, step, cap)` (cascade delay; the whole cascade spans at
  most `cap` ms, so long lists settle as fast as short ones).

## Locked levels and speed
- Lists show only open levels: no locks, no totals, no numbers that
  hint how many exist. Settings > Open all levels (dev switch) shows
  everything. `tree.locked()` decides what is open.
- Thumbnails are drawn once from pre-blurred ball sprites and cached;
  `prewarm()` (called by the router at start) fills the cache at idle,
  so tapping Play builds the list from ready images
  (`window.thumbsReady` = ms the prewarm took).

## Writing a version (N.html)
```html
<link rel="icon" href="data:,">
<link rel="stylesheet" href="base.css">
<div id="shade"></div>
<main id="stage"></main>
<script type="module" src="../menus/bg.js"></script>
<script type="module">
import { createRouter, anim, easeOut } from './router.js';
async function transition({ from, to, dir, fromId, toId, origin }) {
  // animate `from` out and `to` in; resolve when both are done
}
createRouter({ root: document.getElementById('stage'), transition });
</script>
```
- `to` is already appended (class `entering`, inert); `from` is removed
  by the router afterwards. Leftover WAAPI animations on `to` are
  committed and cancelled, so end states need no cleanup.
- `dir` is +1 deeper, -1 back; `origin` is the tapped button (null for
  keyboard-less paths like browser back).
- With reduced motion (OS setting or Settings > Motion off) the router
  uses a short cross-fade unless you pass `reducedTransition`.
- Interactive swipe back: pass `drag: { begin(ctx), move(p 0..1),
  end(commit, velocity) => Promise }` (see 3.html). Without it a right
  swipe of 70 px just goes back.
- Style tweaks go in the version's own `<style>`; never edit base.css,
  tree.js or router.js for one version only (all versions share them).
- Add the version to `nav.json`.

## Testing
Headless chromium at 412x860, CDP mouse taps: main -> Learn -> Back,
Play (3 open levels, no locks) -> open level -> Escape -> history.back(),
Daily, Settings -> Sound toggle (localStorage `bt-nav.sound` = '0',
aria-pressed false) -> About -> Escape x2, arrow keys + Enter, mouse
drag to the right on a sub screen (swipe back). `window.nav.state()`
gives `{ busy, stack, screen }`; `window.sfxLog` lists fired sounds.
`?t=<s>` freezes the background (bg.js).
