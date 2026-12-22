// What makes a blow stronger or weaker once armour has met it: the target's statuses, the skill's gems, and the
// attacker's gear against the target's resistances. `hit`: see damage.js. Part of the Sim (shared/sim.js copies these
// methods onto it, so `this` is the Sim).
import { LOW_LIFE } from '../../gems.js';
import { RUNES, THORN } from '../../items.js';
import { ACTIVE, MASTERY, TALENT, WAYS } from '../../skills.js';
import { dist } from '../maths.js';
import { setsOffEffects } from './damage.js';

// The element of what gear's Legendary effects and an Overload gem deal.
const EFFECT_ELEMENTS = {
  chain: 'lightning',
  fireburst: 'fire',
  thunder: 'lightning',
  shatter: 'frost',
  crystal: 'frost',
  hail: 'frost',
  overload: 'lightning',
};
const MARK_BONUS = { creature: 1.25, player: 1.12 };
const WOLFSBANE = { bonus: 1.4, kinds: /wolf|bear|hollow_king/ };
const PILGRIM_BONUS = 1.5;

export class HitPowerPart {
  addPower(hit) {
    if (hit.target.fx) this.addStatusPower(hit);
    if (hit.gems) addGemPower(hit);
    meetResistance(hit);
  }

  addStatusPower(hit) {
    const { target, by, dot, isByPlayer } = hit;
    const { mark, hunt, shock, frz, chill } = target.fx;
    const isPlayer = target.kind === 'player';
    const isFrozen = frz > 0;
    if (mark > 0) hit.amount *= isPlayer ? MARK_BONUS.player : MARK_BONUS.creature;
    if (hunt) hit.amount *= this.huntBonus(target, by);
    if (shock) hit.amount *= 1 + (shock.n * (isPlayer ? TALENT.shock.pvp : TALENT.shock.per)) / 100;
    if (shock?.next && !dot && isByPlayer) this.spendCharge(hit);
    if (isFrozen && !dot) hit.amount *= 1 + TALENT.chill.frozenDmg / 100;
    // Frost Arrows (mastery)
    if ((chill || isFrozen) && by?.mastery?.includes('frost')) hit.amount *= 1 + MASTERY.frost.chilledDmg / 100;
  }

  // A charged Shock: the next hit lands harder and spends it.
  spendCharge(hit) {
    hit.amount *= 1 + TALENT.shock.next / 100;
    hit.target.fx.shock.next = false;
    this.events.push({ e: 'fx', id: hit.target.id, k: 'discharge' });
  }
}

function addGemPower(hit) {
  const { target, gems } = hit;
  const statuses = target.fx;
  // Executioner
  if (gems.low && target.hp < target.maxHp * LOW_LIFE) hit.amount *= 1 + gems.low;
  if (gems.cull && canBeCulled(hit)) hit.amount = Math.max(hit.amount, target.hp);
  // Ambush
  if (gems.full && target.hp >= target.maxHp) hit.amount *= 1 + gems.full;
  if (gems.shatter && (statuses?.chill || statuses?.frz > 0)) hit.amount *= 1 + gems.shatter;
  if (gems.rot && statuses?.psn) {
    hit.rot = statuses.psn.length;
    hit.amount *= 1 + gems.rot * hit.rot;
  }
}

// A Cull gem finishes an enemy the hit would leave with little life.
function canBeCulled({ target, amount, gems }) {
  if (target.kind === 'player' || target.def?.boss || target.def?.mini) return false;
  return target.hp - amount < target.maxHp * gems.cull;
}

function meetResistance(hit) {
  const { target, by, dot, source } = hit;
  const skillElement = dot || ACTIVE[source]?.el || EFFECT_ELEMENTS[source] || null;
  // The warrior's paths are no element.
  const way = WAYS[skillElement] ? skillElement : null;
  hit.element = way ? null : skillElement;
  let resistance = target.def?.resist?.[hit.element] || 0;
  if (hit.isByPlayer && by.S) {
    if (hit.element) resistance = Math.max(0, resistance - (by.S.elPen?.[hit.element] || 0));
    addGearPower(hit, way);
  }
  if (resistance) hit.amount *= 1 - resistance / 100;
}

function addGearPower(hit, way) {
  const { target, by } = hit;
  const { elDmg, wayDmg, leg: legendary } = by.S;
  if (hit.element) hit.amount *= 1 + (elDmg?.[hit.element] || 0) / 100;
  if (way) hit.amount *= 1 + (wayDmg?.[way] || 0) / 100;
  if (!legendary) return;
  const isOwnHit = setsOffEffects(hit);
  if (isOwnHit) hit.amount *= runeMultiplier(hit, legendary);
  if (isOwnHit && legendary.thorn_sword && target.hp < (target.maxHp * THORN.woundedLife) / 100) {
    hit.amount *= 1 + THORN.woundedPercent / 100;
  }
  if (legendary.wolfsbane && WOLFSBANE.kinds.test(target.kind)) hit.amount *= WOLFSBANE.bonus;
  // The Pilgrim's: the first hit after a roll.
  if (isOwnHit && legendary.pilgrim && by.pilgrimT > 0) {
    hit.amount *= PILGRIM_BONUS;
    by.pilgrimT = 0;
  }
}

// The Runebound and Thorn gloves strengthen every few basic attacks, the Runebound Bow a skill from afar.
function runeMultiplier({ target, by, source }, legendary) {
  if (source === 'atk' && (legendary.runebound_gloves || legendary.thorn_gauntlets)) {
    by.runeHits = ((by.runeHits || 0) + 1) % RUNES.basicHits;
    if (!by.runeHits) return 1 + RUNES.basicPercent / 100;
  }
  if (legendary.runebound_bow && ACTIVE[source] && dist(by, target) >= RUNES.distance) {
    return 1 + RUNES.skillPercent / 100;
  }
  return 1;
}
