// What a player's hit sets off besides its damage: gear's Legendary effects, and the statuses and lightning ("imbues")
// that come from the skill, its gems, the player's buffs and masteries, and gear. Part of the Sim (shared/sim.js copies
// these methods onto it, so `this` is the Sim).
//
// Throughout: `raw` is the hit before armour, `dealt` after it. Burns and poison work from what was dealt; lightning
// that leaps on meets the next enemy's armour afresh, so it works from the raw hit. `source` is what dealt the hit: a
// skill's id, or 'atk' for a basic attack.
import { OVERLOAD, POTENCY } from '../../gems.js';
import { RUNES, THORN } from '../../items.js';
import { ACTIVE, MASTERY, TALENT } from '../../skills.js';
import { ARROW_KINDS } from './skill-use.js';
import { spotOf } from '../maths.js';
import { statusesOf } from './statuses.js';

const MARK_ARC = { chain: 30 }; // % of hits on an enemy with a Conductive Mark that arc
const EMBERHEART = { every: 4, share: 0.6, radius: 2.5 };
const SORROWMAKER = { share: 0.6, radius: 2.5 };
const PRISM_HEAL = 0.02; // of the player's life
const GLACIERBREAKER = { chance: 0.2, freeze: 1 };
const STORMCALLER_RADIUS = 2.5;
// By gear's or the passive tree's chance on any hit, in seconds.
const GEAR_FREEZE = 1.5;
const GEAR_STUN = 0.5;
const GEAR_STUN_IMMUNITY = 1.5;
const MOST_SHOWN = 8; // of an Overload's bolts

export class OnHitPart {
  procs(player, target, raw, dealt, source, isCritical) {
    this.legendaryHits(player, target, raw, source, isCritical);
    this.skillImbues(player, target, raw, dealt, source);
    this.overload(player, target, raw, dealt, source);
    // Conductive Mark: anyone's hits on a marked enemy may arc.
    if (target.fx?.mark > 0 && source !== 'mark') this.imbue(player, target, raw, dealt, MARK_ARC);
    if (target.hp > 0) this.gearProcs(player, target, dealt, source);
  }

  gearProcs(player, target, dealt, source) {
    const { ignOnHit, psnOnHit, frzOnHit, shockOnHit, stunOnHit } = player.S;
    if (gearChance(ignOnHit)) this.ignite(target, player, dealt * TALENT.ignite.share, TALENT.ignite.dur, source);
    if (gearChance(psnOnHit) && target.hp > 0) {
      this.poison(target, player, dealt * TALENT.poison.share, TALENT.poison.dur);
    }
    if (gearChance(frzOnHit) && target.hp > 0) this.freeze(target, GEAR_FREEZE, player);
    if (gearChance(shockOnHit) && target.hp > 0) this.shock(target, player, 1);
    // Concussive Blows (passive tree)
    if (gearChance(stunOnHit) && target.hp > 0) this.stun(target, GEAR_STUN, player, false, GEAR_STUN_IMMUNITY);
  }

  // `effects`: chances in percent and how much of what, such as a skill's `imbue` in shared/skills.js. `longer`: times
  // the statuses' usual duration. `skillId`: remembered by a burn, for a Wildfire gem.
  imbue(player, target, raw, dealt, effects, longer = 1, skillId = null) {
    if (target.hp > 0) this.imbueStatuses(player, target, dealt, effects, longer, skillId);
    if (effects.chain && chance(effects.chain)) this.chainLightning(player, target, raw * TALENT.chain.share);
    if (effects.strike) this.callLightning(player, target, raw * effects.strike);
  }

  imbueStatuses(player, target, dealt, effects, longer, skillId) {
    this.imbueFire(player, target, dealt, effects, longer, skillId);
    this.imbuePoison(player, target, dealt, effects, longer);
    this.imbueFrost(player, target, effects, longer);
    if (effects.shock && chance(effects.shockChance ?? 100)) this.shock(target, player, effects.shock, longer);
    if (effects.stun && chance(effects.stunChance ?? 100)) {
      this.stun(target, effects.stun * longer, player, false, TALENT.stun.chanceImm);
    }
    if (effects.mark) this.markTarget(player, target, effects.mark * longer);
  }

  imbueFire(player, target, dealt, effects, longer, skillId) {
    if (effects.ign && chance(effects.ign)) {
      this.ignite(target, player, dealt * TALENT.ignite.share, TALENT.ignite.dur * longer, skillId);
      this.gasBurst(player, target);
    }
    // A Potency gem: the burn just lit is hotter.
    if (effects.hotter && target.fx?.ign) target.fx.ign.dps *= 1 + effects.hotter;
    // Phoenix Arrow: it explodes if it dies in time (on-death.js).
    if (effects.pyre) statusesOf(target).pyre = { t: effects.pyre * longer, by: player.id };
  }

  imbuePoison(player, target, dealt, effects, longer) {
    if (!effects.psn || !chance(effects.psnChance ?? 100)) return;
    for (let stack = 0; stack < effects.psn; stack++) {
      this.poison(target, player, dealt * TALENT.poison.share, TALENT.poison.dur * longer);
    }
  }

  imbueFrost(player, target, effects, longer) {
    const freezeTime = TALENT.chill.freeze * longer;
    if (effects.chill) {
      if (target.fx?.chill && chance(effects.frz || 0)) this.freeze(target, freezeTime, player);
      if (chance(effects.chill)) {
        this.chill(target, effects.slow || TALENT.chill.slow, TALENT.chill.dur * longer, player);
      }
    }
    if (effects.freeze) this.freeze(target, effects.freeze * longer, player);
    // A Potency gem
    if (effects.frzChilled && target.fx?.chill && chance(effects.frzChilled)) this.freeze(target, freezeTime, player);
  }

  markTarget(player, target, duration) {
    if (!(target.fx?.mark > 0)) {
      this.events.push({ e: 'fx', id: target.id, k: 'mark', rank: player.skills?.mark || 1 });
    }
    statusesOf(target).mark = duration;
  }

  // Leaps to the nearest enemy not struck yet, and on to one more for each of gear's extra chains.
  chainLightning(player, first, damage) {
    const struck = new Set([first.id]);
    const leaps = 1 + (player.S.chains || 0);
    let from = first;
    for (let leap = 0; leap < leaps; leap++) {
      const next = this.nearestAround(player, from, TALENT.chain.range, creature => !struck.has(creature.id));
      if (!next) return;
      struck.add(next.id);
      this.events.push({ e: 'arc', id: from.id, to: next.id });
      this.damage(next, damage, player, false, 'chain');
      from = next;
    }
  }

  // Stormcaller: lightning from the sky.
  callLightning(player, target, damage) {
    const rank = player.skills?.storm || 1;
    this.events.push({ e: 'strike', ...spotOf(target), rank, r: STORMCALLER_RADIUS });
    for (const creature of this.targetsAround(player, target, STORMCALLER_RADIUS)) {
      this.damage(creature, damage, player, false, 'chain');
    }
  }

  skillImbues(player, target, raw, dealt, source) {
    const skill = ACTIVE[source];
    const gems = player.G?.[source];
    // A Lingering gem's statuses last longer.
    const longer = gems?.status || 1;
    if (skill?.imbue) this.imbue(player, target, raw, dealt, skill.imbue, longer, source);
    const potency = gems?.potency && POTENCY[skill?.el];
    if (potency) this.imbue(player, target, raw, dealt, potency(gems.potency), longer, source);
    for (const buff of player.buffs) {
      if (buff.imb) this.imbue(player, target, raw, dealt, buff.imb, 1, source);
    }
    for (const element of player.mastery) {
      // (the warrior's masteries are stats, not imbues)
      const effects = MASTERY[element]?.imbue;
      if (effects) this.imbue(player, target, raw, dealt, effects, 1, source);
    }
  }

  // An Overload gem: the hit Shocks, and at enough stacks they are spent on a discharge that strikes everyone near.
  overload(player, target, raw, dealt, source) {
    const gems = player.G?.[source];
    if (!gems?.overload) return;
    this.imbue(player, target, raw, dealt, OVERLOAD.imb, gems.status || 1, source);
    if ((target.fx?.shock?.n || 0) < OVERLOAD.at) return;
    target.fx.shock = null;
    const struck = this.targetsAround(player, target, OVERLOAD.r);
    for (const creature of struck) {
      this.damage(creature, raw * gems.overload, player, false, 'overload');
    }
    const others = struck.filter(creature => creature !== target).map(creature => creature.id);
    const to = others.slice(0, MOST_SHOWN);
    this.events.push({ e: 'react', k: 'overload', id: player.id, ...spotOf(target), r: OVERLOAD.r, to });
  }

  legendaryHits(player, target, raw, source, isCritical) {
    const legendary = player.S.leg;
    if (!legendary) return;
    if (isCritical) restoreOnCritical(player, legendary, this.time);
    if (legendary.emberheart && isEmberArrow(player, source)) this.fireburst(player, target, raw);
    if (legendary.sorrowmaker && isCritical) this.sorrowStrike(player, target, raw);
    if (legendary.prism && isCritical && player.hp > 0) heal(player, player.maxHp * PRISM_HEAL);
    if (legendary.glacierbreaker && target.hp > 0 && target.fx?.chill && !(target.fx.frz > 0)) {
      if (Math.random() < GLACIERBREAKER.chance) this.freeze(target, GLACIERBREAKER.freeze, player);
    }
  }

  // Sorrowmaker: a critical hit calls lightning down.
  sorrowStrike(player, target, raw) {
    this.events.push({ e: 'strike', ...spotOf(target) });
    for (const creature of this.targetsAround(player, target, SORROWMAKER.radius)) {
      this.damage(creature, raw * SORROWMAKER.share, player, false, 'thunder');
    }
  }

  // Emberheart: every few arrows, one explodes in fire.
  fireburst(player, target, raw) {
    const damage = raw * EMBERHEART.share;
    this.events.push({ e: 'boom', ...spotOf(target), el: 'fire' });
    for (const creature of this.targetsAround(player, target, EMBERHEART.radius)) {
      this.damage(creature, damage, player, false, 'fireburst');
      if (creature.hp > 0) this.ignite(creature, player, damage * TALENT.ignite.share, TALENT.ignite.dur);
    }
  }
}

function chance(percent) {
  return Math.random() * 100 < percent;
}

// Most players have no such gear.
function gearChance(percent) {
  return percent > 0 && chance(percent);
}

function heal(player, life) {
  player.hp = Math.min(player.maxHp, player.hp + life);
}

// The Runebound Helmet's mana and the Thorn Helm's life, each with a cooldown.
function restoreOnCritical(player, legendary, time) {
  if (player.hp <= 0) return;
  if (legendary.runebound_helmet && player.mp < player.maxMp && !(player.runeManaAt > time)) {
    player.mp = Math.min(player.maxMp, player.mp + RUNES.mana);
    player.runeManaAt = time + RUNES.manaCooldown;
  }
  if (legendary.thorn_helm && !(player.thornHealAt > time)) {
    heal(player, (player.maxHp * THORN.heal) / 100);
    player.thornHealAt = time + THORN.healCooldown;
  }
}

// Counts the arrows.
function isEmberArrow(player, source) {
  const isArrow = player.S.ranged && (source === 'atk' || ARROW_KINDS.has(ACTIVE[source]?.kind));
  if (!isArrow) return false;
  player.emberN++;
  return player.emberN % EMBERHEART.every === 0;
}
