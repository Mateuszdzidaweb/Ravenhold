// Treasure chests: where they stand, who may open them, and what falls out. Part of the Sim (shared/sim.js copies these
// methods onto it, so `this` is the Sim). The rules' numbers and a chest's loot are in shared/chests.js.
import { bookDrops } from '../books.js';
import { CHEST_RULES, chestLoot } from '../chests.js';
import { CAVE, DUNGEONS } from '../dungeon.js';
import { greyMul } from '../items.js';
import { walkable } from '../path.js';
import { addToRecord } from '../records.js';
import { regionAt } from '../world.js';
import { isCreature } from './combat/damage.js';
import { dist, rnd } from './maths.js';
import { PARTY } from './party.js';

const FULL_TURN = Math.PI * 2;
const LEAST_IRON = 2; // iron chests always standing in the wilds: the quest "The Stolen Carts" asks for two
const PLACE_TRIES = 60;
const WALL_ROOM = 1.4; // metres from a dungeon's walls

// Salvage materials: `chance` of any, `scrap` pieces of Iron Scrap [least, most] and the chance of a Golden Stone.
const MATERIALS = {
  iron: { chance: 1, scrap: [3, 6], goldenStones: 0.1 },
  wood: { chance: 0.6, scrap: [2, 4], goldenStones: 0 },
};

// How the loot falls in front of the lid.
const SPILL = {
  angle: 0.55, // radians between two things
  distance: 1.1, // metres
  zigzag: 0.35, // every other one further out
  perPlayer: 0.7, // each player's further out than the last one's
};

export class ChestsPart {
  // `chest`: { zone, x, z, kind: 'wood' or 'iron', dg: the dungeon copy it is in, if any }.
  addChest(chest) {
    const id = `c${this.nextId++}`;
    this.chests.set(id, { id, open: false, t: 0, rot: Math.random() * FULL_TURN, ...chest });
    this.chestVer++;
    return id;
  }

  placeWildChest() {
    const spot = pickSpot(this);
    if (spot) this.addChest({ zone: 'town', ...spot });
  }

  // A new copy of a dungeon has a chest on each spot the map gives it (`chests`, placed in /editor), or else in a few
  // of its rooms, different ones each time.
  caveChests(copy) {
    const dungeon = DUNGEONS[copy.key] || CAVE;
    const add = ({ x, z, kind }) => this.addChest({ zone: copy.zone, x, z, kind: kind || 'iron', dg: copy.id });
    if (dungeon.chests?.length) {
      dungeon.chests.forEach(add);
      return;
    }
    for (const room of pickRooms(dungeon)) {
      const spot = findOpenSpot(dungeon, this.grids[copy.zone], room);
      if (spot) add(spot);
    }
  }

  openChest(player, chest) {
    if (isGuarded(this, chest)) {
      this.events.push({ e: 'deny', id: player.id, msg: 'Guarded: clear the camp first' });
      return;
    }
    chest.open = true;
    chest.t = CHEST_RULES.linger;
    this.chestVer++;
    addToRecord(player, 'chests');
    const area = areaOf(chest);
    this.qEvent(player, 'chest', { region: area?.id, kind: chest.kind });
    shareLoot(this, player, chest, area);
    this.events.push({ e: 'chestopen', id: player.id, cid: chest.id, x: chest.x, z: chest.z, k: chest.kind });
  }

  // Opened chests disappear, and in the wilds another one appears later somewhere else.
  tickChests(dt) {
    for (const chest of this.chests.values()) {
      if (!chest.open) continue;
      chest.t -= dt;
      if (chest.t > 0) continue;
      this.chests.delete(chest.id);
      this.chestVer++;
      if (!chest.dg) this.chestDue.push(this.time + rnd(...CHEST_RULES.respawn));
    }
    for (let index = this.chestDue.length - 1; index >= 0; index--) {
      if (this.time < this.chestDue[index]) continue;
      this.chestDue.splice(index, 1);
      this.placeWildChest();
    }
  }
}

function pickSpot({ chests, chestSpots }) {
  const standing = [...chests.values()].filter(({ zone }) => zone === 'town');
  const free = chestSpots.filter(spot => standing.every(chest => dist(chest, spot) >= CHEST_RULES.apart));
  const freeIron = free.filter(({ kind }) => kind === 'iron');
  const ironCount = standing.filter(({ kind, open }) => kind === 'iron' && !open).length;
  const choices = ironCount < LEAST_IRON && freeIron.length ? freeIron : free;
  return choices.length ? choices[Math.floor(Math.random() * choices.length)] : null;
}

// Not at the way in, nor where the boss is.
function pickRooms(dungeon) {
  const [entrance] = dungeon.rooms;
  return dungeon.rooms
    .filter(room => room !== entrance && !room.arena && room.id !== 'throne')
    .sort(() => Math.random() - 0.5)
    .slice(0, CHEST_RULES.cave);
}

function findOpenSpot(dungeon, grid, room) {
  for (let count = 0; count < PLACE_TRIES; count++) {
    const angle = Math.random() * FULL_TURN;
    const distance = room.r * (0.35 + Math.random() * 0.35);
    const x = +(room.x + Math.cos(angle) * distance).toFixed(1);
    const z = +(room.z + Math.sin(angle) * distance).toFixed(1);
    if (dungeon.inside(x, z, WALL_ROOM) && walkable(grid, x, z)) return { x, z };
  }
  return null;
}

function isGuarded(sim, chest) {
  return [...sim.ents.values()].some(
    entity =>
      isCreature(entity) && entity.hp > 0 && entity.zone === chest.zone && dist(entity, chest) < CHEST_RULES.guard,
  );
}

// The region of the wilds it stands in, if any.
const areaOf = chest => (chest.dg ? null : regionAt(chest.x, chest.z));

// Each party member who is near has a roll of their own, as for a kill (combat/kills.js).
function shareLoot(sim, opener, chest, area) {
  const near = sim.partyNear(opener);
  const share = near.length > 1 ? (1 + PARTY.bonus * (near.length - 1)) / near.length : 1;
  let served = 0;
  for (const player of near) {
    if (share < 1 && Math.random() >= share) continue;
    spill(sim, chest, player, rollLoot(sim, player, chest, area), served);
    served++;
  }
}

// In the wilds the loot is of the player's level, unless the area is far below it: then it is of the area's highest,
// and much less (shared/items/grey-loot.js).
function rollLoot(sim, player, chest, area) {
  const grey = area ? greyMul(player.level, area.lvl[1]) : 1;
  let level = grey < 1 ? area.lvl[1] : player.level;
  if (chest.dg) level = sim.dungeons.get(chest.dg)?.level ?? player.level;
  const drops = chestLoot(chest.kind, level, { mf: player.S.mf, gf: player.S.gf, cls: player.cls, grey });
  if (Math.random() < grey) drops.push(...rollMaterials(sim, chest.kind, level));
  drops.push(...bookDrops(chest.kind, player));
  for (const { item } of drops) sim.retier(player, item); // potions of their size
  return drops;
}

function rollMaterials(sim, kind, level) {
  const { chance, scrap, goldenStones } = MATERIALS[kind];
  if (chance < 1 && Math.random() >= chance) return [];
  return sim.matDrops(level, scrap, goldenStones);
}

// In a fan. `served`: how many players' loot lies there already.
function spill(sim, chest, player, drops, served) {
  drops.forEach((drop, index) => {
    const angle = chest.rot + (index - (drops.length - 1) / 2) * SPILL.angle;
    const distance = SPILL.distance + (index % 2) * SPILL.zigzag + served * SPILL.perPlayer;
    const x = chest.x + Math.sin(angle) * distance;
    const z = chest.z + Math.cos(angle) * distance;
    sim.dropLoot(chest.zone, x, z, { ...drop, own: player.id });
  });
}
