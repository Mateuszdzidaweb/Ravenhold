// The graveyard's ground mist: three sheets of drifting haze just above the ground, soft at the edges, in one mesh.
import * as THREE from 'three';
import { createSequence } from '../../random.js';

const SQUARES = 10; // along each side of a sheet
const TILE = 9; // metres to one repeat of the haze

// The higher, the smaller and thinner.
const SHEETS = [
  { y: 0.25, scale: 1 },
  { y: 0.5, scale: 0.85 },
  { y: 0.8, scale: 0.7 },
];

const HAZE_SIZE = 128; // pixels

export function addMist({ world, time }, mist) {
  const mesh = new THREE.Mesh(createSheets(mist), createMistMaterial(time));
  mesh.renderOrder = 3;
  world.town.add(mesh);
  world.noAO.push(mesh); // the ambient occlusion pass drew it solid black
}

function createSheets(mist) {
  const shapes = { positions: [], colours: [], uvs: [], indices: [] };
  for (const sheet of SHEETS) {
    addSheet(shapes, mist, sheet);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(shapes.positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(shapes.colours, 4));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(shapes.uvs, 2));
  geometry.setIndex(shapes.indices);
  return geometry;
}

function addSheet({ positions, colours, uvs, indices }, mist, { y, scale }) {
  const first = positions.length / 3;
  const rowLength = SQUARES + 1;
  for (let row = 0; row <= SQUARES; row++) {
    for (let column = 0; column <= SQUARES; column++) {
      const across = column / SQUARES - 0.5;
      const along = row / SQUARES - 0.5;
      const x = mist.x + across * mist.w * scale;
      const z = mist.z + along * mist.d * scale;
      const fromMiddle = Math.max(Math.abs(across), Math.abs(along)) * 2;
      const softness = Math.max(0, 1 - Math.pow(fromMiddle, 2.5));
      positions.push(x, y, z);
      uvs.push(x / TILE + y, z / TILE);
      colours.push(1, 1, 1, softness * (1.15 - y));
    }
  }
  for (let row = 0; row < SQUARES; row++) {
    for (let column = 0; column < SQUARES; column++) {
      const corner = first + row * rowLength + column;
      const below = corner + rowLength;
      indices.push(corner, below, corner + 1, corner + 1, below, below + 1);
    }
  }
}

// Soft round puffs; those over an edge come in again at the other, so the picture repeats without a seam.
function paintHaze() {
  const canvas = document.createElement('canvas');
  canvas.width = HAZE_SIZE;
  canvas.height = HAZE_SIZE;
  const context = canvas.getContext('2d');
  const random = createSequence(41);
  const copies = [
    [0, 0],
    [HAZE_SIZE, 0],
    [-HAZE_SIZE, 0],
    [0, HAZE_SIZE],
    [0, -HAZE_SIZE],
  ];
  for (let puff = 0; puff < 60; puff++) {
    const x = random() * HAZE_SIZE;
    const y = random() * HAZE_SIZE;
    const radius = 10 + random() * 26;
    for (const [shiftX, shiftY] of copies) {
      paintPuff(context, x + shiftX, y + shiftY, radius);
    }
  }
  return canvas;
}

function paintPuff(context, x, y, radius) {
  const puff = context.createRadialGradient(x, y, 0, x, y, radius);
  puff.addColorStop(0, 'rgba(255,255,255,0.22)');
  puff.addColorStop(1, 'rgba(255,255,255,0)');
  context.fillStyle = puff;
  context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

// Two layers of the haze drifting over each other.
const DRIFT = `
vec4 slowHaze = texture2D(map, vMapUv + vec2(uTime * 0.012, uTime * 0.004));
vec4 fineHaze = texture2D(map, vMapUv * 1.7 - vec2(uTime * 0.007, -uTime * 0.009));
diffuseColor.a *= clamp((slowHaze.a + fineHaze.a) * 1.6, 0.0, 1.0);`;

function createMistMaterial(time) {
  const haze = new THREE.CanvasTexture(paintHaze());
  haze.wrapS = THREE.RepeatWrapping;
  haze.wrapT = THREE.RepeatWrapping;
  const material = new THREE.MeshBasicMaterial({
    map: haze,
    color: 0x7e878c,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    opacity: 0.3,
  });
  material.onBeforeCompile = shader => {
    shader.uniforms.uTime = time;
    const fragment = shader.fragmentShader.replace('#include <map_fragment>', DRIFT);
    shader.fragmentShader = `uniform float uTime;\n${fragment}`;
  };
  material.customProgramCacheKey = () => 'mist';
  return material;
}
