// The lightning of the archer's Lightning path, and of whatever else strikes (Dark fantasy). The rest of the game calls
// these; how each looks is in lightning/. All bolts are one draw call, and so are the light they throw on the ground
// and the runes of Conductive Mark (PERFORMANCE.md).
import { keepShadersOf } from './effects/shader-keepers.js';
import { createBallLightning, createPlasmaMaterial, popBallLightning } from './lightning/ball-lightning.js';
import { BoltPool } from './lightning/bolts.js';
import { crackleInFlight, gatherInHand, lightString, nockTwoArrows, sparkOffBow } from './lightning/bow.js';
import { burstIntoMark, crackleWithMark, MarkRunes } from './lightning/conductive-mark.js';
import { lightUp } from './lightning/glow.js';
import { GroundGlows } from './lightning/ground-glow.js';
import { burstIntoShock, cageInArcs, crackleWithStacks, dischargeShock } from './lightning/shock.js';
import { createReachMaterial, createStormRod, STORM_ROD_MATERIALS } from './lightning/storm-rod.js';
import { callStorm, crackleRoundCaller } from './lightning/stormcaller.js';
import { burstFromHit, leapBetween, shootBeam, strikeGround } from './lightning/strikes.js';
import { hurlStormRod } from './lightning/thrown-rod.js';
import { TimedJobs } from './lightning/timed-jobs.js';

export class Lightning {
  constructor(fx) {
    this.fx = fx;
    this.scene = fx.scene;
    this.uTime = { value: 0 }; // seconds; a uniform its shaders share
    this.jobs = new TimedJobs();
    this.bolts = new BoltPool(fx.scene);
    this.groundGlows = new GroundGlows(fx.scene, fx.add.points.material.uniforms.uTex.value);
    this.markRunes = new MarkRunes(fx.scene);
    this.reachMaterial = createReachMaterial(this.uTime);
    this.plasmaMaterial = createPlasmaMaterial(this.uTime);
    keepShadersOf(fx.scene, [...STORM_ROD_MATERIALS, this.reachMaterial, this.plasmaMaterial]);
  }

  // See TimedJobs.
  _run(seconds, step, end) {
    this.jobs.add(seconds, step, end);
  }

  update(dt) {
    this.uTime.value += dt;
    this.jobs.update(dt);
    this.bolts.update(dt);
    this.groundGlows.update(dt);
    this.markRunes.update();
  }

  // ---- what the rest is made of

  // `look`: see BoltPool's add; and `flash`: how brightly it lights what is round its end
  bolt(from, to, look = {}) {
    this.bolts.add(from, to, look);
    if (look.flash) lightUp(this.fx, to, look.flash);
  }

  // light on the ground, `size` metres across, for `life` seconds
  glow(x, z, size, life, brightness = 1) {
    this.groundGlows.add({ x, z, size, life, brightness });
  }

  // ---- strikes

  arc(from, to, isSmall = false) {
    leapBetween(this, from, to, isSmall);
  }

  beam(from, to, isFirst = false) {
    shootBeam(this, from, to, isFirst);
  }

  hit(place, isHeavy = false) {
    burstFromHit(this, place, isHeavy);
  }

  strike(place) {
    strikeGround(this, place);
  }

  // ---- the archer's bow

  charge(place, seconds = 0.25, size = 1) {
    gatherInHand(this, place, seconds, size);
  }

  // `draw`: 0 to 1
  charString(top, pull, bottom, draw) {
    lightString(this, top, pull, bottom, draw);
  }

  twinNock(pull, aim, draw) {
    nockTwoArrows(this, pull, aim, draw);
  }

  muzzle(place, aim, isBig = false) {
    sparkOffBow(this, place, aim, isBig);
  }

  arrowTick(place, isHeavy) {
    crackleInFlight(this, place, isHeavy);
  }

  // ---- what an enemy wears; `body`: see lightning/places.js

  shockTick(place, body, dt, stacks = 1) {
    crackleWithStacks(this, place, body, { dt, stacks });
  }

  chargedTick(place, body, dt) {
    cageInArcs(this, place, body, dt);
  }

  shockBurst(place, body) {
    burstIntoShock(this, place, body);
  }

  discharge(place, body) {
    dischargeShock(this, place, body);
  }

  markTick(place, body, dt) {
    crackleWithMark(this, place, body, dt);
  }

  markBurst(place, body) {
    burstIntoMark(this, place, body);
  }

  // ---- Stormcaller, Storm Rod and Ball Lightning

  called(hand, feet) {
    callStorm(this, hand, feet);
  }

  aura(place, dt) {
    crackleRoundCaller(this, place, dt);
  }

  rod(x, z, radius) {
    return createStormRod(this, { x, z, radius });
  }

  throwRod(from, to, seconds, onLand) {
    hurlStormRod(this, from, to, { seconds, onLand });
  }

  orb() {
    return createBallLightning(this);
  }

  pop(place) {
    popBallLightning(this, place);
  }
}
