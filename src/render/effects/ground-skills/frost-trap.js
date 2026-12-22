// A Frost Trap waiting in the ground, and the smaller mines a Minefield gem lays, which arm themselves again.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { randomBetween } from '../../random.js';
import { GroundSkill } from './ground-skill.js';

const IS_DARK = THEME.id === 'dark';
const LANDING = IS_DARK ? 0.72 : 0; // seconds it still tumbles through the air (frost.js, throwTrap)
const MINE_RADIUS = 1; // metres; anything smaller is a mine
const MINE_PULSE = 0.9; // seconds
const MIST = [0.84, 0.9, 0.93, 0.5];
const MIST_END = [0.8, 0.86, 0.9, 0];

export class FrostTrap extends GroundSkill {
  constructor(fx, event) {
    super(fx, event);
    this.mesh = this.addToScene(IS_DARK ? fx.frost.trap(this.x, this.z) : createPlainTrap(this));
    this.mesh.visible = !IS_DARK;
    this.timeToArm = 0; // seconds
  }

  update(dt) {
    if (!this.mesh.visible && this.age >= LANDING) this.land();
    this.mesh.userData.tick?.(this.age, dt);
    if (this.happens(3, dt)) this.addMist();
    this.countDownToArm(dt);
    const isWaitingMine = IS_DARK && this.radius < MINE_RADIUS && this.age >= LANDING;
    if (isWaitingMine && this.isTimeFor('pulse', MINE_PULSE, dt)) this.pulse();
  }

  land() {
    this.mesh.visible = true;
    this.fx.frost.decal(this, 1.2, 1.5);
  }

  // A mine that has sprung: its rune dims and its crystals are gone until it is armed again.
  rearmIn(seconds) {
    this.timeToArm = seconds;
    this.mesh.userData.arm?.(0);
  }

  countDownToArm(dt) {
    if (this.timeToArm <= 0) return;
    this.timeToArm -= dt;
    if (this.timeToArm > 0) return;
    this.mesh.userData.arm?.(1);
    if (!IS_DARK) return;
    this.fx.frost.burst(new THREE.Vector3(this.x, 0.3, this.z), 6, 0.6);
    this.fx.frost.decal(this, 1.1, 1.4);
  }

  // Rime flashes under a mine and a glint rises, so that you can find it.
  pulse() {
    this.fx.frost.decal(this, 0.9, 0.9);
    this.fx.add.spawn(this.x, 0.25, this.z, 0, 0.5, 0, 0.4, 0.3, 0.05, [0.8, 0.92, 1, 0.8], [0.6, 0.8, 1, 0]);
  }

  addMist() {
    this.fx.norm.spawn(
      this.x + randomBetween(-0.4, 0.4),
      0.1,
      this.z + randomBetween(-0.4, 0.4),
      0,
      randomBetween(0.1, 0.3),
      0,
      randomBetween(0.8, 1.3),
      0.2,
      0.5,
      MIST,
      MIST_END,
    );
  }
}

// a pale iron ring set in the ground
function createPlainTrap({ x, z }) {
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.55, 0.06, 6, 20).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x9fb4be, roughness: 0.4, metalness: 0.6 }),
  );
  ring.position.set(x, 0.05, z);
  return ring;
}
