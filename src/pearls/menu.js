// Start menu. Tapping an item fades out the title and the other items,
// and the tapped item glides and grows into the title's place: it
// becomes the heading of that screen, and a Back button fades in at
// the bottom. Back (or the phone's back button) reverses it. The screens themselves are
// empty for now; onEnter/onLeave are where they will hook in.

const MS = 650; // length of the glide and the fades
const EASE = 'cubic-bezier(.65,0,.35,1)'; // ease in and out

// onPop() runs first on a back step; returning true means it handled
// it (e.g. closing a level) and the screen stays open.
export function startMenu({ onEnter = () => {}, onLeave = () => {},
  onPop = () => false } = {}) {
  const title = document.getElementById('title');
  const items = [...document.querySelectorAll('#menu button')];
  const back = document.getElementById('back');
  let open = null; // the item that is the heading now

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
    open = null;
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
  back.addEventListener('click', () => history.back()); // -> leave()
  window.addEventListener('popstate', () => { if (!onPop()) leave(); });
  window.addEventListener('resize', () => {
    if (!open) return;
    open.style.transition = 'none';
    place(open);
  });
}
