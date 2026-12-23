// The ribbon of light a frost arrow draws behind it: white in the middle, blue at the edges, thinning to its tail.
import * as THREE from 'three';
import { skipSoftShadowsUntilRemoved } from '../scene.js';

const ROWS = 20;
// Across the ribbon: each band's place, from -1 to 1, and its colour.
const BANDS = [
  { across: -1, colour: 0x000000 },
  { across: -0.48, colour: 0x165ab5 },
  { across: -0.16, colour: 0x45e9ff },
  { across: 0, colour: 0xeaffff },
  { across: 0.16, colour: 0x45e9ff },
  { across: 0.48, colour: 0x165ab5 },
  { across: 1, colour: 0x000000 },
];
const BRIGHT = { linger: 0.19, opacity: 0.92, width: 0.33 }; // seconds, and metres
const FAINT = { linger: 0.12, opacity: 0.68, width: 0.19 };

const point = new THREE.Vector3(); // used again for every row

// `side`: straight across the arrow's flight. `flight`: seconds. It lingers a little after the arrow has landed.
export function trailIceRibbon(frost, { curve, side, flight, isBright }) {
  const { linger, opacity, width } = isBright ? BRIGHT : FAINT;
  const geometry = createRibbonGeometry();
  const material = createRibbonMaterial();
  const ribbon = new THREE.Mesh(geometry, material);
  skipSoftShadowsUntilRemoved(frost.scene, ribbon);
  ribbon.frustumCulled = false;
  ribbon.visible = false;
  const life = flight + linger;
  const step = progress => {
    const elapsed = progress * life;
    const head = Math.min(1, elapsed / flight);
    const tail = Math.max(0, (elapsed - linger) / flight);
    ribbon.visible = true;
    material.opacity = opacity * Math.min(1, ((1 - progress) * life) / linger);
    layRibbon(geometry.attributes.position, { curve, side, head, tail, width });
  };
  frost._run(ribbon, life, step, [geometry, material]);
}

function createRibbonGeometry() {
  const geometry = new THREE.PlaneGeometry(1, 1, BANDS.length - 1, ROWS);
  const positions = geometry.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const colours = new THREE.BufferAttribute(new Float32Array(positions.count * 3), 3);
  const tint = new THREE.Color();
  for (let vertex = 0; vertex < positions.count; vertex++) {
    const left = 1 - Math.floor(vertex / BANDS.length) / ROWS;
    tint.setHex(BANDS[vertex % BANDS.length].colour).multiplyScalar(left * left);
    colours.setXYZ(vertex, tint.r, tint.g, tint.b);
  }
  geometry.setAttribute('color', colours);
  return geometry;
}

function createRibbonMaterial() {
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  material.forceSinglePass = true;
  return material;
}

// From `head` back to `tail`, both parts of the curve from 0 to 1.
function layRibbon(positions, { curve, side, head, tail, width }) {
  for (let row = 0; row <= ROWS; row++) {
    const share = row / ROWS;
    const rowWidth = width * (1 - share * 0.8);
    curve.getPoint(head + (tail - head) * share, point);
    for (let band = 0; band < BANDS.length; band++) {
      const offset = BANDS[band].across * rowWidth;
      positions.setXYZ(row * BANDS.length + band, point.x + side.x * offset, point.y, point.z + side.z * offset);
    }
  }
  positions.needsUpdate = true;
}
