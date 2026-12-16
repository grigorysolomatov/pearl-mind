// Second collection: shared bindings, distinct shop compositions.
import { boot } from './lib/kit.js?v=shop1';

export function shopVersion(v) {
  let selected = 'decoder', ride;
  boot({
    bg: 'dim', bgDim: v === 20 ? .42 : .22,
    sheet: [12, 16, 19].includes(v) ? 'center' : 'bottom',
    build(k) {
      const { el } = k;
      const names = {
        11: 'Pocket money', 12: 'Signal studio', 13: 'Surface express',
        14: 'The exchange', 15: 'A little help', 16: 'Glass cabinet',
        17: 'Supply line', 18: 'The workbench', 19: 'Travel light',
        20: 'Above it all',
      };
      const hints = {
        11: 'Good work down there. Gear up here.',
        12: 'Choose how far the signal takes you.',
        13: 'Your next good move, ready to go.',
        14: 'Turn a good run into a better toolkit.',
        15: 'Just enough help to keep you curious.',
        16: 'Small tools. Wide possibilities.',
        17: 'A quiet stop before the next descent.',
        18: 'Choose a module. Leave with a plan.',
        19: 'Take only the help you want.',
        20: 'A breath of color before you go below.',
      };
      const s = el('section', `collection v${v}`);
      const header = el('header', 'mast');
      const loc = el('span', 'location', 'SURFACE / SPY SUPPLY');
      header.append(loc, el('h1', '', names[v]),
        el('p', 'tagline', hints[v]));
      header.dataset.i = 0;
      const purse = el('div', 'purse');
      purse.append(el('span', 'eyebrow', 'Your spending money'),
        k.wallet('balance'));
      purse.dataset.i = 1;
      const access = el('div', 'access');
      ride = k.shaft({ w: v === 17 ? 68 : 76, h: 104 });
      const route = el('div', 'route');
      route.append(el('span', 'eyebrow', 'GROUND FLOOR'),
        el('b', '', 'Shop at the top'),
        el('span', '', 'Your elevator · B' + k.state.depth));
      const lift = el('button', 'lift-button', 'Ride up ↑');
      lift.onclick = () => ride.ride(1300);
      route.append(lift);
      const mapEntry = el('button', 'map-entry');
      mapEntry.setAttribute('aria-label', 'Ride up to the surface shop');
      mapEntry.append(ride.el);
      mapEntry.onclick = () => ride.ride(1300);
      access.append(route, mapEntry);
      access.dataset.i = 1;
      const inventory = el('div', 'inventory');
      inventory.append(el('span', 'eyebrow', 'In your pocket'),
        k.invStrip(28));
      inventory.dataset.i = 4;
      const list = el('div', 'goods');
      list.dataset.i = 2;
      const selectors = [12, 15, 18].includes(v);
      function card(it, i) {
        const c = el('article', 'product');
        c.dataset.item = it.id;
        c.style.setProperty('--c', it.color);
        c.style.setProperty('--rgb', it.rgb);
        const art = el('div', 'product-art');
        art.dataset.icon = it.id;
        art.append(k.icon(it.id, selectors ? 80 : 48), k.tierDots(it));
        const text = el('div', 'product-text');
        text.append(el('span', 'product-index',
          ['A little nudge', 'A clear direction', 'The whole way'][i]),
        el('h2', '', it.name), el('p', 'effect', it.label));
        if (selectors) text.append(el('p', 'explain', it.line));
        text.append(k.owned(it), k.need(it));
        const buy = k.buyBtn(it, '', 'purchase');
        buy.append(el('span', '', 'Buy'), k.price(it));
        c.append(art, text, buy);
        return c;
      }
      if (selectors) {
        const tabs = el('div', 'choices');
        tabs.setAttribute('aria-label', 'Solver strength');
        for (const it of k.ITEMS) {
          const b = el('button', 'choice');
          b.dataset.pick = it.id;
          b.setAttribute('aria-pressed', String(selected === it.id));
          b.style.setProperty('--c', it.color);
          b.append(k.icon(it.id, 34), el('span', '',
            Number.isFinite(it.moves) ? it.moves + ' move'
              + (it.moves === 1 ? '' : 's') : 'Full solve'));
          b.onclick = () => { selected = it.id; k.rebuild(); };
          tabs.append(b);
        }
        list.append(tabs, card(k.item(selected),
          k.ITEMS.findIndex(it => it.id === selected)));
      } else {
        k.ITEMS.forEach((it, i) => list.append(card(it, i)));
      }
      const future = el('div', 'future');
      future.append(k.soon('Something new, soon', 28));
      const note = el('p', 'promise',
        'Single use · Undo is free · Every vault is solvable without tools');
      const footer = el('footer', 'endnote');
      footer.append(future, note);
      footer.dataset.i = 4;
      s.append(header, purse, access, list, inventory, footer);
      return s;
    },
  });
}
