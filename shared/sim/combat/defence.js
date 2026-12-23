// How players defend themselves: dodging and blocking, armour and resistances, and what their gear and passives do as
// they are hit. `hit`: see damage.js. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the
// Sim).
import { RUNES, THORN } from '../../items.js';
import { armourDR } from '../../skills.js';
import { spotOf } from '../maths.js';
import { heal } from './damage.js';

// What an archer in rare gear of its level stops of a blow.
const TYPICAL_ARMOUR = 0.32;
const SAINTS_RUIN = { cooldown: 1, radius: 3 };
const SHROUD_SHARE = 0.5; // of the damage, under Nightfall's shroud
const NIGHTFALL = { below: 0.3, duration: 3, cooldown: 20 };
const LAST_STAND = { below: 0.3, heal: 0.25, cooldown: 45 };
const COLD_ANSWER = { slow: 0.3, duration: 2 }; // the chill of Frost Ward and the Herald's Veil

export class DefencePart {
  // Dodged or blocked altogether.
  avoidsHit({ target: player, by }) {
    if (player.roll) {
      this.events.push({ e: 'dodge', id: player.id });
      return true;
    }
    const isFromCreature = by && by.kind !== 'player';
    // Evasion (passive tree)
    if (isFromCreature && chance(player.S.evadeCh)) {
      this.events.push({ e: 'dodge', id: player.id, ev: 1 });
      return true;
    }
    // A blow breaks the portal spell, blocked or not.
    if (player.tpCast > 0 && by) this.cancelTownPortal(player, 'hit');
    if (!isFromCreature || !chance(player.S.block)) return false;
    this.blockHit(player);
    return true;
  }

  blockHit(player) {
    const legendary = player.S.leg;
    this.events.push({ e: 'block', id: player.id });
    if (legendary?.thorn_shield) player.st = Math.min(player.maxSt, player.st + THORN.blockStamina);
    if (legendary?.saintsruin && !(player.saintAt > this.time)) this.holyShock(player);
  }

  // Saint's Ruin
  holyShock(player) {
    player.saintAt = this.time + SAINTS_RUIN.cooldown;
    this.events.push({ e: 'boom', ...spotOf(player), el: 'holy' });
    for (const creature of this.targetsAround(player, player, SAINTS_RUIN.radius)) {
      const hit = this.rollHit(player, 1);
      this.damage(creature, hit.dmg, player, hit.crit, 'holy');
    }
  }

  // Armour takes from a blow, and each resistance from the part of it that is frost or fire. getElementScale makes up
  // for the part armour doesn't meet.
  meetPlayerArmour(hit) {
    const { target: player, by, amount } = hit;
    const isFromCreature = by && by.kind !== 'player';
    const frostShare = (isFromCreature && by.def?.frost) || 0;
    const fireShare = (isFromCreature && by.def?.fire) || 0;
    const elementShare = frostShare + fireShare;
    const scale = elementShare ? getElementScale(elementShare) : 1;
    const plain = amount * scale * (1 - elementShare) * (1 - armourDR(player.S.armor, by?.level || 1));
    hit.frost = amount * scale * frostShare * (1 - (player.S.res?.frost || 0) / 100);
    hit.fire = amount * scale * fireShare * (1 - (player.S.res?.fire || 0) / 100);
    hit.amount = plain + hit.frost + hit.fire;
    // Unbreakable
    if (player.S.dr) hit.amount *= 1 - player.S.dr / 100;
    if (player.S.riposte && isFromCreature && by.hp > 0 && !by.def?.still) this.riposte(player, by);
  }

  // The attacker takes a share of the player's weapon damage (the Riposte skill, the Crimson Thorn set). A Counter gem
  // stuns it too.
  riposte(player, attacker) {
    const hit = this.rollHit(player, player.S.riposte / 100);
    this.damage(attacker, hit.dmg, player, hit.crit, 'riposte');
    const stunTime = player.G?.riposte?.counter;
    if (attacker.hp > 0 && stunTime) this.stun(attacker, stunTime, player);
    this.events.push({ e: 'riposte', id: player.id, to: attacker.id });
  }

  meetPlayerGuards(hit) {
    const { target: player } = hit;
    if (player.shroudT > 0) hit.amount *= SHROUD_SHARE;
    if (hit.dot) return;
    const legendary = player.S.leg;
    if (legendary?.runebound_aegis && player.hp > (player.maxHp * RUNES.guardLife) / 100) {
      hit.amount *= 1 - RUNES.guardPercent / 100;
    }
    if (legendary?.thorn_cuirass && player.hp < (player.maxHp * THORN.guardLife) / 100) {
      hit.amount *= 1 - THORN.guardPercent / 100;
    }
  }

  // The blow has just landed.
  playerHurt(hit) {
    const { target: player, dot } = hit;
    const legendary = player.S.leg;
    if (!dot && (legendary?.runebound_legguards || legendary?.thorn_belt)) recoverStamina(player, this.time);
    this.lastStand(player);
    if (!dot && player.S.thorns) this.prickAttacker(hit);
    this.nightfall(player);
  }

  // Last Stand (passive tree)
  lastStand(player) {
    if (!player.S.lastStand || !isLow(player, LAST_STAND.below) || player.lastStandAt > this.time) return;
    heal(player, player.maxHp * LAST_STAND.heal);
    player.lastStandAt = this.time + LAST_STAND.cooldown;
    this.events.push({ e: 'laststand', id: player.id });
  }

  // The attacker takes a share of its own blow (the Thorns passive, the Crimson Thorn set).
  prickAttacker({ target: player, by, amount, source }) {
    if (!by || by.kind === 'player' || by.hp <= 0 || source === 'thorns') return;
    this.damage(by, (amount * player.S.thorns) / 100, player, false, 'thorns');
  }

  nightfall(player) {
    if (!player.S.leg?.nightfall || !isLow(player, NIGHTFALL.below) || player.nightAt > this.time) return;
    player.shroudT = NIGHTFALL.duration;
    player.nightAt = this.time + NIGHTFALL.cooldown;
    this.events.push({ e: 'fx', id: player.id, k: 'shroud' });
  }

  chillAttacker({ target: player, by, dot }) {
    if (dot || !by || by.kind === 'player') return;
    const hasWard = player.buffs.some(buff => buff.ward);
    if (hasWard) this.chill(by, COLD_ANSWER.slow, COLD_ANSWER.duration);
    if (by.hp > 0 && player.S.leg?.heraldveil) this.chill(by, COLD_ANSWER.slow, COLD_ANSWER.duration);
  }
}

function chance(percent) {
  return percent && Math.random() * 100 < percent;
}

// Alive, but below a share of their life.
function isLow(player, share) {
  return player.hp > 0 && player.hp < player.maxHp * share;
}

// The Runebound Legguards and the Thorn Belt: stamina when hurt, with a cooldown.
function recoverStamina(player, time) {
  if (player.hp <= 0 || player.hp >= (player.maxHp * RUNES.lowLife) / 100) return;
  if (player.runeStaminaAt > time || player.st >= player.maxSt) return;
  player.st = Math.min(player.maxSt, player.st + RUNES.stamina);
  player.runeStaminaAt = time + RUNES.staminaCooldown;
}

// A blow that is part frost or fire is made stronger, because armour doesn't stop that part. Someone with typical
// armour and no resistance then takes as much from it as from any other blow.
const getElementScale = share => 1 / (1 - share + share / (1 - TYPICAL_ARMOUR));
