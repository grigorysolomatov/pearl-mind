// Small shared state between harness.js and lift.js (no game imports).
const QS = new URLSearchParams(location.search);
export const env = {
  seenKey: 'bt-liftlook.seen',
  shopName: 'Safehouse',
  coins: 0,
  wallet: () => env.coins,
  motion: true,
  reduced: () => !env.motion,
  frozen: QS.has('t') ? 1000 * (+QS.get('t') + 10) : 0,
  tile: QS.has('tile'),
  clean: QS.has('clean'),
};
