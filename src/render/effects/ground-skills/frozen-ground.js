// The frozen ground a Frost Trap leaves: rime for as long as it lasts, with cold mist and glints coming off it.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { randomBetween } from '../../random.js';
import { GroundSkill } from './ground-skill.js';

const IS_DARK = THEME.id === 'dark';
const MIST = [0.84, 0.9, 0.93, 0.4];
const MIST_END = [0.8, 0.86, 0.9, 0];
const GLINT = [0.85, 0.94, 1, 0.9];
const GLINT_END = [0.6, 0.8, 1, 0];

export class FrozenGround extends GroundSkill {
  constructor(fx, event) {
    super(fx, event);
    if (IS_DARK) {
      fx.frost.decal(this, this.radius, this.duration + 0.6);
      fx.frost.flash(new THREE.Vector3(this.x, 0.5, this.z), 12);
    } else {
      this.addStain(0xb8ccd6);
    }
  }

  update(dt) {
    if (!IS_DARK) this.fadeStain(0.35);
    if (this.happensInside(6, dt)) this.addMist();
    if (IS_DARK && this.happensInside(3, dt)) this.addGlint();
  }

  addMist() {
    const { x, z } = this.randomSpot();
    this.fx.norm.spawn(
      x,
      0.1,
      z,
      randomBetween(-0.1, 0.1),
      randomBetween(0.1, 0.4),
      randomBetween(-0.1, 0.1),
      randomBetween(1, 1.8),
      0.35,
      0.9,
      MIST,
      MIST_END,
      0,
      0.5,
    );
  }

  addGlint() {
    const { x, z } = this.randomSpot();
    this.fx.add.spawn(
      x,
      0.08,
      z,
      0,
      randomBetween(0.2, 0.5),
      0,
      randomBetween(0.3, 0.5),
      randomBetween(0.05, 0.09),
      0.02,
      GLINT,
      GLINT_END,
    );
  }
}
