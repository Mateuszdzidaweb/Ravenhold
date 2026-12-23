// The people who stand or sit about, and the traders among them.
import { QUEST_NPCS } from '../quests.js';

// Looks only: `look` is who they are drawn as, `rot` where they face. A trader stands where VENDORS has them.
export const NPCS = [
  // the tavern
  { zone: 'tavern', x: 195.5, z: -4.9, rot: 0, pose: 'stand', look: 'barkeep' },
  { zone: 'tavern', x: 193.0, z: -0.25, rot: 0, pose: 'sit', look: 'sailor' },
  { zone: 'tavern', x: 194.2, z: 1.25, rot: Math.PI, pose: 'sit', look: 'merchant' },
  { zone: 'tavern', x: 193.0, z: 4.75, rot: Math.PI, pose: 'sit', look: 'sailor2' },
  { zone: 'tavern', x: 199.3, z: 1.1, rot: Math.PI * 0.75, pose: 'sit', look: 'noble' },
  { zone: 'tavern', x: 202.0, z: -2.3, rot: 0.3, pose: 'sit', look: 'sailor' },
  { zone: 'tavern', x: 198.1, z: -2.55, rot: 0, pose: 'sit', look: 'merchant' },
  // the market square, round the well, and the Exchange's broker
  { zone: 'town', x: 7.2, z: 5.2, rot: 0, pose: 'stand', look: 'merchant' },
  { zone: 'market', x: 268, z: -2.75, rot: 0, pose: 'stand', look: 'noble' },
  { zone: 'town', x: -6.5, z: 5.2, rot: 0, pose: 'stand', look: 'woman' },
  { zone: 'town', x: 6.5, z: 5.2, rot: 0, pose: 'stand', look: 'lapidary' },
  { zone: 'town', x: -6.5, z: -6.5, rot: 0.79, pose: 'stand', look: 'scribe' },
  { zone: 'town', x: 6.5, z: -6.5, rot: -0.79, pose: 'stand', look: 'glamourer' },
  // the forge and the east gate
  { zone: 'town', x: 26.3, z: -7.3, rot: Math.PI / 2, pose: 'stand', look: 'smith' },
  { zone: 'town', x: 33, z: -2.4, rot: -Math.PI / 2, pose: 'stand', look: 'guard' },
  { zone: 'town', x: 33, z: 2.4, rot: -Math.PI / 2, pose: 'stand', look: 'guard' },
  // the outposts
  { zone: 'town', x: 80, z: 66, rot: Math.PI, pose: 'stand', look: 'woman' },
  { zone: 'town', x: 86, z: -9, rot: -Math.PI / 2, pose: 'stand', look: 'guard' },
  { zone: 'town', x: 101, z: -75, rot: 0.6, pose: 'stand', look: 'noble' },
  ...Object.entries(QUEST_NPCS).map(([id, { name, x, z, rot, look }]) => {
    return { zone: 'town', x, z, rot, pose: 'stand', look, id, name };
  }),
];

// Whom you can trade with, and the bounty board. `kind` is what for.
export const VENDORS = [
  { id: 'smith', name: 'Oswin the Smith', kind: 'gear', x: 26.3, z: -7.3, npc: 'smith' },
  { id: 'herbalist', name: 'Mira the Herbalist', kind: 'potions', x: -6.5, z: 5.2, npc: 'woman' },
  // three skill gems for one (shared/gems/trade.js)
  { id: 'lapidary', name: 'Idony the Lapidary', kind: 'gems', x: 6.5, z: 5.2, npc: 'lapidary' },
  // every skill book, for testing: only a RAVENHOLD_DEV=1 server has him
  { id: 'scribe', name: 'Aldric the Scribe', kind: 'books', x: -6.5, z: -6.5, npc: 'scribe', dev: 1 },
  // one item's look on another (shared/looks.js)
  { id: 'glamourer', name: 'Sabine the Glamourer', kind: 'looks', x: 6.5, z: -6.5, npc: 'glamourer' },
  // the market board (server/market.js)
  { id: 'broker', name: 'Hesper Vane, Broker', kind: 'market', zone: 'market', x: 268, z: -2.75, npc: 'noble' },
  // contracts (shared/bounty.js); its `board` prop in the town map blocks the way
  { id: 'board', name: 'Bounty Board', kind: 'board', x: 31, z: 8.2 },
  // the outposts' (shared/waystones.js)
  { id: 'farmcook', name: "Wenna, the Farm's Cook", kind: 'potions', x: 80, z: 66, npc: 'woman' },
  { id: 'quartermaster', name: 'Quartermaster Rusk', kind: 'gear', x: 86, z: -9, npc: 'guard' },
  { id: 'pilgrim', name: 'Brother Cole, Pilgrim', kind: 'potions', x: 101, z: -75, npc: 'noble' },
];
