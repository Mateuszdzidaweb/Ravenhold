// What a character keeps between sessions, and how long they have played. Fights aren't kept. Part of the Sim
// (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { baseZone, CAVE, dungeonOf } from '../../dungeon.js';
import { SKILL_SAVE } from '../../skills.js';
import { restoreCharacter } from './restore.js';
import { TREE_VERSION } from './restore/passives.js';

const SAVE_VERSION = 1;
const DAYS_KEPT = 14; // of playing time, day by day
const LONGEST_GAP = 3600; // seconds between two saves: more means the clock was changed

export class SavingPart {
  serialize(player) {
    countPlayingTime(player);
    return {
      v: SAVE_VERSION,
      pos: findReturnPlace(player),
      name: player.name,
      cls: player.cls,
      look: player.look,
      level: player.level,
      xp: Math.floor(player.xp),
      gold: player.gold,
      kills: player.kills,
      record: player.record,
      dry: player.dry || 0,
      play: player.play,
      quests: player.quests,
      qstate: player.qstate,
      flags: player.flags,
      qv: player.qv,
      inv: player.inv,
      equip: player.equip,
      skills: player.skills,
      skv: SKILL_SAVE,
      mem: player.mem || {},
      bar: player.bar,
      skillPts: player.skillPts,
      sockets: player.sockets || {},
      gems: player.gems || {},
      passives: [...player.passives],
      passivePts: player.passivePts,
      attrPick: player.attrPick || {},
      paths: player.paths,
      tree: TREE_VERSION,
      vendor: player.vendor,
      clears: player.clears || {},
      ptier: player.ptier,
      mats: player.mats,
      bounty: this.bountySave(player),
      savedAt: Date.now(),
    };
  }

  restore(player, save) {
    restoreCharacter(this, player, save);
  }

  // Up to this moment: the total itself only moves at a save.
  secondsPlayed(player) {
    return Math.round(player.play.total + secondsSinceSave(player, Date.now()));
  }
}

function secondsSinceSave(player, now) {
  return Math.max(0, Math.min(LONGEST_GAP, (now - player.playMark) / 1000));
}

function countPlayingTime(player) {
  const now = Date.now();
  const seconds = secondsSinceSave(player, now);
  const today = new Date(now).toISOString().slice(0, 10);
  const { play } = player;
  player.playMark = now;
  play.total += seconds;
  play.session += seconds;
  play.days[today] = (play.days[today] || 0) + seconds;
  for (const day of Object.keys(play.days).sort().slice(0, -DAYS_KEPT)) {
    delete play.days[day];
  }
}

// Where they come back: where they stand, or outside a dungeon's door, as their copy ends when they go. Null is the
// town square, for those who leave while dead.
function findReturnPlace(player) {
  const dungeon = dungeonOf(player.zone);
  if (player.dg || dungeon) {
    const { outside } = dungeon || CAVE;
    return { zone: 'town', x: outside.x, z: outside.z, rot: 0 };
  }
  if (player.hp <= 0) return null;
  return {
    zone: baseZone(player.zone) === 'home' ? 'home' : player.zone, // they get a new copy of their house
    x: +player.x.toFixed(2),
    z: +player.z.toFixed(2),
    rot: +(player.rot || 0).toFixed(2),
  };
}
