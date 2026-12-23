// The flames of the archer's Fire path, and of whatever else burns (Dark fantasy). The rest of the game calls these;
// how each looks is in fire/. No lights of its own: it borrows the one flash light all effects share (PERFORMANCE.md).
import { RunningEffects } from './effects/running-effects.js';
import { scorchGround } from './fire/burnt-ground.js';
import { throwDebris } from './fire/debris.js';
import { lightUp, throwEmbers } from './fire/embers.js';
import { explodeInFire } from './fire/explosion.js';
import { burnInFlight, drawInEmbers, landFireArrow } from './fire/fire-arrow.js';
import { burnLine, raceFlames } from './fire/fire-lines.js';
import { burstFlameRing } from './fire/fire-ring.js';
import { FlamePool } from './fire/flame-pool.js';
import { landVault, launchVault, trailVault } from './fire/flame-vault.js';
import { KindleSigils, raiseFirePillar } from './fire/kindle.js';
import { burnBody, burnPatch } from './fire/lasting-fire.js';
import { dropBurningMeteor } from './fire/meteor.js';
import { flyPhoenix } from './fire/phoenix.js';

export class Fire {
  constructor(fx) {
    this.fx = fx;
    this.scene = fx.scene;
    this.uTime = { value: 0 }; // seconds; a uniform all its shaders share
    this.running = new RunningEffects(fx.scene);
    this.flames = new FlamePool(fx.scene, this.uTime);
    this.kindleSigils = new KindleSigils(this);
  }

  // See RunningEffects.
  _run(object, duration, step, own) {
    this.running.add(object, duration, step, own);
  }

  update(dt, camera) {
    this.uTime.value += dt;
    if (camera) this.flames.faceCamera(camera);
    this.running.update(dt);
    this.kindleSigils.removeUnused();
    this.flames.update(dt);
  }

  // ---- what the skills are made of

  // See FlamePool's spawn.
  flame(x, y, z, width, height, lifetime, vx, vy, vz, heat) {
    this.flames.spawn(x, y, z, width, height, lifetime, vx, vy, vz, heat);
  }

  light(x, y, z, strength) {
    lightUp(this.fx, { x, y, z }, strength);
  }

  embers(place, count, speed = 3, rise = 3) {
    throwEmbers(this.fx, place, count, { speed, rise });
  }

  ring(place, radius, count, size = 1, life = 0.8, outward = 2) {
    burstFlameRing(this, place, { radius, count, size, life, outward });
  }

  scorch(place, radius, seconds = 4, glow = 1.4) {
    scorchGround(this, place, { radius, seconds, glow });
  }

  burst(place, radius = 3, isBig = false, hasRim = true) {
    explodeInFire(this, place, radius, { isBig, hasRim });
  }

  debris(place, count = 12) {
    throwDebris(this, place, count);
  }

  // fire bursting up behind an arrow
  line(from, to, isBig = false, speed = 36, density = 1) {
    burnLine(this, from, to, { isBig, speed, density });
  }

  // fire racing along the ground to someone
  run(from, to, speed = 22) {
    raceFlames(this, from, to, speed);
  }

  // ---- arrows

  charge(place, seconds = 0.22, embers = 20) {
    drawInEmbers(this, place, seconds, embers);
  }

  arrowTick(place, isHeavy) {
    burnInFlight(this, place, isHeavy);
  }

  hit(place, isHeavy = false) {
    landFireArrow(this, place, isHeavy);
  }

  phoenix(from, to, style, width) {
    flyPhoenix(this, from, to, { style, width });
  }

  meteor(target, fallTime, radius, style) {
    dropBurningMeteor(this, target, { fallTime, radius, style });
  }

  // ---- Kindle and Flame Vault

  pillar(place) {
    raiseFirePillar(this, place);
  }

  // `place`: the archer's own position object
  sigil(place, dt) {
    this.kindleSigils.show(place, dt);
  }

  launch(place) {
    launchVault(this, place);
  }

  trail(place) {
    trailVault(this, place);
  }

  land(place) {
    landVault(this, place);
  }

  // ---- what goes on burning, called each frame

  // `strength`: 0 to 1
  ground(x, z, radius, dt, strength) {
    burnPatch(this, { x, z }, radius, { dt, strength });
  }

  body(place, halfWidth, height, dt) {
    burnBody(this, place, { halfWidth, height, dt });
  }
}
