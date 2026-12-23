// Test commands for the dungeons.
import { DUNGEONS, dungeonOf } from '../../dungeon.js';
import { cellCenter, nearestFree, toCell } from '../../path.js';
import { RAGE_AFTER } from '../bosses/colossus.js';
import { reply } from './reply.js';

const PHASE_LIFE = { 1: 0.95, 2: 0.55, 3: 0.25 }; // of the Colossus's life
const GLACIER_MIDDLE = { x: 800, z: 6 };
const BESIDE = 5; // metres from a guardian
const SEARCH = 12; // cells to look through for open ground

export const dungeonCommands = {
  // Into a new copy: k (cave or glacier), lv (its level, if above the player's: they are raised to it).
  dungeon(sim, player, { k: key, lv: level }) {
    const before = player.level;
    if (+level) {
      player.level = Math.max(player.level, +level);
      sim.recalc(player);
    }
    sim.enterDungeon(player, DUNGEONS[key] ? key : 'glacier');
    if (player.level !== before) player.dirty = true;
  },

  // To a room of the dungeon the player is in: r (its id). An unknown one lists them.
  room(sim, player, { r: id }) {
    const dungeon = dungeonOf(player.zone);
    const rooms = dungeon ? [...dungeon.rooms, ...(dungeon.polys || [])] : [];
    const room = rooms.find(candidate => candidate.id === id);
    if (room) {
      Object.assign(player, { x: room.x, z: room.z + Math.min(2, room.r * 0.3), path: [] });
    } else {
      reply(sim, player, dungeon ? `Rooms: ${rooms.map(({ id }) => id).join(' ')}` : 'Not in a dungeon');
    }
  },

  // Beside a guardian of the glacier: m (matron, warden or herald).
  mini(sim, player, { m: id }) {
    const copy = getCopy(sim, player);
    const guardian = copy && DUNGEONS[copy.key].minis?.find(mini => mini.id === id);
    if (!guardian) return;
    const isGuardian = entity => entity.dg === copy.id && entity.mini === id && entity.hp > 0;
    const place = [...sim.ents.values()].find(isGuardian) || guardian;
    // on the side of the middle
    const angle = Math.atan2(guardian.x - GLACIER_MIDDLE.x, guardian.z - GLACIER_MIDDLE.z);
    const grid = sim.grids[player.zone];
    const wanted = toCell(grid, place.x - Math.sin(angle) * BESIDE, place.z - Math.cos(angle) * BESIDE);
    const cell = nearestFree(grid, ...wanted, SEARCH);
    if (!cell) return;
    const [x, z] = cellCenter(grid, ...cell);
    Object.assign(player, { x, z, path: [] });
  },

  // All three Frost Runes.
  runes(sim, player) {
    const copy = getCopy(sim, player);
    if (!copy?.ob) return;
    for (let count = copy.ob.runes; count < DUNGEONS[copy.key].minis.length; count++) sim.takeRune(player);
  },

  // Lights every brazier.
  braziers(sim, player) {
    const copy = getCopy(sim, player);
    copy?.ob?.br.forEach((_, index) => sim.lightBrazier(copy, index));
  },

  // The life of the boss and the guardians: f (a share of all of it), k (only this one).
  hp(sim, player, { k: which, f: share }) {
    const copy = getCopy(sim, player);
    if (!copy) return;
    for (const entity of sim.ents.values()) {
      const isLeader = entity.def?.boss || entity.def?.mini;
      if (entity.dg !== copy.id || entity.hp <= 0 || !isLeader) continue;
      if (which && entity.kind !== which && entity.mini !== which) continue;
      entity.hp = Math.max(1, Math.round(entity.maxHp * (+share || 0.5)));
    }
  },

  // The Colossus to a phase of its fight: n (1, 2 or 3).
  phase(sim, player, { n: phase }) {
    const boss = getCopy(sim, player)?.boss;
    if (boss?.hp > 0) boss.hp = Math.round(boss.maxHp * (PHASE_LIFE[phase] || PHASE_LIFE[1]));
  },

  // The Colossus about to rage.
  enrage(sim, player) {
    const fight = getCopy(sim, player)?.boss?.bs;
    if (fight) fight.fightT = RAGE_AFTER - 1;
  },
};

// The copy of a dungeon the player is in, if any.
const getCopy = (sim, { dg }) => (dg ? sim.dungeons.get(dg) : undefined);
