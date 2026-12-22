// The game's effects: skills, hits, statuses, warnings and what lies on the ground. The parts they stand on are in
// src/render/effects/.
import * as THREE from 'three';
import { Earth } from './earth.js';
import { createGlowBall } from './effects/arrow-parts.js';
import { shootArrow } from './effects/arrows.js';
import { addPool } from './effects/bile-pool.js';
import { explode, flareUp, throwUpDust } from './effects/blasts.js';
import { swirlBuffAura } from './effects/buff-auras.js';
import { addElementImpact, castFlash } from './effects/element-hits.js';
import { Emitters } from './effects/emitters.js';
import { dropMeteor, gatherToxicCloud, rainArrows, rainWave } from './effects/from-the-sky.js';
import { addPierceRing, addRotBurst } from './effects/gem-hits.js';
import { ClickMark, createHoverRing, createTargetRing, turnTargetRing } from './effects/ground-marks.js';
import { GroundSkills } from './effects/ground-skills.js';
import { warnCircle, warnCone, warnLine } from './effects/ground-warnings.js';
import { fireMagicMissile, fireMusket } from './effects/gunfire.js';
import { addIceChips, addIceSpikes, addIceSplinters, shatterIce } from './effects/ice.js';
import { celebrateLevel } from './effects/level-up.js';
import { raisePillar } from './effects/light-pillar.js';
import { addArc, strikeFromSky } from './effects/lightning-arcs.js';
import { ParticlePool, setParticlePerspective } from './effects/particles.js';
import { keepShaders } from './effects/shader-keepers.js';
import { addClosingRing, addLightRing, addShockRing } from './effects/shock-rings.js';
import {
  addBlood,
  addFootDust,
  addHealing,
  addSparkle,
  addSparks,
  addTravelMist,
} from './effects/small-bursts.js';
import { burstStatus } from './effects/status-bursts.js';
import { drawStatuses } from './effects/status-ticks.js';
import { addStreak, lobEmber } from './effects/streaks.js';
import { burstIntoFlies } from './effects/swarm-burst.js';
import { addSwingArc } from './effects/swing-arc.js';
import { updateTransients } from './effects/transients.js';
import { crackGround } from './effects/warrior/cracked-ground.js';
import { addHardKnock } from './effects/warrior/hard-knock.js';
import { rallyRound } from './effects/warrior/rally.js';
import { trailCharge } from './effects/warrior/shield-charge.js';
import { addSweep } from './effects/warrior/sweep.js';
import { spinWhirlwind } from './effects/warrior/whirlwind.js';
import { Fire } from './fire.js';
import { Frost } from './frost.js';
import { Lightning } from './lightning.js';

const FLASH_FADE = 14; // the part of the flash's light lost, a second

export class Effects {
  constructor(scene, T) {
    this.scene = scene;
    this.uScale = { value: 40 }; // pixels to a metre
    this.add = new ParticlePool(3000, THREE.AdditiveBlending, T.soft, this.uScale);
    this.norm = new ParticlePool(2500, THREE.NormalBlending, T.soft, this.uScale);
    scene.add(this.add.points, this.norm.points);
    (scene.userData.noAO ||= []).push(this.add.points, this.norm.points);
    this.emitters = new Emitters(this.add, this.norm);
    this.flash = new THREE.PointLight(0xffc070, 0, 10, 1.6);
    scene.add(this.flash);
    this.transients = [];
    keepShaders(scene);
    this.frost = new Frost(this); // the Frost path's ice (frost.js)
    this.fire = new Fire(this); // the Fire path's flames (fire.js); this.camera is set by world-effects.js
    this.light = new Lightning(this); // the Lightning path's bolts, rod, orb and rune (lightning.js, Dark fantasy)
    // the warrior's Earthbreaker way: cracks, spikes, eruptions, the maul (earth.js, Dark fantasy)
    this.earth = new Earth(this);
    this.groundSkills = new GroundSkills(this);
    this.clickMark = new ClickMark(scene);
    this.targetRing = createTargetRing(scene);
    this.hoverRing = createHoverRing(scene);
  }

  setScale(pixelsPerMetre, hasPerspective = false) {
    this.uScale.value = pixelsPerMetre;
    setParticlePerspective(hasPerspective);
  }

  setEmitters(list) {
    this.emitters.list = list;
  }

  clickAt(x, z, color = 0xffd478) {
    this.clickMark.show(x, z, color);
  }

  // ---- shots, and how they land

  muzzle(from, to) {
    fireMusket(this, from, to);
  }

  bolt(from, to, color = 0x9a7aff) {
    fireMagicMissile(this, from, to, color);
  }

  // `look`: see arrows.js. Returns the arrow's mesh.
  arrow(from, to, isHeavy = false, color = 0xffe2a0, element = null, look = null) {
    return shootArrow(this, { from, to, isHeavy, color, element, look });
  }

  impact(place, element, isHeavy = false, direction = null) {
    addElementImpact(this, place, { element, isHeavy, direction });
  }

  castFlash(place, element) {
    castFlash(this, place, element);
  }

  pierceRing(place, direction, color, radius, duration) {
    addPierceRing(this, place, { direction, color, radius, duration });
  }

  rotBurst(place, stacks) {
    addRotBurst(this, place, stacks);
  }

  // a small glowing ball to put in the scene
  ember(color, isBig) {
    return createGlowBall(color, isBig);
  }

  lob(from, to, color, duration, height) {
    lobEmber(this, from, to, { color, duration, height });
  }

  streak(from, to, color, isBig) {
    addStreak(this, from, to, { color, isBig });
  }

  arc(from, to, isSmall) {
    addArc(this, from, to, isSmall);
  }

  skyBolt(place) {
    strikeFromSky(this, place);
  }

  rain(place, radius, waves, color = 0xffe2a0, element = null) {
    rainArrows(this, place, { radius, waves, color, element });
  }

  rainWave(place, radius, color = 0xa6b04a, element = 'poison', rank = 1) {
    rainWave(this, place, { radius, color, element, rank });
  }

  toxicCloud(place) {
    gatherToxicCloud(this, place);
  }

  meteor(place, delay) {
    dropMeteor(this, place, delay);
  }

  iceSpikes(place, radius, count) {
    addIceSpikes(this, place, radius, count);
  }

  shards(from, at, reach, spread) {
    addIceSplinters(this, from, at, { reach, spread });
  }

  iceChips(place, chips) {
    addIceChips(this, place, chips);
  }

  shatter(place, size) {
    shatterIce(this, place, size);
  }

  // ---- warnings and what creatures leave on the ground

  warn(x, z, radius, duration) {
    warnCircle(this, { x, z, radius, duration });
  }

  warnCone(x, z, angle, radius, arc, duration) {
    warnCone(this, { x, z, angle, radius, arc, duration });
  }

  warnLine(fromX, fromZ, toX, toZ, duration) {
    warnLine(this, { x: fromX, z: fromZ }, { x: toX, z: toZ }, duration);
  }

  pool(x, z, radius, duration, color) {
    addPool(this, { x, z, radius, duration, color });
  }

  // ---- what a body wears

  buffAura(place, element, dt) {
    swirlBuffAura(this, place, element, dt);
  }

  statusBurst(place, status) {
    burstStatus(this, place, status);
  }

  statusTick(place, flags, dt, body, shockStacks) {
    drawStatuses(this, place, flags, { dt, body, shockStacks });
  }

  // ---- bursts

  shock(place, radius = 4, color = 0xffb060) {
    addShockRing(this, place, { radius, color });
  }

  inRing(place, radius = 4, color = 0xa8dcff, duration = 0.4) {
    addClosingRing(this, place, { radius, color, duration });
  }

  boom(place, color = 0xff7a2a) {
    explode(this, place, color);
  }

  dustBurst(place, radius) {
    throwUpDust(this, place, radius);
  }

  aura(place, color = 0xff5a3a) {
    flareUp(this, place, color);
  }

  pillar(place, color = 0xffd27a, height = 5, width = 1.5, duration = 1.2) {
    raisePillar(this, place, { color, height, width, duration });
  }

  levelUp(place) {
    celebrateLevel(this, place);
  }

  swarmBurst(place) {
    burstIntoFlies(this, place);
  }

  slash(place, rotation, radius = 2.6, color = 0xffd8a0) {
    addSwingArc(this, place, { rotation, radius, color });
  }

  sparks(place, count) {
    addSparks(this, place, count);
  }

  blood(place, drops) {
    addBlood(this, place, drops);
  }

  sparkle(place, color) {
    addSparkle(this, place, color);
  }

  heal(place) {
    addHealing(this, place);
  }

  dust(place) {
    addFootDust(this, place);
  }

  portal(place) {
    addTravelMist(this, place);
  }

  // ---- the warrior's skills

  // `look`: see sweep.js
  sweep(place, rotation, radius = 2.6, color = 0xffd8a0, look = {}) {
    addSweep(this, place, { rotation, radius, color, look });
  }

  cracks(place, radius = 3, color = 0xffb060, duration = 1.6) {
    crackGround(this, place, { radius, color, duration });
  }

  ring(place, radius = 3, color = 0xffb060, duration = 0.45) {
    addLightRing(this, place, { radius, color, duration });
  }

  knock(place, color = 0xffe0b0, size = 1, sparks = 14) {
    addHardKnock(this, place, { color, size, sparks });
  }

  // `look`: see rally.js
  rally(place, color = 0xe8703a, look = {}) {
    rallyRound(this, place, color, look);
  }

  whirl(place, radius = 3.6, duration = 0.85, color = 0xe8703a) {
    spinWhirlwind(this, place, { radius, color, duration });
  }

  chargeRun(from, to, color = 0x8ab0d0, duration = 0.35) {
    trailCharge(this, from, to, { color, duration });
  }

  update(dt, zone, time) {
    this.emitters.update(dt, zone);
    this.groundSkills.update(dt);
    this.frost.update(dt);
    this.fire.update(dt, this.camera);
    this.light.update(dt);
    this.earth.update(dt);
    this.add.update(dt);
    this.norm.update(dt);
    this.flash.intensity *= Math.max(0, 1 - dt * FLASH_FADE);
    this.clickMark.update(dt);
    updateTransients(this.scene, this.transients, dt);
    turnTargetRing(this.targetRing, time);
  }
}
