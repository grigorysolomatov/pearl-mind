// 01 Service lift: Side hall turned into a lift. The shaft runs down the
// right edge; each basement floor B1, B2 ... is one vault room. The car
// is the scroll thumb; tap a room and the car rides there.
import { mapKit } from './lib/kit.js?v=maps3a';
import { lift } from './lib/lift.js?v=maps3a';
const kit = await mapKit({ title: 'Vaults', bg: 'dim' });
lift(kit, { dir: 'down' });
