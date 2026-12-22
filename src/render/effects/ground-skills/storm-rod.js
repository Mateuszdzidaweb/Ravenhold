// A Storm Rod standing in the ground, crackling (lightning.js draws the rod itself).
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { chargeCurrents, lightningStyle } from '../../lightning-path.js';
import { randomBetween } from '../../random.js';
import { GroundSkill } from './ground-skill.js';

const IS_DARK = THEME.id === 'dark';
const LONGEST_THROW = 0.9; // seconds until it shows if nobody saw the throw land
const CRYSTAL_HEIGHT = 1.45; // metres
const SPARK = [0.85, 0.9, 1, 1];
const SPARK_END = [0.5, 0.6, 1, 0];

export class StormRod extends GroundSkill {
  constructor(fx, event) {
    super(fx, event);
    this.mesh = this.addToScene(IS_DARK ? fx.light.rod(this.x, this.z, this.radius) : createPlainRod(this));
    this.mesh.visible = !IS_DARK;
    this.showAt = LONGEST_THROW;
    this.style = lightningStyle(event.rank ?? 1);
    this.nextCurrent = 0; // the age at which currents next run up it
  }

  update(dt) {
    if (IS_DARK) this.updateDark(dt);
    else if (this.happens(10, dt)) this.addSpark();
  }

  updateDark(dt) {
    if (this.age >= this.showAt) this.mesh.visible = true;
    this.mesh.userData.tick?.(this.age, dt);
    chargeCurrents(this.fx, this, { isRod: true });
  }

  // The server starts it before the thrown rod lands (throwRod in lightning.js), which then calls this.
  showIfAt(x, z) {
    if (this.isWithin(1, x, z)) this.showAt = Math.min(this.showAt, this.age);
  }

  leapHeightAt(x, z) {
    return this.isWithin(0.6, x, z) ? CRYSTAL_HEIGHT : null;
  }

  addSpark() {
    this.fx.add.spawn(
      this.x + randomBetween(-0.1, 0.1),
      randomBetween(0.8, 1.3),
      this.z + randomBetween(-0.1, 0.1),
      randomBetween(-1, 1),
      randomBetween(-0.5, 1),
      randomBetween(-1, 1),
      randomBetween(0.1, 0.2),
      0.1,
      0.02,
      SPARK,
      SPARK_END,
    );
  }
}

// an arrow standing in the ground
function createPlainRod({ x, z }) {
  const rod = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 1.3, 5),
    new THREE.MeshBasicMaterial({ color: 0xc8d4ff }),
  );
  rod.position.set(x, 0.65, z);
  return rod;
}
