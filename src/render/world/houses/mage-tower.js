// High fantasy's round tower, with a crystal floating over its roof.
import * as THREE from 'three';
import { boxGeo } from '../../builder.js';
import { FLOOR_HEIGHT } from './house-sizes.js';
import { placeFrom } from './wall-places.js';

const RADIUS = 2.3; // metres
const FULL_TURN = Math.PI * 2;

const ARCH_WINDOW = new THREE.ShapeGeometry(createPointedArch(0.78, 1.45), 6);
const ARCH_WINDOW_FRAME = new THREE.ShapeGeometry(createPointedArch(1.06, 1.68), 6);
const ARCH_DOOR = new THREE.ShapeGeometry(createPointedArch(1.5, 2.9), 8);
const ARCH_DOOR_FRAME = new THREE.ShapeGeometry(createPointedArch(2.0, 3.25), 8);

// Standing on the middle of its foot.
function createPointedArch(width, height) {
  const half = width / 2;
  const radius = width * 0.9;
  const shoulder = height - width * 0.75; // where the curves start
  const lean = Math.acos((radius - half) / radius);
  const shape = new THREE.Shape();
  shape.moveTo(-half, 0);
  shape.lineTo(-half, shoulder);
  shape.absarc(-half + radius, shoulder, radius, Math.PI, Math.PI - lean + 0.0001, true);
  shape.absarc(half - radius, shoulder, radius, lean, 0, true);
  shape.lineTo(half, 0);
  shape.lineTo(-half, 0);
  return shape;
}

export function addMageTower(house) {
  const { building, batch, materials } = house;
  const top = building.floors * FLOOR_HEIGHT - 3;
  batch.add(materials.stone, boxGeo(building.w + 0.3, 0.5, building.d + 0.3, 3), 0, 0.25, 0);
  addShaft(house, top);
  addWindingWindows(house);
  addBattlements(house, top);
  batch.add(materials.roof, new THREE.ConeGeometry(RADIUS * 1.15, 7, 24), 0, top + 4.0, 0);
  batch.add(materials.iron, new THREE.ConeGeometry(0.08, 1.4, 6), 0, top + 8.1, 0);
  const doorZ = RADIUS * 1.05;
  batch.addMatrix(materials.wood, ARCH_DOOR, new THREE.Matrix4().makeTranslation(0, 0.4, doorZ + 0.02));
  batch.addMatrix(materials.stone, ARCH_DOOR_FRAME, new THREE.Matrix4().makeTranslation(0, 0.3, doorZ - 0.02));
  addFloatingCrystal(house, top + 9.6);
}

function addShaft(house, top) {
  addDrum(house, { topRadius: RADIUS * 0.92, footRadius: RADIUS * 1.05, height: top, y: top / 2 });
  for (let y = 4; y < top; y += 4.5) {
    addDrum(house, { topRadius: RADIUS * 1.02, footRadius: RADIUS * 1.06, height: 0.35, y });
  }
}

function addDrum({ batch, materials }, { topRadius, footRadius, height, y }) {
  const drum = new THREE.CylinderGeometry(topRadius, footRadius, height, 24);
  const uv = drum.attributes.uv;
  for (let index = 0; index < uv.count; index++) {
    uv.setXY(index, (uv.getX(index) * topRadius * 6.28) / 3, (uv.getY(index) * height) / 3);
  }
  batch.add(materials.stone, drum, 0, y, 0);
}

// Glowing windows, one after another up a winding stair.
function addWindingWindows({ batch, materials, world }) {
  const glow = new THREE.MeshStandardMaterial({ color: 0x0a0a14, emissive: 0x9a6aff, emissiveIntensity: 1.6 });
  world.windowMats.push(glow);
  for (let step = 0; step < 9; step++) {
    const angle = step * 1.9;
    const place = new THREE.Matrix4()
      .makeRotationY(-angle + Math.PI / 2)
      .setPosition(Math.cos(angle) * RADIUS, 3 + step * 1.5, Math.sin(angle) * RADIUS);
    batch.addMatrix(glow, ARCH_WINDOW, place.clone().multiply(new THREE.Matrix4().makeScale(0.45, 0.8, 1)));
    const framePlace = placeFrom(place, 0, -0.08, -0.03).scale(new THREE.Vector3(0.5, 0.82, 1));
    batch.addMatrix(materials.stone, ARCH_WINDOW_FRAME, framePlace);
  }
}

function addBattlements(house, top) {
  const { batch, materials } = house;
  for (let corbel = 0; corbel < 12; corbel++) {
    const angle = (corbel / 12) * FULL_TURN;
    const x = Math.cos(angle) * RADIUS * 1.15;
    const z = Math.sin(angle) * RADIUS * 1.15;
    batch.add(materials.stone, new THREE.ConeGeometry(0.22, 0.7, 4), x, top - 0.4, z, Math.PI, -angle);
  }
  addDrum(house, { topRadius: RADIUS * 1.3, footRadius: RADIUS * 1.25, height: 0.5, y: top + 0.2 });
  for (let block = 0; block < 14; block++) {
    const angle = (block / 14) * FULL_TURN;
    const x = Math.cos(angle) * RADIUS * 1.25;
    const z = Math.sin(angle) * RADIUS * 1.25;
    batch.add(materials.stone, boxGeo(0.5, 0.6, 0.35, 3), x, top + 0.75, z, 0, -angle);
  }
}

// Turned and bobbed by the game (world.spin, src/game/world-motion.js), with two rings round it.
function addFloatingCrystal({ group, world }, y) {
  const crystal = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.9, 0),
    new THREE.MeshStandardMaterial({
      color: 0x2a1a5a,
      emissive: 0xa07aff,
      emissiveIntensity: 2.2,
      roughness: 0.1,
      metalness: 0.3,
      flatShading: true,
    }),
  );
  crystal.scale.set(0.7, 1.4, 0.7);
  crystal.position.set(0, y, 0);
  group.add(crystal);
  world.spin.push({ obj: crystal, speed: 0.8, bob: 0.3, y });
  for (const { radius, speed, tilt } of [
    { radius: 1.6, speed: 0.6, tilt: 0.3 },
    { radius: 2.1, speed: -0.4, tilt: -0.25 },
  ]) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(radius, 0.035, 6, 48),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(0xb08aff).multiplyScalar(2) }),
    );
    ring.position.copy(crystal.position);
    ring.rotation.x = Math.PI / 2 + tilt;
    group.add(ring);
    world.spin.push({ obj: ring, speed, axis: 'z' });
  }
  const light = new THREE.PointLight(0xa07aff, 18, 26, 1.6);
  light.position.copy(crystal.position);
  group.add(light);
}
