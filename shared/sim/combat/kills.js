// A death: what it does to the dead, what the killer gets for it, and the loot. `hit`: the blow that did it, see
// damage.js. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { bookDrops } from '../../books.js';
import { greyMul, isGear, rollLoot } from '../../items.js';
import { addToRecord, recordKill } from '../../records.js';
import { RIFT } from '../../rift.js';
import { rnd, spotOf } from '../maths.js';
import { PARTY } from '../party.js';

const RESPAWN_TIME = 300; // seconds until a slain creature is back, unless its kind has its own
const PLAYER_DEATH_TIME = 4; // seconds before they stand up again
// Where a kill's drops land: round the body, each a turn on from the last.
const DROP_DISTANCE = 0.9;
const DROP_TURN = 2.1; // radians

export class KillsPart {
  die(hit) {
    const { target: dead, by, source } = hit;
    const statuses = dead.fx;
    const wasChilled = !!statuses?.chill;
    this.events.push({ e: 'die', id: dead.id, by: by?.id });
    dead.path = [];
    dead.state = 'dead';
    // Killed frozen, a body breaks like ice, unless a Shatter gem bursts it.
    if (statuses?.frz > 0 && dead.kind !== 'player' && !by?.G?.[source]?.shatter) {
      this.events.push({ e: 'icebreak', id: dead.id, ...spotOf(dead) });
    }
    if (statuses) this.onDeathFx(dead);
    dead.fx = null;
    if (dead.kind === 'escort') this.escortDied(dead);
    else if (dead.kind === 'player') this.playerDied(dead);
    else this.creatureDied(hit, statuses, wasChilled);
  }

  playerDied(player) {
    addToRecord(player, 'deaths');
    player.deadT = PLAYER_DEATH_TIME;
    player.hotHp = null;
    player.hotMp = null;
    player.target = null;
    player.skill = null;
    player.roll = null;
    player.leap = null;
    for (const creature of this.ents.values()) {
      if (creature.aggro === player.id) creature.aggro = null;
    }
  }

  creatureDied({ target: dead, by, source }, statuses, wasChilled) {
    dead.respawnT = dead.def.respawn || RESPAWN_TIME;
    dead.aggro = null;
    if (dead.dg) this.dgKill(dead);
    // Whoever you escort fights for you.
    const killer = by?.kind === 'escort' ? this.ents.get(by.owner) : by;
    if (killer?.kind !== 'player') return;
    this.killEffects(killer, dead, source, statuses, wasChilled);
    this.killCredit(killer, dead);
    this.shareLoot(killer, dead);
    // Another Rift Stone turns up somewhere else.
    if (dead.def.stone && !dead.dg) this.stoneDue.push(this.time + rnd(RIFT.respawn[0], RIFT.respawn[1]));
  }

  // on-death.js has most of them.
  killEffects(killer, dead, source, statuses, wasChilled) {
    if (wasChilled && killer.S.leg?.blacktide) this.shatter(killer, dead);
    this.killPerks(killer, dead, source);
    if (source === 'execute') this.resetExecute(killer);
    this.miasma(killer, dead);
    this.reactKill(killer, dead, source, statuses);
  }

  // A kill with Execute ends its cooldown. A Headsman gem gives mana back too.
  resetExecute(player) {
    const mana = player.G?.execute?.headsmanMp;
    player.cds.execute = 0;
    if (mana) player.mp = Math.min(player.maxMp, player.mp + mana);
    this.events.push({ e: 'fx', id: player.id, k: 'reset', s: 'execute' });
  }

  killCredit(killer, dead) {
    recordKill(killer, dead);
    this.partyKill(killer, dead);
    this.questKill(killer, dead);
    this.bountyKill(killer, dead);
    if (dead.def.stone) this.stoneBroken(killer, dead);
  }

  // Loot is personal: each party member near rolls their own, and only they see it. Bosses and guardians, whose life
  // grows with the party, give everyone their full loot. Anything else gives each the chance their share of the
  // experience is worth, so that a party finds as much more as it earns more.
  shareLoot(killer, dead) {
    const near = this.partyNear(killer);
    const isShared = near.length > 1 && !dead.def.boss && !dead.def.mini;
    const lootChance = isShared ? (1 + PARTY.bonus * (near.length - 1)) / near.length : 1;
    for (const player of near) {
      if (lootChance < 1 && Math.random() >= lootChance) continue;
      this.dropAround(dead, player, this.lootFor(player, dead), player === killer ? 0 : 1);
    }
  }

  lootFor(player, dead) {
    const drops = [];
    if (!dead.def.noLoot) {
      drops.push(...this.rollKillLoot(player, dead), ...bookDrops(lootKind(dead), player));
      for (const drop of drops) {
        this.retier(player, drop.item);
      }
      countDryKill(player, dead, drops);
    }
    drops.push(...this.armouryLoot(player, dead));
    return drops;
  }

  rollKillLoot(player, dead) {
    const kind = lootKind(dead);
    if (kind === 'stone') return this.stoneLoot(player, dead);
    if (kind === 'boss') return this.bossLoot(player, dead);
    if (kind === 'mini') return this.miniLoot(player, dead);
    return rollLoot(dead.level, {
      elite: kind === 'elite',
      mf: player.S.mf,
      gf: player.S.gf,
      cls: player.cls,
      plvl: player.level,
      dry: player.dry || 0,
    });
  }

  // `turn`: radians, so that two players' drops don't land on each other.
  dropAround(dead, player, drops, turn) {
    drops.forEach((drop, index) => {
      const angle = index * DROP_TURN + Math.random() + turn;
      const x = dead.x + Math.cos(angle) * DROP_DISTANCE;
      const z = dead.z + Math.sin(angle) * DROP_DISTANCE;
      this.dropLoot(dead.zone, x, z, { ...drop, own: player.id });
    });
  }
}

function lootKind({ def }) {
  if (def.stone) return 'stone';
  if (def.boss) return 'boss';
  if (def.mini) return 'mini';
  return def.elite ? 'elite' : 'creature';
}

// Kills since the player's last piece of gear, which raise the chance of one. Kills far below their level don't count.
function countDryKill(player, dead, drops) {
  if (greyMul(player.level, dead.level) < 1) return;
  const hasGear = drops.some(({ item }) => isGear(item));
  player.dry = hasGear ? 0 : (player.dry || 0) + 1;
}
