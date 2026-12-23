// Gas Arrow's cloud, and the smaller ones a Miasma gem has the dead burst into. In the Dark theme the cloud itself is
// the particle kit's (particle-kit.js); the stain, the bubbles, the spores and the glow are added here.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { poisonStyle, toxicCloudSpores } from '../../poison-path.js';
import { randomBetween } from '../../random.js';
import { GroundSkill } from './ground-skill.js';

const IS_DARK = THEME.id === 'dark';
const UP = new THREE.Vector3(0, 1, 0);
const BUBBLE = [0.75, 0.95, 0.35, 0.8];
const BUBBLE_END = [0.5, 0.75, 0.2, 0];
const PUFF = [0.48, 0.52, 0.2, 0.32];
const BURST_PUFF = [0.48, 0.52, 0.2, 0.4];
const PUFF_END = [0.4, 0.44, 0.16, 0];
const BURST_PUFFS = 14;

export class GasCloud extends GroundSkill {
  constructor(fx, event) {
    super(fx, event);
    this.isFromBody = !!event.kid;
    if (IS_DARK) this.openDark(event.rank);
    else if (this.isFromBody) this.burstPlainBody();
  }

  update(dt) {
    if (IS_DARK) this.updateDark(dt);
    else if (this.happensInside(4, dt)) this.addPuff();
  }

  end() {
    this.stopCloud?.();
    super.end();
  }

  openDark(rank) {
    const { vfx } = this.fx.earth;
    vfx.poisonBurst(this, this.radius, 'gas');
    if (this.isFromBody) vfx.poisonHit(new THREE.Vector3(this.x, 0.8, this.z), UP.clone(), 'contagion');
    else this.lightUp(0x8ab040, 1, 12);
    this.addStain(0x4a6618);
    this.style = poisonStyle(rank);
    this.owedSpores = 0; // the part of one left over from the last frame
    this.stopCloud = vfx.cloud({ place: this, radius: this.radius, duration: this.duration, height: 0.5 });
  }

  updateDark(dt) {
    toxicCloudSpores(this.fx, this, dt);
    this.fadeStain(0.28);
    if (this.happensInside(2.5, dt)) this.addBubble();
    if (this.happens(5, dt)) this.lightUp(0x7aa030, 0.9, 6);
  }

  addBubble() {
    const { x, z } = this.randomSpot();
    this.fx.add.spawn(
      x,
      0.1,
      z,
      0,
      randomBetween(0.6, 1.1),
      0,
      randomBetween(0.5, 0.9),
      0.05,
      0.14,
      BUBBLE,
      BUBBLE_END,
    );
  }

  burstPlainBody() {
    this.fx.rotBurst({ x: this.x, y: 0.7, z: this.z }, 4);
    this.fx.shock({ x: this.x, z: this.z }, this.radius, 0xa6b04a);
    for (let count = 0; count < BURST_PUFFS; count++) {
      this.fx.norm.spawn(
        this.x,
        0.5,
        this.z,
        randomBetween(-1.5, 1.5),
        randomBetween(0.3, 1.2),
        randomBetween(-1.5, 1.5),
        randomBetween(1.2, 2),
        randomBetween(0.6, 0.9),
        randomBetween(1.4, 2),
        BURST_PUFF,
        PUFF_END,
        0,
        1,
      );
    }
  }

  addPuff() {
    const { x, z } = this.randomSpot();
    this.fx.norm.spawn(
      x,
      randomBetween(0.2, 0.9),
      z,
      randomBetween(-0.3, 0.3),
      randomBetween(0, 0.25),
      randomBetween(-0.3, 0.3),
      randomBetween(1.4, 2.4),
      randomBetween(0.8, 1.2),
      randomBetween(1.6, 2.2),
      PUFF,
      PUFF_END,
      0,
      0.6,
    );
  }
}
