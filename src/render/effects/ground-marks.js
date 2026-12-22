// The marks on the ground that answer the mouse: where you clicked, whom you're fighting and whom you point at.
import * as THREE from 'three';
import { createTravelMark } from '../travel-marks.js';

const CLICK_TIME = 0.5; // seconds
const CLICK_HEIGHT = 0.04; // metres
const TARGET_SPIN = 1.5; // radians a second

export class ClickMark {
  constructor(scene) {
    this.mesh = createTravelMark();
    this.progress = 1; // 0 as you click, 1 when it's gone
    scene.add(this.mesh);
  }

  show(x, z, color) {
    this.mesh.position.set(x, CLICK_HEIGHT, z);
    this.mesh.material.color.set(color);
    this.progress = 0;
  }

  // Drops onto the spot, turning and shrinking into place, then fades.
  update(dt) {
    if (this.progress >= 1) return;
    this.progress = Math.min(1, this.progress + dt / CLICK_TIME);
    const { mesh, progress } = this;
    const remaining = 1 - progress;
    mesh.visible = progress < 1;
    mesh.material.opacity = 0.75 * (1 - THREE.MathUtils.smoothstep(progress, 0.28, 1));
    mesh.scale.setScalar(0.86 + 0.28 * remaining ** 6);
    mesh.rotation.y = 0.34 * remaining ** 5;
  }
}

// A broken ring, so that you see it turn.
export function createTargetRing(scene) {
  const shape = new THREE.RingGeometry(0.55, 0.66, 48, 1, 0, Math.PI * 1.7);
  return addRing(scene, shape, { color: 0xff3a2a, opacity: 0.85 });
}

export function turnTargetRing(ring, time) {
  ring.rotation.y = time * TARGET_SPIN;
}

export function createHoverRing(scene) {
  return addRing(scene, new THREE.RingGeometry(0.55, 0.62, 48), { color: 0xffd27a, opacity: 0.6 });
}

function addRing(scene, shape, { color, opacity }) {
  shape.rotateX(-Math.PI / 2);
  const material = new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false });
  const ring = new THREE.Mesh(shape, material);
  ring.visible = false;
  scene.add(ring);
  return ring;
}
