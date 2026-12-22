// A Singularity gem's Ball Lightning drags enemies in: violet motes and streaks stream to the ball from as far as it
// reaches, and in the Dark theme a tilted ring turns round it.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { randomBetween } from '../../random.js';

const FULL_TURN = 6.28; // radians
const START = 0.5; // seconds, once the ball has left the hands
const MOTE_TIME = 0.5; // seconds from the edge to the ball
const STREAK_GAP = 0.3; // seconds
const HALO_SHAPE = new THREE.RingGeometry(0.7, 1, 32);
const HALO_OPACITY = 0.45;
const MOTE = [0.7, 0.6, 1, 0.9];
const MOTE_END = [0.45, 0.3, 0.9, 0];

export class SingularityPull {
  constructor(ball, reach) {
    this.ball = ball;
    this.reach = reach; // metres
    if (THEME.id === 'dark') this.halo = this.addHalo();
  }

  update(dt) {
    const { ball } = this;
    if (ball.age <= START) return;
    for (let count = 0; count < 2; count++) this.addMote();
    if (ball.isTimeFor('streak', STREAK_GAP, dt)) this.addStreak();
    if (this.halo) this.turnHalo();
  }

  end() {
    if (!this.halo) return;
    this.ball.fx.scene.remove(this.halo);
    this.halo.material.dispose();
  }

  addHalo() {
    const { fx, x, z, mesh } = this.ball;
    const material = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x7a5cff).multiplyScalar(1.6),
      transparent: true,
      opacity: HALO_OPACITY,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(HALO_SHAPE, material);
    halo.scale.setScalar(0.9);
    halo.position.set(x, mesh.position.y, z);
    fx.scene.add(halo);
    return halo;
  }

  turnHalo() {
    const { halo, ball } = this;
    halo.position.set(ball.x, ball.mesh.position.y, ball.z);
    halo.rotation.set(1.1 + 0.3 * Math.sin(ball.age * 2.1), ball.age * 2.4, 0);
    halo.scale.setScalar(0.8 + 0.12 * Math.sin(ball.age * 7));
    halo.material.opacity = HALO_OPACITY * Math.min(1, (ball.duration - ball.age) * 3);
  }

  // Curving a little on its way in.
  addMote() {
    const { fx, x, z, mesh } = this.ball;
    const angle = Math.random() * FULL_TURN;
    const distance = this.reach * randomBetween(0.75, 1.05);
    const speed = distance / MOTE_TIME;
    const directionX = Math.cos(angle);
    const directionZ = Math.sin(angle);
    const y = randomBetween(0.2, 1.8);
    fx.add.spawn(
      x + directionX * distance,
      y,
      z + directionZ * distance,
      -directionX * speed - directionZ * 1.2,
      (mesh.position.y - y) / MOTE_TIME,
      -directionZ * speed + directionX * 1.2,
      MOTE_TIME,
      randomBetween(0.08, 0.14),
      0.03,
      MOTE,
      MOTE_END,
    );
  }

  addStreak() {
    const { fx, x, z, mesh } = this.ball;
    const angle = Math.random() * FULL_TURN;
    const distance = this.reach * (0.7 + Math.random() * 0.3);
    const height = 0.5 + Math.random() * 0.8;
    const from = new THREE.Vector3(x + Math.cos(angle) * distance, height, z + Math.sin(angle) * distance);
    fx.streak(from, new THREE.Vector3(x, mesh.position.y, z), 0xb0a0ff, false);
  }
}
