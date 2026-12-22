// A blow, from start to end: how much of it lands (defence.js, hit-power.js), what it takes, the life the attacker gets
// back, and what it sets off (on-hit.js, kills.js). Part of the Sim (shared/sim.js copies these methods onto it, so
// `this` is the Sim).
//
// While it is worked out, a blow is a `hit`:
//   target, by        by: who dealt it, if anyone; isByPlayer: a player did
//   source            a skill's id, 'atk' for a basic attack, 'chain' for a lightning chain, 'dot:<element>' for
//                     burning and poison, or the effect that dealt it (NO_PROC)
//   dot               burning's or poison's element, else null: it can't be dodged and ignores armour
//   raw, amount       the damage before anything, and as it stands
//   frost, fire       how much of a creature's blow on a player was either
//   gems, rot         the gems in the skill, and the poison stacks a Rot gem counted
//   isCritical, isDeadly
import { OURO } from '../../items.js';
import { ACTIVE, armourDR } from '../../skills.js';
import { ICE_ARMOUR } from '../bosses/colossus.js';
import { MATRON_SHIELD } from '../bosses/crystal-matron.js';

// What an effect dealt sets nothing else off, so that effects never chain: gear's Legendary effects, the passive tree's
// shrapnel and thorns, and an Overload gem's discharge.
const NO_PROC = new Set([
  'chain',
  'fireburst',
  'thunder',
  'shatter',
  'crystal',
  'hail',
  'holy',
  'oath',
  'shrapnel',
  'thorns',
  'overload',
]);
const BRAZIER_REACH = 1.2; // metres from something burning
const WIDOW_BONUS = 1.15;
const HANGMAN_LIFE = 0.15; // of its life: Hangman's Mercy finishes it below that
// Bosses and guardians give back less life.
const BIG_LEECH = 1 / 2;
const BIG_SIPHON = 1 / 3;

export class DamagePart {
  damage(target, amount, by, isCritical, source) {
    if (target.hp <= 0) return;
    const hit = startHit(target, amount, by, isCritical, source);
    if (!hit.dot && target.kind === 'player' && this.avoidsHit(hit)) return;
    this.meetArmour(hit);
    this.addPower(hit);
    this.meetShields(hit);
    // What the blow sets off can kill the target before or after it lands. That death has been seen to by then.
    if (target.hp <= 0) return;
    this.takeLife(hit);
    this.giveBackLife(hit);
    this.showHit(hit);
    if (setsOffEffects(hit) && hit.isByPlayer) {
      this.procs(by, target, hit.raw, hit.amount, source, hit.isCritical);
    }
    if (target.hp <= 0 && !hit.isDeadly) return;
    if (target.kind === 'player') this.chillAttacker(hit);
    if (isCreature(target) && by && !target.aggro) this.engage(target, by.id);
    if (hit.isDeadly && target.hp <= 0) this.die(hit);
  }

  // Every blow does at least 1.
  meetArmour(hit) {
    if (!hit.dot && hit.target.kind === 'player') this.meetPlayerArmour(hit);
    else if (!hit.dot) meetCreatureArmour(hit);
    hit.amount = Math.max(1, hit.amount);
  }

  // What shields the target from any blow, and the last things that change it.
  meetShields(hit) {
    const { target, by } = hit;
    // The Crystal Matron's shield is down as soon as her last pillar is, even while she can't act.
    if (target.shield && target.pillars) target.shield = target.pillars.some(id => this.ents.get(id)?.hp > 0);
    if (target.shield) hit.amount *= 1 - MATRON_SHIELD;
    if (target.armour) hit.amount *= 1 - ICE_ARMOUR.absorbs;
    // Something burning beside a brazier lights it.
    if (hit.element === 'fire' && hit.isByPlayer && target.dg) this.fireAt(by, target.x, target.z, BRAZIER_REACH);
    // Poisoned by someone wearing Widow's Kiss.
    if (target.fx?.widow > 0) hit.amount *= WIDOW_BONUS;
    // A wild Rift Stone takes the level of whoever starts on it.
    if (target.def?.stone && !target.waves && target.hp === target.maxHp) this.scaleTo(target, by);
    if (target.kind === 'player') this.meetPlayerGuards(hit);
  }

  takeLife(hit) {
    const { target, by } = hit;
    target.hp = Math.max(0, target.hp - hit.amount);
    target.lastHurt = this.time;
    hit.isDeadly = target.hp <= 0;
    if (target.def?.stone && target.hp > 0) this.stoneWaves(target, by);
    if (target.kind === 'player') this.playerHurt(hit);
    if (by?.S?.leg?.hangman && isCreature(target) && !target.def?.elite && target.hp < target.maxHp * HANGMAN_LIFE) {
      target.hp = 0;
      hit.isDeadly = true;
    }
  }

  // Life and mana the attacker gets from the blow. The dead get none: their last arrows can still be in the air.
  giveBackLife(hit) {
    const { by, dot, isByPlayer } = hit;
    if (!isByPlayer || by.hp <= 0) return;
    if (dot === 'poison') leechPoison(hit);
    if (dot) return;
    if (isCreature(hit.target)) leechHit(hit);
    if (hit.gems?.leech && hit.target.kind !== 'player') siphon(hit);
    // The Ouroboros awake: twice as much.
    const times = this.serpent(by) ? OURO.perHit : 1;
    if (by.S.lifeOnHit) heal(by, by.S.lifeOnHit * times);
    if (by.S.manaOnHit) by.mp = Math.min(by.maxMp, by.mp + by.S.manaOnHit * times);
  }

  showHit({ target, by, amount, dot, isCritical, frost, fire, rot }) {
    const event = { e: 'hit', id: target.id, by: by?.id, dmg: Math.round(amount) };
    if (dot) {
      this.events.push({ ...event, dot });
      return;
    }
    this.events.push({
      ...event,
      crit: !!isCritical,
      ...(frost >= 0.5 && { fp: Math.round(frost) }),
      ...(fire >= 0.5 && { bp: Math.round(fire) }),
      ...(rot && { rot }),
    });
  }
}

// Neither a player nor someone they escort.
export function isCreature({ kind }) {
  return kind !== 'player' && kind !== 'escort';
}

// Most effects set off nothing else, so that they never chain.
export function setsOffEffects({ dot, source }) {
  return !dot && !NO_PROC.has(source);
}

export function heal(player, life) {
  player.hp = Math.min(player.maxHp, player.hp + life);
}

function startHit(target, amount, by, isCritical, source) {
  const dot = source?.startsWith('dot:') ? source.slice(4) : null;
  const isByPlayer = by?.kind === 'player';
  const gems = (!dot && isByPlayer && by.G?.[source]) || null;
  return { target, by, isByPlayer, source, dot, gems, isCritical, raw: amount, amount, frost: 0, fire: 0, rot: 0 };
}

// A Sunder gem cracks its armour.
function meetCreatureArmour(hit) {
  const { target, by } = hit;
  const armour = target.armor * (1 - (target.fx?.sunder?.k || 0));
  hit.amount *= 1 - armourDR(armour, by?.level || 1);
}

function isBig({ def }) {
  return def?.boss || def?.mini;
}

// Leeching Venom
function leechPoison({ by, amount }) {
  const buff = by.buffs.find(({ leech }) => leech);
  if (buff) heal(by, amount * buff.leech);
}

// Battle Fury and Berserker Rage
function leechHit({ target, by, amount }) {
  const buff = by.buffs.find(({ leech, s }) => leech && ACTIVE[s]?.el !== 'poison');
  const share = (by.S.leechPct || 0) / 100 + (buff ? buff.leech : 0);
  if (share > 0) heal(by, amount * share * (isBig(target) ? BIG_LEECH : 1));
}

// A Siphon gem: a share of the player's own life.
function siphon({ target, by, gems }) {
  heal(by, ((by.maxHp * gems.leech) / 100) * (isBig(target) ? BIG_SIPHON : 1));
}
