// What the clients are sent: the world as everyone sees it, and each player's own state. The keys are short because
// this goes out many times a second. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the
// Sim).
import { ARMOUR_SLOTS } from '../item-icons.js';
import { armourCode, forgeGlints, itemName } from '../items.js';
import { weaponLook } from '../looks.js';
import { xpNeed } from './character.js';
import { spotOf } from './maths.js';

const round2 = value => +value.toFixed(2);
const round1 = value => +value.toFixed(1);

export class SnapshotsPart {
  // Every chest. Sent only when one has changed (chestVer).
  chestList() {
    return [...this.chests.values()].map(chest => ({
      id: chest.id,
      zn: chest.zone,
      x: chest.x,
      z: chest.z,
      r: round2(chest.rot),
      k: chest.kind,
      o: chest.open ? 1 : 0,
    }));
  }

  // The world, with everything that happened since the last one.
  snapshot() {
    const { events } = this;
    this.events = [];
    return {
      t: 'snap',
      time: round2(this.time),
      dp: +this.dayPhase().toFixed(5),
      ents: Array.from(this.ents.values(), describeEntity),
      loot: Array.from(this.loot.values(), describeLoot),
      tps: [...this.ents.values()].filter(({ kind, tp }) => kind === 'player' && tp).flatMap(describeTownPortal),
      ev: events,
      chestVer: this.chestVer,
    };
  }

  // Sent only to that player. What rarely changes goes out only when it has (`dirty`).
  privateFor(id) {
    const player = this.ents.get(id);
    if (!player || player.kind !== 'player') return null;
    const state = describeSelf(player);
    state.dg = describeDungeon(player.dg && this.dungeons.get(player.dg));
    const stash = this.stashOf(player);
    if (stash && player.stashSent !== stash.ver) {
      player.stashSent = stash.ver;
      state.stash = stash.tabs;
    }
    this.tradeView(player, state);
    const bounty = this.bountyBoard(player); // new contracts at dawn
    const hunt = this.huntPos(player);
    if (hunt) state.hunt = hunt;
    if (player.dirty) {
      player.dirty = false;
      Object.assign(state, describeCharacter(player), {
        played: this.secondsPlayed(player),
        bounty,
        dawn: this.bountyDawnIn(),
      });
    }
    return state;
  }
}

function describeEntity(entity) {
  const isCreature = entity.kind !== 'player' && entity.kind !== 'escort';
  const described = {
    id: entity.id,
    k: entity.kind,
    n: entity.name,
    zn: entity.zone,
    x: round2(entity.x),
    z: round2(entity.z),
    r: round2(entity.rot),
    hp: Math.ceil(entity.hp),
    mhp: entity.maxHp,
    st: entity.state,
    lv: entity.level,
  };
  if (entity.hunt) described.hn = 1; // a bounty's
  if (entity.shield) described.ms = 1; // the Crystal Matron's
  if (entity.armour) described.ia = 1; // the Colossus's
  if (entity.fx) addStatuses(described, entity.fx);
  if (entity.kind === 'escort') described.lk = entity.look;
  if (isCreature && (entity.dg || entity.aggro)) described.ag = 1; // hostile
  // Fighting someone: the only creatures a skill picks by itself.
  if (isCreature && entity.aggro) described.fg = 1;
  if (entity.kind === 'player') addPlayer(described, entity);
  return described;
}

// One bit for each status; `ps` and `sk` are the stacks of poison and Shock.
function addStatuses(described, fx) {
  const bits =
    (fx.ign ? 1 : 0) |
    (fx.psn ? 2 : 0) |
    (fx.chill ? 4 : 0) |
    (fx.frz > 0 ? 8 : 0) |
    (fx.mark > 0 ? 16 : 0) |
    (fx.shock ? 32 : 0) |
    (fx.stun > 0 ? 128 : 0) |
    (fx.sunder ? 256 : 0) |
    (fx.shock?.next ? 512 : 0) | // the next hit lands harder
    (fx.hunt ? 1024 : 0); // the party's quarry
  if (!bits) return;
  described.fx = bits;
  if (fx.psn) described.ps = fx.psn.length;
  if (fx.shock) described.sk = fx.shock.n;
}

function addPlayer(described, player) {
  const { equip, S: stats, leap } = player;
  const glints = forgeGlints(equip);
  if (glints) described.glints = glints;
  Object.assign(described, {
    lk: player.look,
    cls: player.cls,
    xp: player.xp,
    xpn: xpNeed(player.level),
    mp: Math.floor(player.mp),
    mmp: player.maxMp,
    tg: player.target,
    dt: round1(player.deadT),
    pvp: player.pvp,
    wp: stats.weapon,
    sh: stats.shield,
    wq: armourCode(equip.weapon),
    wl: weaponLook(equip.weapon),
    sq: armourCode(equip.offhand),
    ar: ARMOUR_SLOTS.map(slot => armourCode(equip[slot])),
    bf: player.buffs.map(buff => buff.s),
    lp: leap ? round2(leap.t / leap.dur) : undefined,
    cd: { p: 0, h: round2(player.potCd) },
  });
}

// `ow`: whose it is, if it is only theirs (server/updates/send-updates.js sends it to them alone).
function describeLoot(loot) {
  const described = { id: loot.id, zn: loot.zone, ...spotOf(loot), ...describeContent(loot) };
  if (loot.own) described.ow = loot.own;
  return described;
}

function describeContent({ gold, mat, n: count, qi: questItem, owner, item }) {
  if (gold) return { g: gold };
  if (mat) return { m: mat, mn: count };
  if (questItem) return { qi: questItem, o: owner };
  return {
    n: itemName(item),
    r: item.rarity,
    b: item.base,
    q: item.qty,
    lv: item.lvl,
    ...(item.look && { ll: item.look.lvl }),
  };
}

// Both ends: [owner's id, owner's name, zone, x, z, 1 for the town end].
function describeTownPortal({ id, name, tp: { home, from } }) {
  return [
    [id, name, 'town', round2(home.x), round2(home.z), 1],
    [id, name, from.zone, round2(from.x), round2(from.z), 0],
  ];
}

function describeSelf(player) {
  return {
    cds: Object.fromEntries(Object.entries(player.cds).map(([skill, time]) => [skill, round2(time)])),
    roll: round2(player.rollCd),
    pot: round2(player.potCd),
    buffs: player.buffs.map(describeBuff),
    hp: Math.ceil(player.hp),
    mp: Math.floor(player.mp),
    st: Math.floor(player.st),
    mst: player.maxSt,
    // what potions have still to give back
    ...(player.hotHp?.left > 0 && { hpp: Math.round(player.hotHp.left) }),
    ...(player.hotMp?.left > 0 && { mpp: Math.round(player.hotMp.left) }),
    ptier: player.ptier,
  };
}

// `d` and `st`: how long it lasts in all, and what it gives.
function describeBuff({ s: skill, t: time, d: duration, stats, from, n: count }) {
  return {
    s: skill,
    t: round1(time),
    ...(duration && { d: round1(duration) }),
    ...(stats && Object.keys(stats).length && { st: stats }),
    ...(from && { from: 1 }),
    ...(count && { n: count }),
  };
}

// How far their copy of a dungeon has come, for the tracker.
function describeDungeon(dungeon) {
  if (!dungeon) return null;
  const { home, ob: objectives, boss } = dungeon;
  return {
    k: dungeon.killed,
    n: dungeon.total,
    ph: dungeon.phase,
    dk: dungeon.key,
    ...(home && { ho: [home.x, home.z] }),
    ...(objectives && {
      br: objectives.br,
      open: Object.keys(objectives.open),
      ru: objectives.runes,
      mini: objectives.minis,
    }),
    ...(boss?.bs?.phase && boss.hp > 0 && { bp: boss.bs.phase, ba: boss.armour ? 1 : 0 }),
  };
}

function describeCharacter(player) {
  return {
    full: true,
    name: player.name,
    cls: player.cls,
    level: player.level,
    gold: player.gold,
    mats: player.mats,
    inv: player.inv,
    equip: player.equip,
    skills: player.skills,
    bar: player.bar,
    skillPts: player.skillPts,
    sockets: player.sockets || {},
    gems: player.gems || {},
    passives: [...player.passives],
    passivePts: player.passivePts,
    attrPick: player.attrPick || {},
    ...(player.treeReset && { treeReset: 1 }),
    paths: player.paths,
    stats: player.S,
    vendor: player.vendor,
    pvp: player.pvp,
    kills: player.kills,
    record: player.record,
    quests: player.quests,
    qstate: player.qstate,
    flags: player.flags,
  };
}
