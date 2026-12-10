// Start menu. Tapping an item fades out the title and the other items,
// and the tapped item glides and grows into the title's place: it
// becomes the heading of that screen, and a Back button fades in at
// the bottom. Back (or the phone's back button) reverses it. The screens themselves are
// empty for now; onEnter/onLeave are where they will hook in.

const MS = 650; // length of the glide and the fades
// ease-out cubic (12-10), the same curve as every other screen change;
// old: 'cubic-bezier(.65,0,.35,1)' (ease in and out)
const EASE = 'cubic-bezier(.33,1,.68,1)';

// onPop() runs first on a back step; returning true means it handled
// it (e.g. closing a level) and the screen stays open; 'queue' means a
// level is still on its way out: the screen closes when flushLeave()
// is called. Returns { back, flushLeave }.
// One Back per history step (12-10): taps while a step is still
// travelling are ignored, so quick double taps never pop past the
// game's own history entries. false restores plain history.back().
const BACK_GUARD = true;
// The title never overlaps the menu (12-10): on short or wide screens
// it first moves up (not above TITLE_MIN_TOP of the height), then
// shrinks. The menu itself stays centred. false restores the CSS
// placement.
const FIT_TITLE = true;
const TITLE_MIN_TOP = 0.05; // share of the screen height
const TITLE_GAP = 0.04; // room above the menu, share of the height
export function startMenu({ onEnter = () => {}, onLeave = () => {},
  onPop = () => false, busy = () => false } = {}) {
  const title = document.getElementById('title');
  const items = [...document.querySelectorAll('#menu button')];
  const back = document.getElementById('back');
  let open = null; // the item that is the heading now
  function fitTitle() {
    if (!FIT_TITLE) return;
    title.style.top = ''; title.style.fontSize = '';
    const menu = document.getElementById('menu').getBoundingClientRect();
    const t = title.getBoundingClientRect();
    const H = innerHeight; const room = menu.top - TITLE_GAP * H;
    if (t.bottom <= room) return;
    const top = Math.max(TITLE_MIN_TOP * H, room - t.height);
    title.style.top = `${top}px`;
    if (top + t.height > room) {
      const fs = parseFloat(getComputedStyle(title).fontSize);
      title.style.fontSize = `${Math.max(20, fs * (room - top) / t.height)}px`;
    }
  }
  fitTitle();
  if (document.fonts) document.fonts.ready.then(fitTitle);
  window.addEventListener('resize', fitTitle);
  let popping = 0; // a history step is under way (timer id)
  let queued = false; // a leave waits for the level to finish closing

  const fade = (el, on) => {
    el.style.transition = `opacity ${MS}ms ${EASE}`;
    el.style.opacity = on ? '1' : '0';
    el.style.pointerEvents = on ? 'auto' : 'none';
  };

  // Move and scale `el` so it sits where the title is, at its size.
  function place(el) {
    el.style.transform = '';
    const r = el.getBoundingClientRect();
    const m = el.querySelector('.mark');
    const mw = m ? m.getBoundingClientRect().width
      + parseFloat(getComputedStyle(m).marginRight) : 0;
    const t = title.getBoundingClientRect();
    const s = parseFloat(getComputedStyle(title).fontSize)
      / parseFloat(getComputedStyle(el).fontSize);
    // Scaling is about the button's centre, so the word's offset from
    // it (half the bullet) grows by s too; the word lands centred.
    const dx = t.left + t.width / 2 - (r.left + r.width / 2 + s * mw / 2);
    const dy = t.top + t.height / 2 - (r.top + r.height / 2);
    el.style.transform = `translate(${dx}px, ${dy}px) scale(${s})`;
  }

  function enter(el) {
    if (open) return;
    open = el;
    fade(title, false);
    items.forEach((b) => { if (b !== el) fade(b, false); });
    el.style.pointerEvents = 'none'; // the heading is not a button
    el.classList.add('heading'); // its bullet fades out
    fade(back, true);
    el.style.transition = `transform ${MS}ms ${EASE}`;
    place(el);
    history.pushState({ screen: el.dataset.go }, '');
    onEnter(el.dataset.go);
  }

  function leave() {
    if (!open) return;
    const el = open;
    open = null; queued = false;
    fade(title, true);
    items.forEach((b) => { if (b !== el) fade(b, true); });
    el.style.pointerEvents = '';
    el.classList.remove('heading');
    fade(back, false);
    el.style.transition = `transform ${MS}ms ${EASE}`;
    el.style.transform = '';
    onLeave(el.dataset.go);
  }

  items.forEach((b) => b.addEventListener('click', () => enter(b)));
  function goBack() {
    if (!BACK_GUARD) { history.back(); return; }
    if (!open || popping || queued || busy()) return;
    // reset even if no popstate arrives
    popping = setTimeout(() => { popping = 0; }, 800);
    history.back(); // -> popstate
  }
  back.addEventListener('click', goBack);
  window.addEventListener('popstate', () => {
    clearTimeout(popping); popping = 0;
    const r = onPop();
    if (r === 'queue') { queued = !!open; return; }
    if (!r) leave();
  });
  window.addEventListener('resize', () => {
    if (!open) return;
    open.style.transition = 'none';
    place(open);
  });
  return { back: goBack, flushLeave() { if (queued) leave(); } };
}
