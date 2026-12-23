// The heroes' cape: a strip of cloth that swings with speed, lean and the legs.
import * as THREE from 'three';
import { clamp01, lerp } from '../easing.js';
import { addPiece, createCylinder, createJoint } from './shapes.js';

const COLUMNS = 6;
const ROWS = 10;
const TOP_WIDTH = 0.3; // metres
const BOTTOM_WIDTH = 0.5;
const SPRING = 30;
const DAMPING = 7;
const FULL_SPEED = 5.5; // metres per second

export function createCape(torso, look, materials) {
  const geometry = createCloth();
  const positions = geometry.attributes.position.array;
  const cloth = new THREE.Mesh(geometry, materials.cape);
  cloth.castShadow = true;
  cloth.receiveShadow = true;
  cloth.frustumCulled = false;
  createJoint(torso, 0, 0.555, -0.1).add(cloth);
  const clasp = { at: [0, 0.555, -0.085], turn: [0, 0, Math.PI / 2] };
  addPiece(torso, createCylinder(0.018, 0.018, 0.3, 6), materials.trim, clasp);

  const rowLength = (look.short ? 0.86 : 0.98) / (ROWS - 1);
  let swing = 0.1; // radians, away from the back
  let swingSpeed = 0;

  function updateSwing(dt, speed, isAirborne) {
    const target = 0.08 + clamp01(speed / FULL_SPEED) * 0.85 + (isAirborne ? 0.6 : 0);
    swingSpeed += ((target - swing) * SPRING - swingSpeed * DAMPING) * dt;
    swing += swingSpeed * dt;
  }

  // `lean`: how far the body leans forward. `legBack`: how far the rear leg is behind, which pushes the cloth out.
  function getRowAngle(row, { time, speed, lean, legBack }) {
    const down = row / (ROWS - 1);
    const flutter = Math.sin(time * 6.5 + row * 0.9) * (0.02 + speed * 0.012) * down;
    const angle = 0.06 + swing * Math.pow(down, 1.25) + flutter - lean * Math.min(1, down * 3);
    return Math.max(angle, legBack * 0.55 * down + 0.05 * down);
  }

  function placeRow(row, y, z, { time, speed }) {
    const down = row / (ROWS - 1);
    const width = lerp(TOP_WIDTH, BOTTOM_WIDTH, down);
    for (let column = 0; column < COLUMNS; column++) {
      const across = column / (COLUMNS - 1) - 0.5;
      const curve = (1 - (across * 2) ** 2) * 0.035 * (0.4 + down);
      const ripple = Math.sin(time * 4 + column + row) * 0.006 * down * (1 + speed * 0.3);
      const index = (row * COLUMNS + column) * 3;
      positions[index] = across * width;
      positions[index + 1] = y;
      positions[index + 2] = z - curve + ripple;
    }
  }

  return {
    // `motion`: { time, speed, lean, legBack, isAirborne }
    update(dt, motion) {
      updateSwing(dt, motion.speed, motion.isAirborne);
      let y = 0;
      let z = 0;
      for (let row = 0; row < ROWS; row++) {
        if (row > 0) {
          const angle = getRowAngle(row, motion);
          y -= Math.cos(angle) * rowLength;
          z -= Math.sin(angle) * rowLength;
        }
        placeRow(row, y, z, motion);
      }
      geometry.attributes.position.needsUpdate = true;
      geometry.computeVertexNormals();
    },
  };
}

function createCloth() {
  const uvs = [];
  const triangles = [];
  for (let row = 0; row < ROWS; row++) {
    for (let column = 0; column < COLUMNS; column++) {
      uvs.push(column / (COLUMNS - 1), 1 - row / (ROWS - 1));
      if (row === ROWS - 1 || column === COLUMNS - 1) continue;
      const corner = row * COLUMNS + column;
      const below = corner + COLUMNS;
      triangles.push(corner, below, corner + 1, corner + 1, below, below + 1);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COLUMNS * ROWS * 3), 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uvs), 2));
  geometry.setIndex(triangles);
  return geometry;
}
