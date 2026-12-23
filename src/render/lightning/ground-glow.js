// The light a strike throws on the ground: soft discs that spread as they fade, all in one draw call.
import * as THREE from 'three';
import { skipSoftShadows } from '../scene.js';
import { GLOW } from './glow.js';

const MOST = 24;
const HEIGHT = 0.05; // metres

const matrix = new THREE.Matrix4();
const color = new THREE.Color();

export class GroundGlows {
  // `picture`: a soft round spot.
  constructor(scene, picture) {
    this.glows = [];
    const material = new THREE.MeshBasicMaterial({
      map: picture,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, MOST);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, new THREE.Color()); // makes room for the colours
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    scene.add(this.mesh);
    skipSoftShadows(scene, [this.mesh]);
  }

  // `size`: metres across. `life`: seconds. The oldest makes way.
  add({ x, z, size, life, brightness }) {
    if (this.glows.length >= MOST) this.glows.shift();
    this.glows.push({ x, z, size, life, brightness, age: 0 });
  }

  // Backwards, as faded ones are taken out on the way.
  update(dt) {
    const { mesh, glows } = this;
    mesh.count = 0;
    for (let index = glows.length - 1; index >= 0; index--) {
      const glow = glows[index];
      glow.age += dt;
      if (glow.age >= glow.life) glows.splice(index, 1);
      else this.draw(glow);
    }
    if (mesh.count === 0) return;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.needsUpdate = true;
  }

  draw({ x, z, size, life, brightness, age }) {
    const { mesh } = this;
    const progress = age / life;
    const width = size * (0.8 + 0.4 * progress);
    matrix.makeScale(width, 1, width).setPosition(x, HEIGHT, z);
    mesh.setMatrixAt(mesh.count, matrix);
    mesh.setColorAt(mesh.count, color.copy(GLOW).multiplyScalar(brightness * 0.75 * (1 - progress) ** 2));
    mesh.count++;
  }
}
