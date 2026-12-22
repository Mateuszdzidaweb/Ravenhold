// Particles: soft round points on the graphics card (fire, smoke, sparks, blood). A pool holds a fixed number of them
// in flat arrays and draws them all at once, so a fight full of them costs one draw call.
import * as THREE from 'three';

const FADE_IN = 0.1; // the part of its life a particle takes to appear

// One setting for every pool: 1 when things look smaller further away, 0 for a flat (isometric) camera.
const hasPerspective = { value: 0 };

const VERTEX_SHADER = `
attribute float aSize; attribute vec4 aColor; varying vec4 vColor; uniform float uScale; uniform float uPersp;
void main(){ vColor = aColor; vec4 mv = modelViewMatrix * vec4(position,1.0); gl_Position = projectionMatrix * mv;
  float dz = -mv.z, sz = aSize * uScale * (uPersp > 0.5 ? 1.0 / max(0.1, dz) : 1.0);
  // particles drifting up into the lens (chimney smoke vs. the close camera) would become screen-sized
  if (uPersp > 0.5) { vColor.a *= smoothstep(3.0, 7.0, dz); if (dz < 3.0) sz = 0.0; }
  gl_PointSize = min(sz, 320.0); }`;

const FRAGMENT_SHADER = `
varying vec4 vColor; uniform sampler2D uTex;
void main(){ float a = texture2D(uTex, gl_PointCoord).a; if (vColor.a * a < 0.004) discard;
  gl_FragColor = vec4(vColor.rgb, vColor.a * a); }`;

export function setParticlePerspective(isOn) {
  hasPerspective.value = isOn ? 1 : 0;
}

// A three.js colour as `spawn` takes it.
export function toParticleColor({ r, g, b }, opacity) {
  return [r, g, b, opacity];
}

export class ParticlePool {
  // scale: a shared uniform, the pixels one metre takes
  constructor(max, blending, texture, scale) {
    this.max = max;
    this.count = 0;
    this.createState();
    this.points = this.createPoints(blending, texture, scale);
  }

  // What each particle is doing. Those in use are always the first `count`.
  createState() {
    const { max } = this;
    this.positions = new Float32Array(max * 3);
    this.velocities = new Float32Array(max * 3);
    this.startColors = new Float32Array(max * 4);
    this.endColors = new Float32Array(max * 4);
    this.ages = new Float32Array(max); // seconds
    this.lifetimes = new Float32Array(max); // seconds
    this.startSizes = new Float32Array(max);
    this.endSizes = new Float32Array(max);
    this.gravities = new Float32Array(max);
    this.drags = new Float32Array(max);
    this.vectors = [this.positions, this.velocities];
    this.colors = [this.startColors, this.endColors];
    this.numbers = [this.ages, this.lifetimes, this.startSizes, this.endSizes, this.gravities, this.drags];
  }

  createPoints(blending, texture, scale) {
    this.drawnPositions = changingAttribute(this.max, 3);
    this.drawnColors = changingAttribute(this.max, 4);
    this.drawnSizes = changingAttribute(this.max, 1);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', this.drawnPositions);
    geometry.setAttribute('aColor', this.drawnColors);
    geometry.setAttribute('aSize', this.drawnSizes);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      blending,
      uniforms: { uScale: scale, uPersp: hasPerspective, uTex: { value: texture } },
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = 5;
    return points;
  }

  // Colours are [red, green, blue, opacity]. A full pool drops the new particle. Called hundreds of times in a busy
  // frame, so it takes plain numbers rather than an object.
  spawn(x, y, z, vx, vy, vz, lifetime, startSize, endSize, startColor, endColor, gravity = 0, drag = 0) {
    if (this.count >= this.max) return;
    const index = this.count++;
    const at = index * 3;
    this.positions[at] = x;
    this.positions[at + 1] = y;
    this.positions[at + 2] = z;
    this.velocities[at] = vx;
    this.velocities[at + 1] = vy;
    this.velocities[at + 2] = vz;
    this.startColors.set(startColor, index * 4);
    this.endColors.set(endColor, index * 4);
    this.ages[index] = 0;
    this.lifetimes[index] = lifetime;
    this.startSizes[index] = startSize;
    this.endSizes[index] = endSize;
    this.gravities[index] = gravity;
    this.drags[index] = drag;
  }

  update(dt) {
    let index = 0;
    while (index < this.count) {
      this.ages[index] += dt;
      if (this.ages[index] >= this.lifetimes[index]) {
        this.remove(index); // another one takes its place, so look here again
      } else {
        this.move(index, dt);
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
    for (const values of this.colors) values.copyWithin(index * 4, last * 4, last * 4 + 4);
    for (const values of this.numbers) values[index] = values[last];
  }

  move(index, dt) {
    const { positions, velocities } = this;
    const x = index * 3;
    const y = x + 1;
    const z = x + 2;
    const kept = Math.max(0, 1 - this.drags[index] * dt);
    velocities[x] *= kept;
    velocities[y] = velocities[y] * kept - this.gravities[index] * dt;
    velocities[z] *= kept;
    positions[x] += velocities[x] * dt;
    positions[y] += velocities[y] * dt;
    positions[z] += velocities[z] * dt;
  }

  // Hands the graphics card each particle's place, colour and size as they are now.
  draw() {
    const { count, positions, startColors, endColors, startSizes, endSizes } = this;
    const drawnPositions = this.drawnPositions.array;
    const drawnColors = this.drawnColors.array;
    const drawnSizes = this.drawnSizes.array;
    for (let index = 0; index < count; index++) {
      const progress = this.ages[index] / this.lifetimes[index];
      const at = index * 3;
      drawnPositions[at] = positions[at];
      drawnPositions[at + 1] = positions[at + 1];
      drawnPositions[at + 2] = positions[at + 2];
      const color = index * 4;
      for (let channel = color; channel < color + 4; channel++) {
        drawnColors[channel] = startColors[channel] + (endColors[channel] - startColors[channel]) * progress;
      }
      if (progress < FADE_IN) drawnColors[color + 3] *= progress / FADE_IN;
      drawnSizes[index] = startSizes[index] + (endSizes[index] - startSizes[index]) * progress;
    }
    this.points.geometry.setDrawRange(0, count);
    this.drawnPositions.needsUpdate = true;
    this.drawnColors.needsUpdate = true;
    this.drawnSizes.needsUpdate = true;
  }
}

function changingAttribute(max, itemSize) {
  return new THREE.BufferAttribute(new Float32Array(max * itemSize), itemSize).setUsage(THREE.DynamicDrawUsage);
}
