// Ball Lightning, drifting away from the archer (lightning.js draws the ball), and the pull a Singularity gem gives it.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { chargeCurrents, lightningStyle } from '../../lightning-path.js';
import { randomBetween } from '../../random.js';
import { GroundSkill } from './ground-skill.js';
import { SingularityPull } from './singularity-pull.js';

const IS_DARK = THEME.id === 'dark';
const HEIGHT = 1.1; // metres
const HAND_HEIGHT = 1.25; // metres
const HAND_DISTANCE = 0.35; // metres behind where the server starts it
const RELEASE_TIME = 0.3; // seconds it gathers between the archer's hands before the push
const CATCH_UP_TIME = 0.22; // seconds from the hands to where it really is
const LIGHT = 0x8aa4ff;
const SPARK = [0.85, 0.9, 1, 1];
const SPARK_END = [0.5, 0.6, 1, 0];

export class BallLightning extends GroundSkill {
  constructor(fx, event) {
    super(fx, event);
    this.speedX = event.vx || 0; // metres a second
    this.speedZ = event.vz || 0;
    this.hands = placeOfHands(this);
    this.mesh = this.addToScene(IS_DARK ? fx.light.orb() : createPlainBall());
    this.mesh.position.set(this.x, HEIGHT, this.z);
    if (event.sg) this.pull = new SingularityPull(this, event.sg);
    this.style = lightningStyle(event.rank ?? 1);
    this.nextCurrent = 0; // the age at which currents next run round it
  }

  update(dt) {
    this.x += this.speedX * dt;
    this.z += this.speedZ * dt;
    this.mesh.position.set(this.x, HEIGHT + Math.sin(this.age * 9) * 0.06, this.z);
    if (IS_DARK) this.leaveHands();
    this.pull?.update(dt);
    if (IS_DARK) this.updateDark(dt);
    else this.updatePlain();
  }

  updateDark(dt) {
    this.mesh.userData.tick?.(this.age, dt);
    chargeCurrents(this.fx, this, { isRod: false });
    const { flash } = this.fx;
    this.lightUp(LIGHT, this.mesh.position.y, 14);
    flash.position.copy(this.mesh.position);
  }

  updatePlain() {
    this.mesh.material.opacity = this.fade(3, 2) * 0.35;
    for (let count = 0; count < 3; count++) this.addSpark();
    this.lightUp(LIGHT, 1.2, 14);
  }

  end() {
    if (IS_DARK) this.burst();
    super.end();
    this.pull?.end();
  }

  burst() {
    const { position } = this.mesh;
    this.fx.light.pop(position);
    this.fx.earth.vfx.blast(position, 3, 'orb', position.y);
    this.fx.kickNear?.(this.x, this.z, 0.4);
  }

  // The server starts it before the archer's arms are out: it grows between the hands, then catches up.
  leaveHands() {
    const { mesh, hands } = this;
    if (this.age < RELEASE_TIME) {
      mesh.position.set(hands.x, HAND_HEIGHT, hands.z);
      mesh.scale.setScalar(0.25 + (0.35 * this.age) / RELEASE_TIME);
      return;
    }
    const progress = Math.min(1, (this.age - RELEASE_TIME) / CATCH_UP_TIME);
    const remaining = Math.min(1, Math.max(0, (this.duration - this.age) * 5));
    mesh.position.set(
      hands.x + (this.x - hands.x) * progress,
      HAND_HEIGHT + (mesh.position.y - HAND_HEIGHT) * progress,
      hands.z + (this.z - hands.z) * progress,
    );
    mesh.scale.setScalar((0.6 + 0.4 * progress) * Math.max(0.05, remaining));
  }

  leapHeightAt(x, z) {
    return this.isWithin(1, x, z) ? this.mesh.position.y : null;
  }

  addSpark() {
    this.fx.add.spawn(
      this.x + randomBetween(-0.2, 0.2),
      HEIGHT + randomBetween(-0.2, 0.2),
      this.z + randomBetween(-0.2, 0.2),
      randomBetween(-1.5, 1.5),
      randomBetween(-1, 1.5),
      randomBetween(-1.5, 1.5),
      randomBetween(0.1, 0.25),
      0.12,
      0.02,
      SPARK,
      SPARK_END,
    );
  }
}

function placeOfHands({ x, z, speedX, speedZ }) {
  const speed = Math.hypot(speedX, speedZ) || 1;
  return { x: x - (speedX / speed) * HAND_DISTANCE, z: z - (speedZ / speed) * HAND_DISTANCE };
}

function createPlainBall() {
  return new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 14, 10),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x9ab4ff).multiplyScalar(2.2),
      transparent: true,
      opacity: 0.9,
    }),
  );
}
