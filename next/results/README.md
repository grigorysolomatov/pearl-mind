# Result screen mockups (design/results -> next/results/)

Twenty takes on the screen after the vault opens. Mockups only: nothing
here is wired into design/neon-game/. 01-10 by Euler, 11-20 by a second
card (Astra).

## What every version must show (the game's receipt.js facts)
- the level pair (start -> target thumbnails)
- the medal of this run (bronze / silver / gold / diamond, coin art)
- moves, time, undos
- 'Your best' + best medal + best count, only when best < this run
- the histogram: "Players' best runs" when >= 3 OTHER players solved it,
  else "Your runs"; this run's column marked
- 'A new picture awaits' + the opened level, only on a first clear
- actions: Next (when there is a next level), Retry, Levels (back), Share
  (+ a status line)
- never the optimum, except the designer-only `?best=1` ('Best possible')
- no medal words are required; tier names are optional

## Contract
- A version is `NN.html` + an entry in `results.json`
  (`{n, file, name, desc}`; `file: null` = 'coming' slot). Keep the
  `n` order; fill slots 11-20 by replacing their `file`, `name`, `desc`.
- `NN.html` links `kit.css`, has `<main id="app"></main>` and calls
  `boot({ bg, bgDim, build(d, k) })` from `kit.js`:
  - `bg`: `'none'` (plain black), `'wheel'` (the Turning wheel, CSS
    brightness `bgDim`, default .45) or `'oval'` (wheel + the menu's
    soft dark oval).
  - `build(d, k)` returns ONE element; mark parts with `k.at(node, i)`
    (i = 0..4) for the staggered entrance (<= 0.8 s, no flashing).
  - `d`: `level, n, seconds, undos, medal, best, bestMedal, improved,
    unlocked, next, own, players, revealBest, firstClear, label`.
  - `k`: `el, pair, thumb, medal, picture(pts, px)` (big disc picture),
    `STATS(d)` (`[{v,l}]` moves/time/undos), `histEl(d, h, label)`,
    `chart(d)`, `bestEl(d, text)`, `unlockEl(d, px, text)`,
    `actionsEl(d)` (Next / Retry + Levels / Share), `button`,
    `iconButton(label, action, icon, cls)`, `time`, `plural`,
    `MEDAL_NAME`, `MEDAL_RGB` (fixed material colours), `palette`.
- Shared look in `kit.css`: `.t-title` (pink tube), `.t-cyan`,
  `.t-amber`, `.t-small`, `.t-label`; buttons `.btn` (cyan tube, 56 px),
  `.btn.primary` (pink), `.btn.amber`, `.btn.plain`. Put version-only
  CSS in the page's `<style>`.
- Outcomes (`kit.js` OUTCOMES), level 'Two = Three' (Play, real ids):
  0 diamond first clear (4 moves, 38 s, 0 undos), 1 silver replay
  (6 moves, best 4 diamond), 2 bronze first clear (11 moves). Shared
  counts = the live service's histogram for two-three on 12-16
  (`{"4":3}`) plus this run.
- URL: `?o=0|1|2`, `?tile=1` (gallery: no bar, entrance replays every
  6 s), `?clean=1` (poster: no bar, no entrance), `?t=<s>` freezes the
  wheel, `?best=1` designer reveal.
- Copies from design/neon-game/ (do not import from there; it changes):
  visuals.js (palette import without ?v), palette.js, levels.js, bg.js,
  medals/, fonts/.

## QA
`SHOTS=<dir> VERSIONS=11,12 uv run --no-project --with websockets python
design/results/qa.py` (server on :8187 serving the worktree). One
headless chromium under nice 19; per version x outcome at 393x851 DPR 2:
console errors, `res.check()` (text overflow / off-screen, tap targets
< 48 px), a screenshot, and `posters/NN.jpg` (outcome 0, clean). Look
at every screenshot. 'ALL OK' plus empty issues = pass.
