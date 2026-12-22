// A skill goes off: its price, its cooldown, what the clients are told, and then the file that knows its kind. `use`:
// see skill-use.js. Part of the Sim (shared/sim.js copies these methods onto it, so `this` is the Sim).
import { OURO } from '../../items.js';
import { rankTier } from '../../skills.js';
import { spotOf } from '../common.js';
import { startUse } from './skill-use.js';

const SHORTEST_COOLDOWN = 0.25; // seconds, for a skill that has none

// The method for each kind of skill (`kind` in shared/skills.js).
const FIRE_BY_KIND = {
  // arrows.js
  single: 'fireAtOne',
  cone: 'fireCone',
  pierce: 'firePiercing',
  multishot: 'fireVolley',
  barrage: 'fireBarrage',
  // planting.js
  zone: 'plantZone',
  orb: 'looseOrb',
  // slams.js
  selfAoe: 'slamAround',
  fissure: 'crackGround',
  // blasts.js
  groundAoe: 'blastSpot',
  // moves.js
  leap: 'leapTo',
  vault: 'vaultTo',
  charge: 'chargeAt',
  // buffs.js
  buff: 'raiseBuff',
};

export class FirePart {
  // `options`:
  //   free        an Echo gem's second use: no price, no cooldown, and no echo of its own
  //   from, mult  a Ballista gem's turret fires it from its own spot, with its own share of the damage
  //   zid         that turret's id
  fire(player, id, target, spot, options = {}) {
    const use = startUse(player, id, target, spot, options);
    const isOvercharged = !use.isFree && this.workUseGems(use);
    this.payFor(use);
    if (!use.isFree) this.startCooldown(use);
    player.dirty = true;
    this.qEvent(player, 'cast');
    use.event = describeUse(use, isOvercharged);
    if (use.gems.ballista && !use.isFromTurret) {
      this.events.push({ ...use.event, ballista: 1 });
      this.plantBallista(use);
      return;
    }
    this.announceUse(use);
    const firstHit = player.hitQ.length;
    this[FIRE_BY_KIND[use.skill.kind]](use);
    if (use.skill.snare) markSnare(use, firstHit);
    primeHits(use, firstHit);
    if (use.hasSecondArrow) this.fireSecondArrow(use);
  }

  payFor(use) {
    const { player, skill, gems } = use;
    const isUnpaid = use.isFree || this.serpent(player);
    const cost = isUnpaid ? 0 : skill.mana * (player.S.manaCost ?? 1) * gems.mana;
    if (player.S.bloodMagic) {
      player.hp = Math.max(1, player.hp - cost);
      player.lastHurt = this.time;
    } else {
      player.mp -= cost;
    }
    if (cost && player.S.leg?.ouroboros) this.feedSerpent(player, cost);
  }

  // The Ouroboros (a Legendary ring) wakes after enough mana spent. While it is awake, skills are free.
  feedSerpent(player, mana) {
    player.ouroMp = (player.ouroMp || 0) + mana;
    if (player.ouroMp < OURO.mana) return;
    player.ouroMp = 0;
    player.buffs.push({ s: 'ouro', t: OURO.dur, stats: {} });
    this.events.push({ e: 'fx', id: player.id, k: 'ouro' });
  }

  // Is the Ouroboros awake?
  serpent(player) {
    return !!(player.S?.leg?.ouroboros && player.buffs?.some(buff => buff.s === 'ouro'));
  }

  // A Haste gem shortens a skill's cooldown, or the pause after a skill that has none.
  startCooldown({ player, id, skill, gems }) {
    const reduced = 1 - (player.S.cdr || 0) / 100;
    player.cds[id] = (skill.cd || SHORTEST_COOLDOWN) * reduced * (skill.cd ? gems.cd : 1);
    player.atkCd = (1 / this.apsNow(player)) * (skill.cd ? 1 : gems.cast);
  }

  // A turret's shot is drawn from the turret.
  announceUse({ player, id, target, from, isFromTurret, turretId, event }) {
    if (!isFromTurret) {
      this.events.push(event);
      return;
    }
    this.events.push({
      e: 'bshot',
      id: player.id,
      s: id,
      tid: target?.id,
      zid: turretId,
      ...spotOf(from),
      ...(event.twin && { twin: 1 }),
      ...(event.ret && { ret: 1 }),
    });
  }
}

// What the clients need to draw it.
//   mt, rank   the look of a mastered skill
//   shape, len, twin, ret, comet   what gems do to the arrow
function describeUse(use, isOvercharged) {
  const { player, id, skill, learnedRank, gems, target, spot, arrowShape } = use;
  const look = rankTier(learnedRank);
  const hasPathLook = look > 0 && skill.cls === 'archer' && skill.el;
  return {
    e: 'skill',
    id: player.id,
    s: id,
    ...(look && { mt: look }),
    ...(hasPathLook && { rank: learnedRank }),
    ...(target && { tid: target.id }),
    ...(spot && spotOf(spot)),
    ...(isOvercharged && { ov: 1 }),
    ...(use.isFree && { echo: 1 }),
    ...(arrowShape && { shape: arrowShape }),
    ...(arrowShape === 'pierce' && { len: gems.len }),
    ...(use.hasSecondArrow && { twin: 1 }),
    ...(use.isReturning && { ret: 1 }),
    ...(gems.comet && { comet: 1 }),
  };
}

// The first hit on the target is the one that snares (snareHit, arrows.js).
function markSnare({ player, id, target }, firstHit) {
  const isSnaring = hit => hit.src === id && hit.tid === target.id && !hit.ret;
  const hit = player.hitQ.slice(firstHit).find(isSnaring);
  if (hit) hit.snare = true;
}

// The skill's own hits work its Strike gems (strikes.js); an arrow on its way back doesn't.
function primeHits({ player, id, number, power }, firstHit) {
  for (const hit of player.hitQ.slice(firstHit)) {
    if (hit.src !== id || hit.ret) continue;
    hit.prime = true;
    hit.cast = number;
    hit.mult ??= power;
  }
}
