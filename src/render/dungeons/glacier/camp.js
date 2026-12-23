// The Ice Gate: the last camp before the ice, a tent, crates and a barrel round a campfire. Its fire is the glacier's
// one real light (PERFORMANCE.md).
import * as THREE from 'three';
import { propInstance } from '../../models.js';

const BRIGHTNESS = 8;

// From the middle of the Ice Gate, in metres.
const FIRE = { x: -1, z: 3.6 };
const PROPS = [
  { type: 'campfire', ...FIRE, turn: 0.4 },
  { type: 'tent', x: -4.2, z: 4.4, turn: 0.5, scale: 0.9 },
  { type: 'crate', x: 2.4, z: 4.6, turn: 0.3 },
  { type: 'crate', x: 3.1, z: 3.8, turn: 1.1, scale: 0.8 },
  { type: 'barrel', x: -5.2, z: 1.8, turn: 0 },
];

// Returns what makes the fire's light flicker, given the seconds since it was lit.
export function addCamp({ dungeon, group, findPlace, emitters, pools }) {
  const gate = findPlace('gate');
  if (!gate) return () => {};
  for (const prop of PROPS) {
    addProp(group, gate, prop);
  }
  const x = gate.x + FIRE.x;
  const z = gate.z + FIRE.z;
  emitters.push(
    { type: 'fire', zone: dungeon.key, pos: new THREE.Vector3(x, 0.35, z), rate: 22, scale: 0.6 },
    { type: 'ember', zone: dungeon.key, pos: new THREE.Vector3(x, 0.6, z), rate: 2 },
  );
  pools.push({ x, z, r: 4.5, col: [0.32, 0.15, 0.05], flick: 1 });
  const light = new THREE.PointLight(0xff9548, BRIGHTNESS, 11, 1.8);
  light.position.set(x, 1.2, z);
  group.add(light);
  return time => {
    light.intensity = BRIGHTNESS * getFlicker(time);
  };
}

function addProp(group, gate, { type, x, z, turn, scale = 1 }) {
  const prop = propInstance(type, gate.x + x, gate.z + z, turn, scale);
  if (!prop) return;
  prop.traverse(part => {
    if (!part.isMesh) return;
    part.castShadow = true;
    part.receiveShadow = true;
  });
  group.add(prop);
}

function getFlicker(time) {
  return 1 - 0.13 * Math.sin(time * 9) * Math.sin(time * 5.3) - 0.06 * Math.sin(time * 23);
}
