// Things lying on the ground. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { walkable } from '../../path.js';
import { rnd } from '../maths.js';

const LIES_FOR = 180; // seconds
const FOREVER = 1e9;
const RARITY_GOLD = -1; // `r` in the event: what lies there is gold
const RARITY_RUNE = 3;

export class GroundLootPart {
  // `drop`: what it is ({ item }, { gold } or { rune }), and `own`, the player it is for, unless it's anyone's.
  dropLoot(zone, x, z, drop) {
    const isOpen = walkable(this.grids[zone], x, z);
    const loot = {
      id: `l${this.nextId++}`,
      zone,
      x: isOpen ? x : x + rnd(-0.5, 0.5),
      z: isOpen ? z : z + rnd(-0.5, 0.5),
      ...drop,
      t: drop.rune ? FOREVER : LIES_FOR,
    };
    this.loot.set(loot.id, loot);
    this.events.push({
      e: 'drop',
      id: loot.id,
      x: loot.x,
      z: loot.z,
      r: rarityOf(drop),
      ...(drop.own && { o: drop.own }),
      ...(isGear(drop.item) && { g: 1 }), // for the client's loot filter
    });
    return loot;
  }
}

function rarityOf({ item, rune }) {
  if (item) return item.rarity;
  return rune ? RARITY_RUNE : RARITY_GOLD;
}

const isGear = item => !!item && item.slot !== 'potion' && item.slot !== 'stone';
