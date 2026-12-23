// Every bolt of lightning there is: thick, jagged and branching, each jumping into a new shape a few times before it
// fades.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { BoltRibbons } from './bolt-ribbons.js';
import { traceJaggedPath } from './jagged-path.js';

const MOST = 72;
const MOST_POINTS = 33;
const MOST_BRANCHES = 4;
const BRANCH_POINTS = 9;
const BRANCH_ROUGHNESS = 0.3;
const BRANCH_NARROWING = 0.75;
const LOWEST_BRANCH = 0.03; // metres above the ground

const branchStart = new THREE.Vector3();
const branchEnd = new THREE.Vector3();

export class BoltPool {
  constructor(scene) {
    this.ribbons = new BoltRibbons(scene);
    this.bolts = Array.from({ length: MOST }, createBolt);
  }

  // How a bolt looks, in short names as every effect gives them:
  // `w`: half its width, in metres. `life`: seconds. `rough`: how far it strays, as a share of its length.
  // `every`: seconds between shapes. `br`: how many branches. `down`: how much they lean down, for a bolt from the sky.
  // `a`: brightness.
  add(from, to, { w = 0.06, life = 0.2, rough = 0.16, every = 0.05, br = 2, down = 0, a = 1 }) {
    const bolt = this.bolts.find(each => !each.isOn) ?? this.findMostFaded();
    bolt.isOn = true;
    bolt.from.copy(from);
    bolt.to.copy(to);
    bolt.length = bolt.from.distanceTo(bolt.to);
    bolt.pointCount = choosePointCount(bolt.length);
    bolt.halfWidth = w;
    bolt.life = life;
    bolt.roughness = rough;
    bolt.shapeTime = every;
    bolt.branchCount = Math.min(MOST_BRANCHES, br);
    bolt.lean = down;
    bolt.brightness = a;
    bolt.age = 0;
    bolt.nextShape = 0;
  }

  findMostFaded() {
    return this.bolts.reduce((most, bolt) => (bolt.age / bolt.life > most.age / most.life ? bolt : most));
  }

  update(dt) {
    this.ribbons.clear();
    for (const bolt of this.bolts) {
      if (bolt.isOn) this.updateBolt(bolt, dt);
    }
    this.ribbons.send();
  }

  updateBolt(bolt, dt) {
    bolt.age += dt;
    bolt.isOn = bolt.age < bolt.life;
    if (!bolt.isOn) return;
    if (bolt.age >= bolt.nextShape) {
      shapeBolt(bolt);
      bolt.nextShape = bolt.age + bolt.shapeTime;
      bolt.flicker = randomBetween(0.7, 1);
    }
    const blink = Math.random() < 0.12 ? 0.55 : 1;
    const brightness = bolt.brightness * bolt.flicker * fade(bolt.age / bolt.life) * blink;
    this.ribbons.add(bolt.points, bolt.pointCount, bolt.halfWidth, brightness);
    for (let index = 0; index < bolt.branchCount; index++) {
      const branch = bolt.branches[index];
      this.ribbons.add(branch, BRANCH_POINTS, bolt.halfWidth * 0.6, brightness * 0.75, BRANCH_NARROWING);
    }
  }
}

function createBolt() {
  return {
    isOn: false,
    from: new THREE.Vector3(),
    to: new THREE.Vector3(),
    points: new Float32Array(MOST_POINTS * 3),
    branches: Array.from({ length: MOST_BRANCHES }, () => new Float32Array(BRANCH_POINTS * 3)),
  };
}

// More for a longer bolt. For a jagged path: a power of two, and one more.
function choosePointCount(length) {
  if (length > 5) return MOST_POINTS;
  if (length > 1.2) return 17;
  if (length > 0.4) return 9;
  return 5;
}

// Brightest as it strikes. `progress`: 0 to 1, through its life.
function fade(progress) {
  return progress < 0.15 ? 1.25 : (1 - progress) ** 0.7;
}

function shapeBolt(bolt) {
  traceJaggedPath(bolt.points, bolt.pointCount, bolt.from, bolt.to, bolt.roughness);
  for (let index = 0; index < bolt.branchCount; index++) {
    shapeBranch(bolt, bolt.branches[index]);
  }
}

// From somewhere along the bolt, on ahead and aside.
function shapeBranch({ from, to, length, lean, points, pointCount }, branch) {
  const start = Math.floor(randomBetween(0.2, 0.75) * (pointCount - 1));
  const branchLength = length * randomBetween(0.14, 0.32);
  const whole = length || 1;
  branchStart.fromArray(points, start * 3);
  branchEnd.set(
    (to.x - from.x) / whole + randomBetween(-0.9, 0.9),
    (to.y - from.y) / whole + randomBetween(-0.5, 0.5) - lean,
    (to.z - from.z) / whole + randomBetween(-0.9, 0.9),
  );
  branchEnd.normalize().multiplyScalar(branchLength).add(branchStart);
  branchEnd.y = Math.max(LOWEST_BRANCH, branchEnd.y);
  traceJaggedPath(branch, BRANCH_POINTS, branchStart, branchEnd, BRANCH_ROUGHNESS);
}
