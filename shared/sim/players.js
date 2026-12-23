// Players coming into the world and leaving it, their stats, and whom they can hurt. Part of the Sim (shared/sim.js
// copies these methods onto it, so `this` is the Sim).
import { gemMods } from '../gems.js';
import { genPotion, vendorStock } from '../items.js';
import { lastingStats } from '../quests.js';
import { CLASSES, computeStats } from '../skills.js';
import { xpNeed } from './character.js';
import { createCharacter } from './players/new-character.js';
import { isSafeSpot } from './zones.js';

export class PlayersPart {
  addPlayer(id, name, look, cls, save = null) {
    const player = this.makePlayer(id, name, look, cls, save);
    this.ents.set(id, player);
    this.autoQuests(player); // the tutorial starts by itself
    for (const key in player.qstate) {
      this.onStep(player, key); // an escort under way starts again
    }
    return player;
  }

  makePlayer(id, name, look, cls, save = null) {
    const looks = save && CLASSES[save.cls] ? save : { name, look, cls };
    const player = createCharacter(id, looks);
    this.addToInv(player, genPotion('hp_potion', 4));
    this.addToInv(player, genPotion('mp_potion', 3));
    player.vendor = vendorStock(1, player.cls);
    if (save) this.restore(player, save);
    this.recalc(player);
    player.hp = player.S.maxHp;
    player.mp = player.S.maxMp;
    return player;
  }

  // A saved character as the dashboard shows it, without putting them in the world.
  preview(save) {
    const player = this.makePlayer('preview', save?.name, save?.look, save?.cls, save);
    const { leg, sets, ...stats } = player.S; // what the unique items and the sets do isn't a number to show
    return {
      name: player.name,
      cls: player.cls,
      look: player.look,
      level: player.level,
      xp: player.xp,
      xpn: xpNeed(player.level),
      gold: player.gold,
      kills: player.kills,
      stats,
      equip: player.equip,
      quests: player.quests,
      qstate: player.qstate,
      play: player.play,
      zone: player.zone,
      savedAt: save?.savedAt || null,
    };
  }

  // With them go the creature their bounty hunted and whoever they escorted.
  removePlayer(id) {
    const player = this.ents.get(id);
    if (player?.dg) this.exitCopy(player);
    this.ents.delete(id);
    for (const entity of [...this.ents.values()]) {
      const isTheirs = entity.hunt === id || (entity.kind === 'escort' && entity.owner === id);
      if (isTheirs) this.ents.delete(entity.id);
      else if (entity.aggro === id) entity.aggro = null;
    }
  }

  // After anything that changes their stats: `G` is what the gems do to each skill, `S` the stats.
  recalc(player) {
    player.G = {};
    for (const [skill, gems] of Object.entries(player.gems || {})) {
      if (gems?.some(Boolean)) player.G[skill] = gemMods(gems, skill);
    }
    player.S = computeStats(player, lastingStats(player));
    player.maxHp = player.S.maxHp;
    player.maxMp = player.S.maxMp;
    player.maxSt = player.S.maxSt;
    player.hp = Math.min(player.hp ?? player.maxHp, player.maxHp);
    player.mp = Math.min(player.mp ?? player.maxMp, player.maxMp);
    player.st = Math.min(player.st ?? player.maxSt, player.maxSt);
    player.dirty = true;
  }

  // Players hurt each other only outside the safe places, when both allow it, and never within a party. Nobody hurts
  // the people they escort.
  canHurt(attacker, target) {
    if (!target || target === attacker || target.kind === 'escort') return false;
    if (target.hp <= 0 || target.zone !== attacker.zone) return false;
    if (target.kind !== 'player') return attacker.kind === 'player';
    if (this.sameParty(attacker, target)) return false;
    const bothAllow = attacker.kind === 'player' && attacker.pvp && target.pvp;
    return bothAllow && !isSafeSpot(attacker.zone, attacker.x) && !isSafeSpot(target.zone, target.x);
  }
}
