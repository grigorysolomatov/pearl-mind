// Second collection: distinct compositions, shared receipt facts.
import { boot } from './kit.js';

export function result(version) {
  boot({ bg: [11, 14, 16, 19, 20].includes(version) ? 'oval' : 'none',
    bgDim: .32, build(d, k) {
      const { el, at } = k;
      const s = el('section', `v${version}`);
      s.style.setProperty('--material', k.MEDAL_RGB[d.medal]);
      const add = (p, ...nodes) => {
        p.append(...nodes.filter(Boolean)); return p;
      };
      const label = text => el('p', 't-label', text);
      const title = text => el('h1', 't-title', text);
      const coin = () => k.medal(d.medal, 'award');
      const pair = () => k.pair(d.level, 46);
      const stats = () => {
        const row = el('div', 'metrics');
        for (const stat of k.STATS(d)) {
          row.append(add(el('div', 'metric'),
            el('strong', '', stat.v), el('span', '', stat.l)));
        }
        return row;
      };
      const records = () => add(el('div', 'records'),
        k.bestEl(d), k.histEl(d, 24));
      const unlock = () => k.unlockEl(d, 30);
      const actions = () => k.actionsEl(d);
      const panel = (...nodes) => add(el('div', 'panel'), ...nodes);
      const head = (...nodes) => add(el('header', 'hero'), ...nodes);
      const stamp = text => el('span', 'stamp', text);
      const seal = () => add(el('div', 'seal'), coin());
      let parts;
      switch (version) {
        case 11: {
          // A vertical ticket split into an award and an evidence stub.
          const ticket = add(el('div', 'ticket'),
            head(label('The door is yours'), coin(), title('Unlocked')),
            panel(pair(), stats(), records()));
          parts = [ticket, unlock(), actions()];
          break;
        }
        case 12: {
          // Three quiet satellites belong to the central medal.
          const orbit = add(el('div', 'orbit'), seal(), stats());
          parts = [head(title('Beautifully done'), pair()), orbit,
            records(), unlock(), actions()];
          break;
        }
        case 13: {
          // One large reward tile, three compact supporting tiles.
          const tiles = el('div', 'tiles');
          tiles.append(head(label('Vault opened'), coin(),
            el('p', 't-cyan', 'Nicely turned.')),
          panel(pair()), panel(stats()), panel(records()));
          parts = [tiles, unlock(), actions()];
          break;
        }
        case 14: {
          // Wide colour field, not a floating card or bottom sheet.
          const banner = head(label('Ball Twister'), title('Open sesame'),
            coin(), pair());
          parts = [banner, stats(), records(), unlock(), actions()];
          break;
        }
        case 15: {
          // A compact two-column award above an open score ledger.
          const summary = head(coin(), add(el('div', 'verdict'),
            label('A clean escape'), title('Vault\nopened'), pair()));
          const ledger = panel(label('This run'), stats(), records());
          parts = [summary, ledger, unlock(), actions()];
          break;
        }
        case 16: {
          // A rounded door-shaped surround; the prize sits in its arch.
          const portal = add(el('div', 'portal'),
            head(coin(), title('Beyond the lock'), pair()),
            stats(), records());
          parts = [portal, unlock(), actions()];
          break;
        }
        case 17: {
          // Decorative constellation lines never connect the level cells.
          const sky = head(el('div', 'stars'), coin(),
            title('A bright finish'), pair());
          parts = [sky, panel(stats(), records()), unlock(), actions()];
          break;
        }
        case 18: {
          // The medal bridges the opening in a horizontal neon ribbon.
          const ribbon = head(stamp('VAULT'), seal(), stamp('OPEN'));
          parts = [title('Beautifully done'), ribbon, pair(),
            stats(), records(), unlock(), actions()];
          break;
        }
        case 19: {
          // A continuous rounded capsule holds the complete result.
          const capsule = add(el('div', 'capsule'),
            head(label('Access granted'), coin(), title('Yours.')),
            pair(), stats(), records(), unlock());
          parts = [capsule, actions()];
          break;
        }
        case 20: {
          // A luminous translucent card with an off-centre colour wash.
          const glass = add(el('div', 'glass'),
            head(label('One more door, opened'), coin(),
              title('Beautiful work'), pair()),
            stats(), records(), unlock());
          parts = [glass, actions()];
          break;
        }
      }
      parts.filter(Boolean).forEach((part, i) => s.append(at(part, i)));
      return s;
    } });
}
