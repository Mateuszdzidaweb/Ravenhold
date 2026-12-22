// Blizzard: the storm on the ground (blizzard.js in src/render/), the cloud above it (frost.js), and the snow and ice
// that fall between them. A Mantle gem's goes where its archer goes.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { createBlizzard } from '../../blizzard.js';
import { randomBetween } from '../../random.js';
import { GroundSkill } from './ground-skill.js';

const IS_DARK = THEME.id === 'dark';
const FULL_TURN = 6.28; // radians
const OPENING = IS_DARK ? 1.2 : 0; // seconds until the cloud opens, once the orb thrown up (frost.js) has risen
const CLOUD_HEIGHT = 7; // metres
const FOLLOW_SPEED = 5; // the higher, the closer it keeps to its archer
const ICE = 0xd4e4ec;
const BOLT_GAP = 0.5; // seconds
const BOLT_SPEED = 30; // metres a second
const LAST_BOLT = 0.4; // seconds before the end
const GUST_GAP = 0.33; // seconds
const GUST_MOTES = 12;
const SNOW = [0.9, 0.94, 0.96, 0.85];
const SNOW_END = [0.85, 0.9, 0.94, 0];
const WHIRLING_SNOW = [0.92, 0.95, 0.97, 0.8];
const CLOSE_SNOW = [0.92, 0.95, 0.97, 0.85];
const WHIRLING_SNOW_END = [0.88, 0.92, 0.95, 0];
const GUST = [0.85, 0.93, 1, 0.9];
const GUST_END = [0.7, 0.85, 1, 0];

export class Blizzard extends GroundSkill {
  constructor(fx, event) {
    super(fx, event);
    this.archerId = event.fo; // a Mantle gem's: whom it follows
    if (IS_DARK) this.gatherStorm(event.rank);
    else this.addStain(0xb8ccd6);
  }

  update(dt) {
    if (this.archerId) this.followArcher(dt);
    if (IS_DARK) this.updateStorm(dt);
    else this.fadeStain(0.35);
    if (this.age < OPENING) return;
    if (this.happensInside(16, dt)) this.addFallingSnow();
    if (this.happens(IS_DARK ? 4 : 2.5, dt)) this.dropIceArrow();
    if (IS_DARK) this.rage(dt);
  }

  end() {
    if (IS_DARK) this.leaveNoShadePass();
    super.end();
  }

  gatherStorm(rank = 1) {
    const { fx, x, z, radius, duration } = this;
    this.storm = createBlizzard(fx.add, { x, z, radius, rank, duration });
    (fx.scene.userData.noAO ||= []).push(this.storm);
    this.addToScene(this.storm);
    this.cloud = this.addToScene(fx.frost.cloud(x, z, radius));
    this.cloud.visible = false;
    if (!this.archerId) fx.frost.decal(this, radius, duration);
  }

  updateStorm(dt) {
    if (!this.cloud.visible && this.age >= OPENING) this.open();
    const cloudFade = Math.max(0, Math.min(1, (this.age - OPENING) * 1.5, (this.duration - this.age) * 1.5));
    this.storm.userData.tick(this.age, dt);
    this.cloud.userData.tick(this.age, cloudFade);
  }

  open() {
    const { fx, x, z, radius } = this;
    this.cloud.visible = true;
    fx.earth.vfx.blast(this, radius, 'blizzard');
    if (!this.archerId) {
      fx.kickNear?.(x, z, 0.35);
      fx.frost.spikes(this, radius * 0.88, 8, 1, Math.max(1.5, this.duration - this.age));
    }
    this.cloud.userData.flash();
  }

  // The storm at full strength.
  rage(dt) {
    if (this.happensInside(14, dt)) this.addWhirlingSnow();
    if (this.isTimeFor('gust', GUST_GAP, dt)) this.addGust();
    const isBoltDue = this.isTimeFor('bolt', BOLT_GAP, dt);
    if (isBoltDue && this.age < this.duration - LAST_BOLT) this.dropIceBolt();
    if (this.isTimeFor('flash', 0.5, dt) && Math.random() < 0.5) this.cloud.userData.flash();
  }

  followArcher(dt) {
    const archer = this.fx.posOf?.(this.archerId);
    if (!archer) return;
    const share = 1 - Math.exp(-FOLLOW_SPEED * dt);
    this.x += (archer.x - this.x) * share;
    this.z += (archer.z - this.z) * share;
    const ground = this.storm || this.stain;
    ground.position.set(this.x, ground.position.y, this.z);
    this.cloud?.position.set(this.x, CLOUD_HEIGHT, this.z);
    if (IS_DARK && this.age >= OPENING) this.wrapArcher(archer, dt);
  }

  // Snow whirls tight round the archer, and rime flashes under their feet every second.
  wrapArcher(archer, dt) {
    for (let count = 0; count < 2; count++) this.addCloseSnow(archer);
    if (this.isTimeFor('rime', 1, dt)) this.fx.frost.decal({ x: archer.x, z: archer.z }, 1.2, 1.6);
  }

  addCloseSnow({ x, z }) {
    const angle = this.age * 4 + Math.random() * FULL_TURN;
    const distance = randomBetween(0.55, 0.95);
    this.fx.norm.spawn(
      x + Math.cos(angle) * distance,
      randomBetween(0.1, 1.9),
      z + Math.sin(angle) * distance,
      -Math.sin(angle) * 2.6,
      randomBetween(-0.2, 0.4),
      Math.cos(angle) * 2.6,
      randomBetween(0.35, 0.55),
      randomBetween(0.06, 0.11),
      0.03,
      CLOSE_SNOW,
      WHIRLING_SNOW_END,
    );
  }

  addFallingSnow() {
    const { x, z } = this.randomSpot();
    this.fx.norm.spawn(
      x,
      randomBetween(3, 5),
      z,
      randomBetween(-1.5, -0.5),
      randomBetween(-3, -2),
      randomBetween(-0.5, 0.5),
      randomBetween(1.2, 1.8),
      randomBetween(0.05, 0.1),
      0.05,
      SNOW,
      SNOW_END,
    );
  }

  // Faster near the eye, and drawn in and up.
  addWhirlingSnow() {
    const angle = this.age * 2 + Math.random() * FULL_TURN;
    const distance = randomBetween(0.3, 1) * this.radius;
    const speed = 2.2 + 2.5 * (1 - distance / this.radius);
    const directionX = Math.cos(angle);
    const directionZ = Math.sin(angle);
    this.fx.norm.spawn(
      this.x + directionX * distance,
      randomBetween(0.2, 2.8),
      this.z + directionZ * distance,
      -directionZ * speed - directionX * 0.8,
      randomBetween(0.3, 1.2),
      directionX * speed - directionZ * 0.8,
      randomBetween(0.8, 1.4),
      randomBetween(0.08, 0.14),
      0.05,
      WHIRLING_SNOW,
      WHIRLING_SNOW_END,
    );
  }

  // A streak of pale motes tearing round the edge.
  addGust() {
    const startAngle = Math.random() * FULL_TURN;
    const distance = this.radius * randomBetween(0.7, 1);
    const height = randomBetween(0.3, 1.6);
    for (let index = 0; index < GUST_MOTES; index++) {
      const angle = startAngle + index * 0.09;
      this.fx.add.spawn(
        this.x + Math.cos(angle) * distance,
        height + randomBetween(-0.1, 0.1),
        this.z + Math.sin(angle) * distance,
        -Math.sin(angle) * 7,
        randomBetween(0.2, 0.6),
        Math.cos(angle) * 7,
        randomBetween(0.25, 0.4),
        randomBetween(0.07, 0.11),
        0.02,
        GUST,
        GUST_END,
      );
    }
  }

  dropIceArrow() {
    const { x, z } = this.randomSpot();
    const from = new THREE.Vector3(x - 1, CLOUD_HEIGHT, z);
    this.fx.arrow(from, new THREE.Vector3(x, 0.05, z), false, ICE, IS_DARK ? 'frost' : null);
  }

  // A heavy arrow that bursts into crystals where it strikes, and lights the cloud from inside.
  dropIceBolt() {
    const { x, z } = this.randomSpot();
    const to = new THREE.Vector3(x, 0.05, z);
    const from = new THREE.Vector3(x + randomBetween(-1.5, 1.5), CLOUD_HEIGHT, z + randomBetween(-1.5, 1.5));
    this.fx.arrow(from, to, true, ICE, 'frost', { speed: BOLT_SPEED });
    setTimeout(() => this.shatterBolt(to), (CLOUD_HEIGHT / BOLT_SPEED) * 1000);
    this.cloud.userData.flash();
  }

  shatterBolt(place) {
    if (this.isGone) return;
    this.fx.frost.burst(place.clone().setY(0.25), 5, 0.6, 0.7);
    this.fx.frost.decal(place, 0.8, 1.4);
  }

  // The storm was kept out of the pass that shades corners, which would darken the ground under it.
  leaveNoShadePass() {
    const unshaded = this.fx.scene.userData.noAO;
    const index = unshaded.indexOf(this.storm);
    if (index >= 0) unshaded.splice(index, 1);
  }
}
