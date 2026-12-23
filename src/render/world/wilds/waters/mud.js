// The mud: a band from under the water's edge out past the shore, wet and dark at the water, fading into the grass.
import * as THREE from 'three';
import { createFlatSheet } from './flat-sheet.js';
import { FULL_TURN, getLakeKind, getLakePoint, listBanks, RIM_POINTS, STREAM } from './shores.js';

const LEVEL = 0.02; // metres above the ground
const TILE = 2.6; // metres to one repeat of the mud's picture

// Round a lake, from the inside out: share of the way to the rim, then how much of the mud's width past it.
const LAKE_BANDS = [
  { share: 0.9, out: 0, opacity: 1, brightness: 0.5 },
  { share: 1, out: 0, opacity: 1, brightness: 0.55 },
  { share: 1, out: 0.35, opacity: 1, brightness: 0.75 },
  { share: 1, out: 0.7, opacity: 0.75, brightness: 0.92 },
  { share: 1, out: 1, opacity: 0, brightness: 1 },
];

// Across a stream, in half widths from its middle.
const STREAM_STRIPS = [
  { across: -1 - STREAM.mudWidth, opacity: 0, brightness: 1 },
  { across: -1 - STREAM.mudWidth * 0.45, opacity: 0.8, brightness: 0.85 },
  { across: -0.9, opacity: 1, brightness: 0.55 },
  { across: 0, opacity: 1, brightness: 0.5 },
  { across: 0.9, opacity: 1, brightness: 0.55 },
  { across: 1 + STREAM.mudWidth * 0.45, opacity: 0.8, brightness: 0.85 },
  { across: 1 + STREAM.mudWidth, opacity: 0, brightness: 1 },
];

export function createMud({ lakes, streams, textures }) {
  const sheet = createFlatSheet(LEVEL);
  streams.forEach(stream => addStreamMud(sheet, stream));
  lakes.forEach(lake => addLakeMud(sheet, lake));
  const mesh = new THREE.Mesh(sheet.createGeometry(), createMudMaterial(textures.mudP));
  mesh.renderOrder = 1;
  mesh.receiveShadow = true;
  return mesh;
}

function addMudPoint(sheet, x, z, { brightness, opacity }) {
  sheet.addPoint(x, z, { r: brightness, g: brightness, b: brightness }, opacity, TILE);
}

function addStreamMud(sheet, stream) {
  const first = sheet.countPoints();
  const banks = listBanks(stream);
  for (const { x, z, sideX, sideZ, halfWidth, distance } of banks) {
    for (const strip of STREAM_STRIPS) {
      const out = getStreamMudReach(strip.across, halfWidth, distance) * Math.sign(strip.across);
      addMudPoint(sheet, x + sideX * out, z + sideZ * out, strip);
    }
  }
  sheet.joinRows(first, banks.length, STREAM_STRIPS.length);
}

// Metres from the stream's middle; past its banks the edge wavers.
function getStreamMudReach(across, halfWidth, distance) {
  const share = Math.abs(across);
  if (share <= 1) return halfWidth * share;
  return halfWidth + (share - 1) * (0.75 + 0.4 * Math.sin(distance * 0.7 + across));
}

function addLakeMud(sheet, lake) {
  const first = sheet.countPoints();
  const { mudWidth } = getLakeKind(lake);
  for (const band of LAKE_BANDS) {
    for (let index = 0; index < RIM_POINTS; index++) {
      const angle = (index / RIM_POINTS) * FULL_TURN;
      const waver = 0.75 + 0.45 * Math.sin(angle * 7 + lake.z) * Math.sin(angle * 3 + lake.x);
      const [x, z] = getLakePoint(lake, angle, band.share, band.out * mudWidth * waver);
      addMudPoint(sheet, x, z, band);
    }
  }
  joinBands(sheet, first);
}

function joinBands(sheet, first) {
  for (let band = 0; band < LAKE_BANDS.length - 1; band++) {
    const inner = first + band * RIM_POINTS;
    const outer = inner + RIM_POINTS;
    for (let index = 0; index < RIM_POINTS; index++) {
      const next = (index + 1) % RIM_POINTS;
      sheet.addTriangle(inner + index, inner + next, outer + index);
      sheet.addTriangle(inner + next, outer + next, outer + index);
    }
  }
}

// `scan`: the mud's photographs, which only Dark fantasy has.
function createMudMaterial(scan) {
  return new THREE.MeshStandardMaterial({
    ...(scan ? getScanLook(scan) : { color: 0x3e3226, roughness: 0.8 }),
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

function getScanLook({ map, normal, arm }) {
  return {
    map,
    normalMap: normal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    roughnessMap: arm,
    roughness: 0.8,
    aoMap: arm,
    aoMapIntensity: 0.6,
    color: 0xb8aa98,
  };
}
