// The ice of the archer's Frost path (Dark fantasy). The rest of the game calls these; how each looks is in frost/.
// All of it is short-lived: what is running is kept here, and Effects.update ticks it.
import { flyFrostArrow } from './frost/arrow-flight.js';
import { drawInCold, frostBowstring, puffFromBow } from './frost/bow.js';
import { flashCold } from './frost/cold-light.js';
import { burstIntoCrystals } from './frost/crystal-burst.js';
import { swellDome } from './frost/dome.js';
import { rollFrostWave } from './frost/frost-wave.js';
import { breakIceShell, createIceShell } from './frost/frozen-creature.js';
import { growBurstingCrystal } from './frost/growing-crystal.js';
import { breakIceShot } from './frost/ice-shot-impact.js';
import { spreadRime } from './frost/rime.js';
import { hurlOrb } from './frost/sky-orb.js';
import { raiseSpikes } from './frost/spikes.js';
import { throwSplinters } from './frost/splinters.js';
import { springTrap } from './frost/sprung-trap.js';
import { createStormCloud } from './frost/storm-cloud.js';
import { throwTrap } from './frost/thrown-trap.js';
import { createTrap } from './frost/trap.js';
import { raiseWard } from './frost/ward.js';

export class Frost {
  constructor(fx) {
    this.fx = fx;
    this.scene = fx.scene;
    this.running = [];
  }

  // Runs `step(progress, dt)` each frame for `duration` seconds, progress going from 0 to 1. `object`, if any, is in
  // the scene for that time. `own`: what to free afterwards.
  _run(object, duration, step, own = []) {
    if (object) this.scene.add(object);
    this.running.push({ object, duration, age: 0, step, own });
  }

  // Backwards, as finished ones are taken out on the way.
  update(dt) {
    for (let index = this.running.length - 1; index >= 0; index--) {
      const effect = this.running[index];
      effect.age += dt;
      effect.step(Math.min(1, effect.age / effect.duration), dt);
      if (effect.age < effect.duration) continue;
      this.finish(effect);
      this.running.splice(index, 1);
    }
  }

  finish({ object, own }) {
    if (object) this.scene.remove(object);
    for (const resource of own) {
      resource.dispose();
    }
  }

  // ---- the bow and its arrows

  charge(place, seconds = 0.25) {
    drawInCold(this.fx, place, seconds);
  }

  // `top`, `pull`, `bottom`: see bow.js
  frostString(top, pull, bottom, drawn, aim) {
    frostBowstring(this.fx, { top, pull, bottom }, drawn, aim);
  }

  coldRelease(place, aim, glints = 14) {
    puffFromBow(this.fx, place, aim, glints);
  }

  shot(from, to, onImpact, { hailIndex = null, finisher = false, accent = null } = {}) {
    flyFrostArrow(this, from, to, { onImpact, hailIndex, isFinisher: finisher, accent });
  }

  // `skill`: the active skill, with its burst, reach and cone. `area`: how much larger the player's skills are.
  iceShotImpact(target, aim, skill, area) {
    const { burst, reach, cone } = skill;
    breakIceShot(this, target, { aim, radius: burst * area, reach: reach * area, cone });
  }

  // ---- ice on the ground and in the air

  decal(place, radius, seconds = 3) {
    spreadRime(this, place, radius, seconds);
  }

  // `groups`: see splinters.js
  shards(place, ...groups) {
    throwSplinters(this, place, groups);
  }

  spikes(place, radius, count, rings, life) {
    raiseSpikes(this, place, { radius, count, rings, life });
  }

  burst(place, count = 8, size = 1, life = 0.9) {
    burstIntoCrystals(this, place, { count, size, life });
  }

  wave(place, radius, seconds) {
    rollFrostWave(this, place, radius, seconds);
  }

  dome(place, radius, seconds) {
    swellDome(this, place, radius, seconds);
  }

  crystal(place, radius, fuse) {
    growBurstingCrystal(this, place, radius, fuse);
  }

  flash(place, strength) {
    flashCold(this.fx, place, strength);
  }

  // ---- the trap, the ward and the Blizzard

  // Returns what to put in the scene (trap.js).
  trap(x, z) {
    return createTrap(x, z);
  }

  throwTrap(from, to, seconds) {
    throwTrap(this, from, to, seconds);
  }

  springTrap(place, radius) {
    springTrap(this, place, radius);
  }

  wardRise(root) {
    raiseWard(this, root);
  }

  orb(from, to, seconds, onBurst) {
    hurlOrb(this, from, to, seconds, onBurst);
  }

  // Returns what to put in the scene (storm-cloud.js).
  cloud(x, z, radius) {
    return createStormCloud(x, z, radius);
  }

  // ---- frozen creatures

  // Returns what to put round the creature (frozen-creature.js).
  encase(radius, height) {
    return createIceShell(radius, height);
  }

  thaw(place, radius, height) {
    breakIceShell(this, place, radius, height);
  }
}
