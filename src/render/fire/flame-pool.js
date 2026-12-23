// Every flame on screen: each lives under a second or two, and all are drawn together, in one draw call.
import * as THREE from 'three';
import { skipSoftShadows } from '../scene.js';
import { FLAME_FRAGMENT_SHADER, FLAME_VERTEX_SHADER } from './flame-shader.js';

const MOST = 700; // flames at once; a big fight with a meteor stays well under
const HOT_AIR = 0.6; // metres a second faster upward, each second
const CARD = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);

export class FlamePool {
  // `time`: a uniform, in seconds.
  constructor(scene, time) {
    this.count = 0;
    this.positions = new Float32Array(MOST * 3);
    this.velocities = new Float32Array(MOST * 3);
    this.sizes = new Float32Array(MOST * 3); // width, height and heat
    this.ages = new Float32Array(MOST); // seconds
    this.lifetimes = new Float32Array(MOST); // seconds
    this.seeds = new Float32Array(MOST);
    this.vectors = [this.positions, this.velocities, this.sizes];
    this.numbers = [this.ages, this.lifetimes, this.seeds];
    this.right = new THREE.Vector3(1, 0, 0); // the camera's, on the level
    this.seen = new THREE.Vector3();
    this.mesh = this.createMesh(time);
    scene.add(this.mesh);
    skipSoftShadows(scene, [this.mesh]);
  }

  createMesh(time) {
    this.drawnPositions = createChanging(3);
    this.drawnSizes = createChanging(3);
    this.drawnAges = createChanging(2);
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = CARD.index;
    geometry.setAttribute('position', CARD.attributes.position);
    geometry.setAttribute('uv', CARD.attributes.uv);
    geometry.setAttribute('iPos', this.drawnPositions);
    geometry.setAttribute('iSize', this.drawnSizes);
    geometry.setAttribute('iAge', this.drawnAges);
    geometry.instanceCount = 0;
    const material = new THREE.ShaderMaterial({
      vertexShader: FLAME_VERTEX_SHADER,
      fragmentShader: FLAME_FRAGMENT_SHADER,
      uniforms: { uRight: { value: this.right }, uTime: time },
      transparent: true,
      depthWrite: false,
      premultipliedAlpha: true,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 6;
    return mesh;
  }

  // One flame, its foot at (x, y, z). Heat, 0 to 1, makes it whiter. A full pool drops it. Called hundreds of times in
  // a busy frame, so it takes plain numbers rather than an object.
  spawn(x, y, z, width, height, lifetime, vx = 0, vy = 0, vz = 0, heat = 0) {
    if (this.count >= MOST) return;
    const index = this.count++;
    const at = index * 3;
    this.positions[at] = x;
    this.positions[at + 1] = y;
    this.positions[at + 2] = z;
    this.velocities[at] = vx;
    this.velocities[at + 1] = vy;
    this.velocities[at + 2] = vz;
    this.sizes[at] = width;
    this.sizes[at + 1] = height;
    this.sizes[at + 2] = heat;
    this.ages[index] = 0;
    this.lifetimes[index] = lifetime;
    this.seeds[index] = Math.random();
  }

  // The cards stand upright, turned to the camera.
  faceCamera(camera) {
    this.seen.setFromMatrixColumn(camera.matrixWorld, 0).setY(0);
    if (this.seen.lengthSq() > 1e-6) this.right.copy(this.seen.normalize());
  }

  update(dt) {
    let index = 0;
    while (index < this.count) {
      this.ages[index] += dt;
      if (this.ages[index] >= this.lifetimes[index]) {
        this.remove(index); // another one takes its place, so look here again
      } else {
        this.move(index * 3, dt);
        index++;
      }
    }
    this.draw();
  }

  // The last one moves into the gap.
  remove(index) {
    const last = --this.count;
    if (index === last) return;
    for (const values of this.vectors) values.copyWithin(index * 3, last * 3, last * 3 + 3);
    for (const values of this.numbers) values[index] = values[last];
  }

  move(at, dt) {
    const { positions, velocities } = this;
    velocities[at + 1] += HOT_AIR * dt;
    positions[at] += velocities[at] * dt;
    positions[at + 1] += velocities[at + 1] * dt;
    positions[at + 2] += velocities[at + 2] * dt;
  }

  // Hands the graphics card the flames there are.
  draw() {
    const { count, mesh, drawnPositions, drawnSizes, drawnAges } = this;
    mesh.geometry.instanceCount = count;
    mesh.visible = count > 0;
    if (count === 0) return;
    drawnPositions.array.set(this.positions.subarray(0, count * 3));
    drawnSizes.array.set(this.sizes.subarray(0, count * 3));
    for (let index = 0; index < count; index++) {
      drawnAges.array[index * 2] = this.ages[index] / this.lifetimes[index];
      drawnAges.array[index * 2 + 1] = this.seeds[index];
    }
    sendFirst(drawnPositions, count);
    sendFirst(drawnSizes, count);
    sendFirst(drawnAges, count);
  }
}

function createChanging(itemSize) {
  const attribute = new THREE.InstancedBufferAttribute(new Float32Array(MOST * itemSize), itemSize);
  return attribute.setUsage(THREE.DynamicDrawUsage);
}

function sendFirst(attribute, count) {
  attribute.addUpdateRange(0, count * attribute.itemSize);
  attribute.needsUpdate = true;
}
