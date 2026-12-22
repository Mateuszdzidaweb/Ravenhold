// What a skill's direct hit sets off where it lands: the Strike gems (Fuse, Chain, Charge, Blast) and Bedrock Roar's
// aftershock. None of them come from another gem's hits. Part of the Sim (shared/sim.js copies these methods onto it,
// so `this` is the Sim).
//
// `hit`: { dmg, mult, src, cast }. src is the skill, and cast tells one use of it from the next: some of these come
// once a cast.
import { CHAIN, CHARGE, CHARGE_IMB, FUSE } from '../../gems.js';
import { ACTIVE, QUAKE_ECHO } from '../../skills.js';
import { spotOf } from '../common.js';
import { statusesOf } from './statuses.js';

const LEAP_TIME = 0.08; // seconds between a Chain's leaps

export class StrikesPart {
  strikeGems(player, target, hit) {
    const gems = player.G?.[hit.src];
    if (!gems) return;
    if (gems.fuse && target.hp > 0) this.plantFuse(player, target, hit, gems);
    if (gems.chain && player.chainCast !== hit.cast) this.chainOn(player, target, hit, gems);
    if (gems.charge && player.chargeCast !== hit.cast) this.plantCharge(player, target, hit, gems);
    if (gems.blast) this.blast(player, target, hit, gems);
  }

  // Each hit adds a fuse and restarts the clock; tickStatus sets them off.
  plantFuse(player, target, hit, gems) {
    const statuses = statusesOf(target);
    statuses.fuse ||= { n: 0, dmg: 0, by: player.id, src: hit.src };
    const { fuse } = statuses;
    if (fuse.n < FUSE.max) {
      fuse.n++;
      fuse.dmg += hit.dmg * gems.fuse;
    }
    fuse.t = FUSE.delay;
    fuse.by = player.id;
    fuse.src = hit.src;
    this.events.push({ e: 'fx', id: target.id, k: 'fuse', n: fuse.n, el: elementOf(hit.src) });
  }

  // The fuses count as the skill's own hits. `tid`: the client's embers on it rush in.
  fuseBurst(target, fuse) {
    const player = this.ents.get(fuse.by);
    if (!player || player.hp <= 0 || !fuse.n) return;
    const { r } = FUSE;
    const el = elementOf(fuse.src);
    this.events.push({ e: 'blast', id: player.id, tid: target.id, ...spotOf(target), el, r, n: fuse.n });
    for (const creature of this.targetsAround(player, target, r)) {
      this.damage(creature, fuse.dmg, player, false, fuse.src);
    }
  }

  // The cast's first hit leaps on from enemy to enemy, weaker each time.
  chainOn(player, target, hit, gems) {
    player.chainCast = hit.cast;
    const el = elementOf(hit.src);
    const struck = new Set([target.id]);
    let from = target;
    let share = gems.chainShare;
    for (let leap = 1; leap <= gems.chain; leap++) {
      const next = this.nearestAround(player, from, CHAIN.reach, creature => !struck.has(creature.id));
      if (!next) return;
      struck.add(next.id);
      player.hitQ.push({
        t: LEAP_TIME * leap,
        tid: next.id,
        ...this.rollHit(player, hit.mult * share),
        any: true,
        src: hit.src,
        // How the client draws it: from whom, as a bolt or as a streak in the element's colour.
        arc: from.id,
        bolt: el === 'lightning' ? 1 : 0,
        el: el || 'plain',
      });
      from = next;
      share *= gems.chainShare;
    }
  }

  // By chance: it bursts a moment later, freezing for frost, else with the element's status.
  plantCharge(player, target, hit, gems) {
    if (Math.random() * 100 >= gems.charge) return;
    player.chargeCast = hit.cast;
    const el = elementOf(hit.src);
    player.delayed ||= [];
    player.delayed.push({
      t: CHARGE.delay,
      x: target.x,
      z: target.z,
      r: CHARGE.r,
      mult: hit.mult * CHARGE.share,
      src: hit.src,
      frz: el === 'frost' ? CHARGE.frz : 0,
      imb: CHARGE_IMB[el] || null,
    });
    this.events.push({ e: 'charge', id: player.id, ...spotOf(target), r: CHARGE.r, d: CHARGE.delay, el });
  }

  blast(player, target, hit, gems) {
    for (const creature of this.othersAround(player, target, gems.blastR)) {
      this.damage(creature, hit.dmg * gems.blast, player, false, hit.src);
    }
    const el = elementOf(hit.src);
    this.events.push({ e: 'blast', id: player.id, ...spotOf(target), el, r: gems.blastR });
  }

  // Bedrock Roar: once a cast of an Earthbreaker skill, the ground where its first hit landed shakes again.
  quakeEcho(player, target, hit) {
    const percent = player.S?.quakeEcho;
    if (!percent || elementOf(hit.src) !== 'quake' || player.echoCast === hit.cast) return;
    player.echoCast = hit.cast;
    player.delayed ||= [];
    player.delayed.push({
      t: QUAKE_ECHO.delay,
      x: target.x,
      z: target.z,
      r: QUAKE_ECHO.r,
      mult: ((hit.mult || 1) * percent) / 100,
      src: hit.src,
      prime: 0,
      fx: 'echo',
    });
  }
}

function elementOf(skillId) {
  return ACTIVE[skillId]?.el || null;
}
