// Entering a test server (RAVENHOLD_DEV=1): shopkeepers that exist only there, and links that start you somewhere, such
// as the map editor's "Play here":
//   ?tp=x,z      at this spot
//   ?dg=key      in a fresh copy of this dungeon
//   ?kit=gems    with every gem your skills can take, and sockets
// Any other server ignores the messages these send.
import { VENDORS } from '../../../shared/world.js';

const SPOT = /^(-?[\d.]+),(-?[\d.]+)$/;
const DUNGEON_KEY = /^[a-z][a-z0-9_]*$/;
// ms after the welcome, so the character is in the world first
const START_DELAY = 300;
const KIT_DELAY = 600;
const DUNGEON_DELAY = 2500; // time for the dungeon to open before moving inside it

export function removeTestVendors(game) {
  removeWhere(game.vendorNpcs, vendorNpc => {
    if (!vendorNpc.V.dev) return false;
    vendorNpc.c?.root.removeFromParent();
    vendorNpc.el.remove();
    removeWhere(game.npcs, npc => npc === vendorNpc.c);
    return true;
  });
  // off the world map too
  removeWhere(VENDORS, vendor => vendor.dev);
}

export function runTestStart(game) {
  const query = new URLSearchParams(location.search);
  const spot = SPOT.exec(query.get('tp') || '');
  const dungeonKey = DUNGEON_KEY.exec(query.get('dg') || '')?.[0];
  const kit = query.get('kit');
  const sendLater = (message, delay) => setTimeout(() => game.net.send({ t: 'dev', ...message }), delay);

  if (dungeonKey) sendLater({ c: 'dungeon', k: dungeonKey }, START_DELAY);
  if (spot) {
    const [, x, z] = spot;
    sendLater({ c: 'tp', x: Number(x), z: Number(z) }, dungeonKey ? DUNGEON_DELAY : START_DELAY);
  }
  if (kit === 'gems') sendLater({ c: 'gemkit' }, KIT_DELAY);
  // a reload then starts normally
  if (spot || dungeonKey || kit) history.replaceState(null, '', location.pathname);
}

function removeWhere(list, isUnwanted) {
  for (let index = list.length - 1; index >= 0; index--) {
    if (isUnwanted(list[index])) list.splice(index, 1);
  }
}
