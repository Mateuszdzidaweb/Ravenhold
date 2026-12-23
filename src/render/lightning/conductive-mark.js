// Conductive Mark: a rune turning over the marked enemy, all of them in one draw call, and arcs crawling over it.
// `body`: see places.js.
import * as THREE from 'three';
import { paintOnce } from '../effects/paint-once.js';
import { randomBetween } from '../random.js';
import { skipSoftShadows } from '../scene.js';
import { crawlRound, CRAWLING } from './crawling-arcs.js';
import { GLOW } from './glow.js';
import { halfWidthOf, heightOf, placeRound } from './places.js';

const TAU = Math.PI * 2;
const MOST_RUNES = 32;
const ABOVE_HEAD = 0.35; // metres
const SIZE = 128; // pixels, of the picture
const MIDDLE = SIZE / 2;
const TICKS = 12;

const matrix = new THREE.Matrix4();
const scale = new THREE.Vector3();
const start = new THREE.Vector3();
const end = new THREE.Vector3();

const getRunePicture = paintOnce(SIZE, context => {
  context.strokeStyle = 'rgba(255,255,255,0.95)';
  context.lineCap = 'round';
  context.lineJoin = 'round';
  drawCircle(context, 54, 3);
  drawCircle(context, 46, 1.5);
  for (let index = 0; index < TICKS; index++) {
    drawTick(context, (index / TICKS) * TAU, index % 3 === 0);
  }
  drawBolt(context);
});

export class MarkRunes {
  constructor(scene) {
    const picture = getRunePicture();
    picture.anisotropy = 4;
    const material = new THREE.MeshBasicMaterial({
      map: picture,
      color: GLOW.clone().multiplyScalar(1.5),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, MOST_RUNES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.shown = 0; // since the last frame
    scene.add(this.mesh);
    skipSoftShadows(scene, [this.mesh]);
  }

  // One rune, for this frame only.
  show({ x, z }, height, time) {
    if (this.shown >= MOST_RUNES) return;
    const index = this.shown++;
    const size = 0.85 + 0.08 * Math.sin(time * 6 + index);
    matrix.makeRotationY(time * 1.4 + index);
    matrix.scale(scale.set(size, 1, size));
    matrix.setPosition(x, height, z);
    this.mesh.setMatrixAt(index, matrix);
  }

  // Draws those shown since the last time.
  update() {
    this.mesh.count = this.shown;
    if (this.shown > 0) this.mesh.instanceMatrix.needsUpdate = true;
    this.shown = 0;
  }
}

// Called each frame the mark is on.
export function crackleWithMark(light, place, body, dt) {
  const height = heightOf(body);
  light.markRunes.show(place, height + ABOVE_HEAD, light.uTime.value);
  if (Math.random() >= dt * 3) return;
  const radius = halfWidthOf(body);
  crawlRound(light, place, { radius, height: [0.3, height * 0.9], turn: [0.8, 2.2], climb: 0.4 }, CRAWLING);
}

// The moment it takes: arcs pouring down from where the rune sits.
export function burstIntoMark(light, { x, z }, body) {
  const height = heightOf(body) + ABOVE_HEAD;
  const radius = halfWidthOf(body) + 0.2;
  start.set(x, height, z);
  for (let index = 0; index < 6; index++) {
    const angle = (index / 6) * TAU + randomBetween(-0.3, 0.3);
    placeRound(end, start, angle, radius, randomBetween(0.2, height * 0.6));
    const flash = index === 0 ? 16 : 0;
    light.bolt(start, end, { w: 0.025, life: randomBetween(0.12, 0.2), br: 1, rough: 0.2, flash });
  }
  light.glow(x, z, 1.8, 0.35, 0.8);
}

function drawCircle(context, radius, lineWidth) {
  context.lineWidth = lineWidth;
  context.beginPath();
  context.arc(MIDDLE, MIDDLE, radius, 0, TAU);
  context.stroke();
}

function drawTick(context, angle, isLong) {
  const x = Math.cos(angle);
  const y = Math.sin(angle);
  const outer = isLong ? 54 : 50;
  context.lineWidth = isLong ? 3 : 1.5;
  context.beginPath();
  context.moveTo(MIDDLE + x * 46, MIDDLE + y * 46);
  context.lineTo(MIDDLE + x * outer, MIDDLE + y * outer);
  context.stroke();
}

function drawBolt(context) {
  context.lineWidth = 6;
  context.beginPath();
  context.moveTo(MIDDLE + 8, MIDDLE - 34);
  context.lineTo(MIDDLE - 12, MIDDLE + 2);
  context.lineTo(MIDDLE + 6, MIDDLE + 2);
  context.lineTo(MIDDLE - 8, MIDDLE + 34);
  context.stroke();
}
