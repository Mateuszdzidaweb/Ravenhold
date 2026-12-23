// Daylight in the cave: falling in at the mouth, and in pale shafts through cracks in the ceiling of the bigger open
// chambers, with dust drifting in them.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { randomBetween } from '../../random.js';

const SHAFT_ROOMS = ['hall', 'crossing', 'gallery', 'hub', 'pool', 'ossuary'];
const SHAFT_HEIGHT = 9; // metres
const DUST_RATE = 2.2; // motes a second

const VERTEX_SHADER = `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vToCamera;
void main() {
  vUv = uv;
  vec4 place = modelMatrix * vec4(position, 1.0);
  vNormal = normalize(mat3(modelMatrix) * normal);
  vToCamera = normalize(cameraPosition - place.xyz);
  gl_Position = projectionMatrix * viewMatrix * place;
}`;

// Brightest at the floor, fading upward and at the edges.
const FRAGMENT_SHADER = `
uniform float uTime;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vToCamera;
void main() {
  float edge = pow(abs(dot(normalize(vNormal), normalize(vToCamera))), 1.6);
  float shimmer = 0.85 + 0.15 * sin(uTime * 0.7 + vUv.x * 25.0);
  float light = edge * pow(1.0 - vUv.y, 2.6) * shimmer;
  gl_FragColor = vec4(vec3(0.55, 0.62, 0.72) * light * 0.075, 1.0);
}`;

export function addDaylight(site) {
  const { dungeon, group, lights, pools, uTime } = site;
  const { x, z } = dungeon.exit;
  pools.push({ x: x + 1, z, r: 5, col: [0.3, 0.29, 0.24], flick: 0 });
  lights.push({ x: x + 1.5, y: 3, z, colour: 0xe6ecff, brightness: 7, reach: 14, flickers: false });
  const shafts = SHAFT_ROOMS.map(site.findRoom)
    .filter(Boolean)
    .map(room => addShaft(site, room));
  if (shafts.length > 0) group.add(createShafts(shafts, uTime));
}

// Returns where it stands. All shafts are drawn together.
function addShaft({ dungeon, emitters, lights, pools }, room) {
  const x = room.x + randomBetween(-0.3, 0.3) * room.r;
  const z = room.z + randomBetween(-0.3, 0.3) * room.r;
  const radius = randomBetween(1.0, 1.4);
  pools.push({ x, z, r: radius * 1.9, col: [0.1, 0.12, 0.15], flick: 0 });
  lights.push({ x, y: 4, z, colour: 0xc4d4ff, brightness: 6, reach: 13, flickers: false });
  const pos = new THREE.Vector3(x, 0, z);
  emitters.push({ type: 'motes', zone: dungeon.key, pos, rate: DUST_RATE, r: radius });
  return { x, z, radius };
}

function createShafts(shafts, uTime) {
  const cones = shafts.map(({ x, z, radius }) => {
    const cone = new THREE.CylinderGeometry(radius * 0.45, radius, SHAFT_HEIGHT, 16, 1, true);
    return cone.translate(x, SHAFT_HEIGHT / 2, z);
  });
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: { uTime },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(mergeGeometries(cones), material);
  mesh.renderOrder = 3;
  return mesh;
}
