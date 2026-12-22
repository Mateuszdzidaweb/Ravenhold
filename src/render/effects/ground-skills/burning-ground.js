// Ground on fire: under Incendiary Shot and Meteor Arrow.
import { THEME } from '../../../theme.js';
import { randomBetween } from '../../random.js';
import { GroundSkill } from './ground-skill.js';

const IS_DARK = THEME.id === 'dark';
const FLAME = [1, 0.6, 0.2, 0.9];
const FLAME_END = [0.9, 0.15, 0.02, 0];
const SMOKE = [0.2, 0.18, 0.16, 0.35];
const SMOKE_END = [0.3, 0.3, 0.3, 0];

export class BurningGround extends GroundSkill {
  constructor(fx, event) {
    super(fx, event);
    if (IS_DARK) fx.fire.scorch({ x: this.x, z: this.z }, this.radius * 1.05, this.duration + 1, 1.1);
    else this.addStain(0x1a0e08);
  }

  update(dt) {
    if (IS_DARK) this.fx.fire.ground(this.x, this.z, this.radius, dt, Math.max(0, this.fade(3, 1.5)));
    else this.updatePlain(dt);
  }

  updatePlain(dt) {
    this.fadeStain(0.55);
    if (this.happensInside(14, dt)) this.addFlame();
    if (this.happensInside(2, dt)) this.addSmoke();
    if (this.happens(8, dt)) this.lightUp(0xff8a3a, 1, 10);
  }

  addFlame() {
    const { x, z } = this.randomSpot();
    this.fx.add.spawn(
      x,
      0.1,
      z,
      randomBetween(-0.1, 0.1),
      randomBetween(1, 2),
      randomBetween(-0.1, 0.1),
      randomBetween(0.35, 0.7),
      randomBetween(0.4, 0.7),
      0.08,
      FLAME,
      FLAME_END,
    );
  }

  addSmoke() {
    const { x, z } = this.randomSpot();
    this.fx.norm.spawn(
      x,
      0.8,
      z,
      randomBetween(-0.2, 0.2),
      randomBetween(0.5, 1),
      randomBetween(-0.2, 0.2),
      randomBetween(1.5, 2.5),
      0.5,
      1.6,
      SMOKE,
      SMOKE_END,
      -0.05,
      0.4,
    );
  }
}
