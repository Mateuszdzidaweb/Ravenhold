// The particle effects of the warrior's and the archer's skills (Dark fantasy), made with three.quarks (0.16.0: the
// newest that works with three 0.170). The rest of the game calls these; how each looks is in particle-kit/.
//
// Every particle system is made once, at load, a few sets of each kind that take turns, and all of them are drawn in
// five batches. No lights.
import { chargeDust, createChargeSet, createSpinSet, spinSparks } from './particle-kit/around-the-warrior.js';
import { createSweepSet, sweepSparks } from './particle-kit/blade-sweeps.js';
import { createBlastSet, showBlast } from './particle-kit/blasts.js';
import { createTrail, trailEmbers } from './particle-kit/ember-trail.js';
import { createFaultLineSet, openFaultLine } from './particle-kit/fault-line.js';
import { createImpactSet, showImpact } from './particle-kit/ground-impacts.js';
import { createHitSet, showElementHit, showWeaponHit } from './particle-kit/hits.js';
import { MoltenCracks } from './particle-kit/molten-cracks.js';
import { ParticleSystems } from './particle-kit/particle-systems.js';
import { createCloudSet, hangCloud } from './particle-kit/poison-clouds.js';
import { burstPoison, createPoisonBurstSet, createPoisonHitSet, splashPoison } from './particle-kit/poison-hits.js';
import { RunningEmitters } from './particle-kit/running-emitters.js';
import { createRallySet, createRoarSet, showRally, showRoar } from './particle-kit/shouts.js';
import { createSpireWaveSet, rollSpireWave } from './particle-kit/spire-wave.js';

// How many of each can play at once; one more takes over the oldest.
const SETS = {
  impact: { count: 5, create: createImpactSet },
  line: { count: 3, create: createFaultLineSet },
  roar: { count: 1, create: createRoarSet },
  wave: { count: 2, create: createSpireWaveSet },
  trail: { count: 2, create: createTrail },
  strike: { count: 3, create: createHitSet },
  sweep: { count: 2, create: createSweepSet },
  spin: { count: 1, create: createSpinSet },
  rally: { count: 2, create: createRallySet },
  charge: { count: 1, create: createChargeSet },
  elementHit: { count: 4, create: createHitSet },
  blast: { count: 2, create: createBlastSet },
  poisonHit: { count: 3, create: createPoisonHitSet },
  poisonBurst: { count: 3, create: createPoisonBurstSet },
  cloud: { count: 3, create: createCloudSet },
};

// Places are { x, y, z } on the map (y only where a height is asked for), directions unit vectors on the ground,
// distances in metres and times in seconds.
export class ParticleKit {
  constructor(scene) {
    this.scene = scene;
    this.particles = new ParticleSystems(scene);
    this.cracks = new MoltenCracks(scene);
    this.running = new RunningEmitters();
    this.sets = {};
    for (const [name, { count, create }] of Object.entries(SETS)) {
      this.sets[name] = Array.from({ length: count }, () => create(this.particles));
    }
  }

  // The set of this kind used longest ago.
  take(name) {
    const sets = this.sets[name];
    const set = sets.shift();
    sets.push(set);
    return set;
  }

  update(dt) {
    this.running.update(dt);
    this.particles.update(dt);
    this.cracks.update(dt);
  }

  // The warrior's.

  // A heavy blow on the ground. `kind`: see IMPACTS in ground-impacts.js.
  impact(place, radius, kind) {
    showImpact(this, place, radius, kind);
  }

  // Fault Line: { from, direction, length, width, speed }.
  faultLine(line) {
    openFaultLine(this, line);
  }

  // Bedrock Roar.
  roar(place) {
    showRoar(this, place);
  }

  // Spire Wave.
  spireWave(place, radius, duration) {
    rollSpireWave(this, place, radius, duration);
  }

  // Embers shed by a moving object. Returns what stops them.
  trail(object) {
    return trailEmbers(this, object);
  }

  // A weapon landing. `kind`: see WEAPON_HITS in hits.js.
  strike(place, direction, kind) {
    showWeaponHit(this, place, direction, kind);
  }

  // Cleave: { place, facing, reach, arc, duration, color, count }.
  sweep(sweep) {
    sweepSparks(this, sweep);
  }

  // Whirlwind. `place` is read again every frame.
  spin(place, radius, duration) {
    spinSparks(this, place, radius, duration);
  }

  // Shield Charge. `place` is read again every frame.
  charge(place, duration) {
    chargeDust(this, place, duration);
  }

  // A shout, stance or buff, the archer's too. `kind`: see RALLIES in shouts.js.
  rally(place, kind) {
    showRally(this, place, kind);
  }

  // The archer's.

  // A fire, frost or lightning arrow landing. `direction`: null for straight up.
  elementHit(place, direction, element, isHeavy = false) {
    showElementHit(this, place, direction, element, isHeavy);
  }

  // A big fire, frost or lightning blow. `kind`: see BLASTS in blasts.js. `height`: where its sparks start.
  blast(place, radius, kind, height = 0.25) {
    showBlast(this, place, radius, kind, height);
  }

  // A poison arrow landing. `kind`: see SPLASHES in poison-hits.js.
  poisonHit(place, direction, kind) {
    splashPoison(this, place, direction, kind);
  }

  // Poison bursting over the ground. `kind`: see BURSTS in poison-hits.js.
  poisonBurst(place, radius, kind) {
    burstPoison(this, place, radius, kind);
  }

  // Poison that hangs there: { place, radius, duration, height, hasDrips }. Returns what ends it early.
  cloud(cloud) {
    return hangCloud(this, cloud);
  }
}
