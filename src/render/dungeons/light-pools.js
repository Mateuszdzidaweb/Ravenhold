// Pools of light on a dungeon's floor, under its torches, braziers and crystals: all in one mesh, and those of fires
// flicker in the shader.
import * as THREE from 'three';

const HEIGHT = 0.045; // metres above the floor
const CORNERS = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 1],
];

const VERTEX_SHADER = `
attribute vec3 aCol;
attribute vec2 aFl;
varying vec2 vUv;
varying vec3 vCol;
varying vec2 vFl;
void main() {
  vUv = uv;
  vCol = aCol;
  vFl = aFl;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const FRAGMENT_SHADER = `
uniform float uTime;
varying vec2 vUv;
varying vec3 vCol;
varying vec2 vFl;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float a = pow(max(0.0, 1.0 - d), 2.0);
  float f = 1.0 - vFl.x * (0.18 * sin(uTime * 9.0 + vFl.y * 17.0) * sin(uTime * 5.3 + vFl.y * 3.0)
    + 0.08 * sin(uTime * 23.0 + vFl.y * 7.0));
  if (a < 0.003) discard;
  gl_FragColor = vec4(vCol * a * f, 1.0);
}`;

// Each pool: { x, z, r: its radius, col: [red, green, blue] (linear, may be above 1), flick: 1 if it flickers, or 0 }.
export function createLightPools(pools, time) {
  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms: { uTime: time },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(createShape(pools), material);
  mesh.renderOrder = 2;
  return mesh;
}

// A square for each pool.
function createShape(pools) {
  const positions = [];
  const uvs = [];
  const colours = [];
  const flickers = [];
  const indices = [];
  pools.forEach(({ x, z, r: radius, col: colour, flick }, index) => {
    for (const [u, v] of CORNERS) {
      positions.push(x + (u - 0.5) * 2 * radius, HEIGHT, z + (v - 0.5) * 2 * radius);
      uvs.push(u, v);
      colours.push(...colour);
      flickers.push(flick, index * 0.37); // so that no two flicker together
    }
    const first = index * CORNERS.length;
    indices.push(first, first + 2, first + 1, first, first + 3, first + 2);
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  shape.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  shape.setAttribute('aCol', new THREE.Float32BufferAttribute(colours, 3));
  shape.setAttribute('aFl', new THREE.Float32BufferAttribute(flickers, 2));
  shape.setIndex(indices);
  return shape;
}
