// One use of a skill, as fire.js and the files behind it pass it along: `use`.
//   player, id, skill     who uses which skill, and its rules (shared/skills.js)
//   rank, learnedRank     with and without what gear adds
//   gems                  what the skill's gems change (gemMods in shared/gems.js)
//   target, spot          the enemy it is aimed at, or the place
//   power                 its damage, in times the player's own
//   number                tells this use from the next, for what happens once a use
//   from                  where it is loosed: the player, or a Ballista gem's turret
//   isFree, isFromTurret  a free use costs nothing and works no gems that count uses
//   arrowShape            'pierce', 'rain' or 'salvo', if a Shape gem changes its arrows
//   hasSecondArrow        a Multiply gem's, on a skill that shoots one arrow
//   isReturning           a Return gem: the arrow flies back
//   event                 what the clients are told; the files behind fire.js add to it
import { NO_GEMS } from '../../gems.js';
import { ACTIVE, rankPower, skillMult } from '../../skills.js';
import { dist } from '../maths.js';

export const ARROW_SPEED = 32; // metres a second
const BLOW_TIME = 0.25; // seconds until a blow without a windup of its own lands
export const ARROW_KINDS = new Set(['single', 'fork', 'cone', 'pierce', 'multishot', 'barrage']);
const ONE_ARROW_KINDS = new Set(['single', 'cone', 'pierce']);
const SHAPED_KINDS = new Set(['single', 'cone']);
const MANY_ARROW_KINDS = new Set(['multishot', 'barrage']);
const LEAPING_KINDS = new Set(['leap', 'vault', 'charge']);

// How strong a player's skill is: its rank, and gear's "+1 to Fire skills".
export function rankOf(player, id) {
  const learned = player.skills[id];
  if (!learned) return 0;
  const element = ACTIVE[id]?.el;
  return rankPower(learned) + (element ? player.S?.elSkills?.[element] || 0 : 0);
}

// `options`: { free, from, mult, zid }, see fire.js.
export function startUse(player, id, target, spot, options) {
  const skill = ACTIVE[id];
  const gems = player.G?.[id] || NO_GEMS;
  const rank = rankOf(player, id);
  const shootsOneArrow = !!target && ONE_ARROW_KINDS.has(skill.kind);
  player.castN = (player.castN || 0) + 1;
  return {
    player,
    id,
    skill,
    rank,
    learnedRank: player.skills[id] || 0,
    gems,
    target,
    spot,
    power: (options.mult ?? skillMult(id, rank) * gems.dmg) * leapBonus(player, skill),
    number: player.castN,
    from: options.from || player,
    isFree: !!options.free,
    isFromTurret: !!options.from,
    turretId: options.zid,
    arrowShape: arrowShape(skill, gems),
    hasSecondArrow: shootsOneArrow && gems.twin > 0,
    isReturning: shootsOneArrow && gems.ret > 0,
    event: null,
  };
}

// Seconds until the arrow, or a warrior's heavy blow, lands.
export function flightTime({ player, from, skill }, target) {
  return player.S.ranged ? dist(from, target) / ARROW_SPEED : skill.windup ?? BLOW_TIME;
}

// A hit on its way: the tick lands it (shared/sim.js). `roll`: its damage, from rollHit.
export function queueHit({ player, id }, target, delay, roll, extra = {}) {
  player.hitQ.push({ t: delay, tid: target.id, ...roll, any: true, src: id, ...extra });
}

// A blow on everyone round a spot, on its way (the tick, too).
//   t, x, z, r, mult   when, where, its radius and its damage in times the player's own
//   prime              its first hit works the skill's Strike gems
export function queueBlast({ player, id, number }, blast) {
  player.delayed ||= [];
  player.delayed.push({ src: id, cast: number, prime: false, ...blast });
}

// A Pierce gem works on every arrow of a volley, the other shapes only on a skill that shoots one.
function arrowShape({ kind }, { shape }) {
  if (SHAPED_KINDS.has(kind)) return shape;
  return MANY_ARROW_KINDS.has(kind) && shape === 'pierce' ? shape : null;
}

// Pounce (passive tree)
function leapBonus(player, { kind }) {
  return player.S?.leapDmg && LEAPING_KINDS.has(kind) ? 1 + player.S.leapDmg / 100 : 1;
}
