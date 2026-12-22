// Private copies of the dungeons. Going in makes one for that player: its zone is '<key>~<n>' ('cave~3'; the client is
// told only the key, see server.js) and its creatures are at the player's level. A party shares one, at the level of
// its highest member, and its creatures grow tougher with each member that comes in. Part of the Sim (shared/sim.js
// copies these methods onto it, so `this` is the Sim).
import { CAVE, DUNGEONS, dungeonOf } from '../../dungeon.js';
import { RIFT } from '../../rift.js';
import { closeGates } from './gates.js';
import { spawnGuardians } from './guardians.js';
import { getMembersInside } from './members.js';

const LIFE_PER_MEMBER = 0.6; // of a creature's life, for each member after the first

export class CopiesPart {
  enterDungeon(player, key = 'cave') {
    const place = DUNGEONS[key];
    if (!place) return;
    if (player.level < (place.minLevel || 1)) {
      this.events.push({ e: 'deny', id: player.id, msg: `${place.name} is for level ${place.minLevel} and up` });
      return;
    }
    const partyCopy = findPartyCopy(this, player, key);
    // Their portal into another copy closes with it.
    if (player.tp?.from.dg && player.tp.from.dg !== partyCopy?.id) this.closeTownPortal(player);
    if (player.dg && player.dg !== partyCopy?.id) this.exitCopy(player);
    if (partyCopy) this.joinCopy(player, partyCopy);
    else putInside(this, player, makeCopy(this, player, key));
  }

  joinCopy(player, copy) {
    if (!copy.members.has(player.id)) {
      toughenCreatures(this, copy);
      copy.members.add(player.id);
    }
    if (player.zone === copy.zone) player.dg = copy.id;
    else putInside(this, player, copy);
  }

  // Someone is done with their copy. It ends with the last of them.
  exitCopy(player) {
    const copy = this.dungeons.get(player.dg);
    player.dg = null;
    if (!copy) return;
    copy.members.delete(player.id);
    if (!getMembersInside(this, copy).length) endCopy(this, copy);
    else if (copy.owner === player.id) [copy.owner] = copy.members;
  }

  // Out through its door, or the way out after the boss.
  leaveDungeon(player) {
    const { outside } = dungeonOf(player.zone) || CAVE;
    if (player.dg) this.exitCopy(player);
    Object.assign(player, {
      zone: 'town',
      x: outside.x,
      z: outside.z,
      rot: 0,
      path: [],
      target: null,
      skill: null,
    });
    this.events.push({ e: 'portal', id: player.id, zone: 'town' });
  }
}

// The server adds `partyOf` (server/parties.js): someone playing without it is alone.
const getParty = (sim, player) => sim.partyOf?.(player.id) || [];

function findPartyCopy(sim, player, key) {
  for (const id of getParty(sim, player)) {
    const copy = id !== player.id && sim.dungeons.get(sim.ents.get(id)?.dg);
    if (copy && copy.key === key) return copy;
  }
  return null;
}

function makeCopy(sim, player, key) {
  const place = DUNGEONS[key];
  const id = ++sim.dgSeq;
  const zone = `${key}~${id}`;
  const level = getPartyLevel(sim, player);
  spawnPacks(sim, place, { id, zone, level });
  const copy = {
    id,
    key,
    owner: player.id,
    members: new Set([player.id]),
    zone,
    level,
    total: place.total,
    killed: 0,
    phase: getFirstPhase(place),
    boss: null,
  };
  sim.dungeons.set(id, copy);
  if (place.gates) closeGates(sim, copy);
  if (place.braziers) copy.ob = startObjectives(place);
  sim.caveChests(copy);
  // The boss wakes later: once all is cleared, or as his seal opens.
  if (place.minis) spawnGuardians(sim, copy);
  for (let count = 0; count < (RIFT.dungeon[key] || 0); count++) {
    sim.placeStone(zone, copy);
  }
  return copy;
}

function getPartyLevel(sim, player) {
  const mates = getParty(sim, player).map(id => sim.ents.get(id)).filter(mate => mate?.kind === 'player');
  return Math.max(player.level, ...mates.map(mate => mate.level));
}

function spawnPacks(sim, place, { id, zone, level }) {
  for (const { kind, up = 0, pack: name, pts: spots } of place.packs) {
    const packLevel = level + up;
    for (const [x, z] of spots) {
      sim.spawnEnemy({ kind, x, z, lvl: [packLevel, packLevel], pack: `${name}~${id}` }, zone, id);
    }
  }
}

function getFirstPhase({ rule, boss }) {
  if (rule === 'gates') return 'wall';
  return boss ? 'clear' : 'explore';
}

// What the glacier asks for (gates.js, guardians.js): 1 for each brazier lit, gate opened and guardian killed.
function startObjectives({ braziers, minis: guardians = [] }) {
  return {
    br: braziers.map(() => 0),
    open: {},
    runes: 0,
    minis: Object.fromEntries(guardians.map(({ id }) => [id, 0])),
  };
}

function putInside(sim, player, copy) {
  const { start, total } = DUNGEONS[copy.key];
  Object.assign(player, {
    zone: copy.zone,
    x: start.x,
    z: start.z,
    rot: Math.PI / 2,
    path: [],
    target: null,
    skill: null,
    portal: null,
    pickup: null,
    dg: copy.id,
  });
  sim.events.push(
    { e: 'portal', id: player.id, zone: copy.zone },
    { e: 'dgstart', id: player.id, n: total, dk: copy.key },
  );
  sim.dungeonProgress(player);
}

function toughenCreatures(sim, copy) {
  const { size } = copy.members;
  const growth = (1 + LIFE_PER_MEMBER * size) / (1 + LIFE_PER_MEMBER * (size - 1));
  for (const entity of sim.ents.values()) {
    if (entity.dg !== copy.id || entity.kind === 'player' || entity.hp <= 0 || entity.def?.stone) continue;
    entity.maxHp = Math.round(entity.maxHp * growth);
    entity.hp = Math.round(entity.hp * growth);
  }
}

// Everything in it goes with it.
function endCopy(sim, copy) {
  const { id: copyId, zone, key } = copy;
  sim.dungeons.delete(copyId);
  for (const [id, { dg, kind }] of sim.ents) {
    if (dg === copyId && kind !== 'player') sim.ents.delete(id);
  }
  for (const [id, loot] of sim.loot) {
    if (loot.zone === zone) sim.loot.delete(id);
  }
  for (const [id, chest] of sim.chests) {
    if (chest.dg !== copyId) continue;
    sim.chests.delete(id);
    sim.chestVer++;
  }
  sim.zones = sim.zones.filter(ground => ground.zone !== zone);
  sim.shots = sim.shots.filter(missile => missile.zone !== zone);
  // A copy with gates has a grid of its own.
  if (sim.grids[zone] !== sim.grids[key]) delete sim.grids[zone];
}
