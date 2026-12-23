// The shape of the land round the paths. The ground you walk on is flat, at 0. Beyond it the land rises in rock cliffs
// on the far side and drops into misty chasms on the near side: the camera looks from +x +z, so the cliffs never hide
// the hero. The crevasse is a real drop.
import * as THREE from 'three';
import { inPoly } from '../../../../shared/dshape.js';
import { smoothNoise } from '../../nature/noise.js';
import { measurePathDistances } from './path-distances.js';
import { getCrevasse } from './places.js';

const { smoothstep } = THREE.MathUtils;

const PATH_EDGE = 0.15; // metres: nearer than this is path
const VERTEX_SPACING = 1; // metres
const LEDGE = 2.4; // metres, the height of a step in the cliffs

const SNOW = [0.86, 0.9, 0.95];
const ROCK = [0.25, 0.29, 0.35];
const OLD_ICE = [0.36, 0.6, 0.74];
const MURK = [0.12, 0.17, 0.24];

// Returns the land's geometry, and `getLand(x, z)`: the height there, and the distance to the nearest path.
export function createLandShape(dungeon) {
  const distances = measurePathDistances(dungeon);
  const getLand = createHeights(dungeon, distances);
  const geometry = createFlatLand(distances);
  const isPath = raiseLand(geometry, getLand);
  lieOverPicture(geometry, dungeon.bounds);
  geometry.computeVertexNormals();
  colourLand(geometry, isPath);
  return { geometry, getLand };
}

function createHeights(dungeon, { measure }) {
  const crevasse = getCrevasse(dungeon);
  return (x, z) => {
    const { distance, growthX, growthZ } = measure(x, z);
    if (distance <= PATH_EDGE) return { height: 0, distance };
    const isInCrevasse = crevasse && inPoly(crevasse.pts, x, z);
    const steepness = Math.hypot(growthX, growthZ) || 1;
    const facesCamera = ((growthX + growthZ) / steepness) * 0.7071 + (smoothNoise(x * 0.05, z * 0.05) - 0.5) * 0.9;
    const share = isInCrevasse ? 1 : smoothstep(facesCamera, -0.15, 0.3);
    const cliff = getCliffHeight(x, z, distance);
    const chasm = getChasmHeight(x, z, distance);
    return { height: cliff + (chasm - cliff) * share, distance };
  };
}

// Rises in ledges.
function getCliffHeight(x, z, distance) {
  const top = 6 + 10 * smoothNoise(x * 0.07 + 9, z * 0.07);
  const ledges = (top * smoothstep(distance, 0.2, 4)) / LEDGE;
  const ledge = Math.floor(ledges);
  const roughness = smoothNoise(x * 0.4, z * 0.4) * 0.6 * Math.min(1, distance / 3);
  return (ledge + smoothstep(ledges - ledge, 0.3, 1)) * LEDGE + roughness;
}

// A sheer drop, then a slope down to a forest far below.
function getChasmHeight(x, z, distance) {
  const roughness = smoothNoise(x * 0.2, z * 0.2) * 1.5 * Math.min(1, distance / 6);
  return -8 * smoothstep(distance, 0.2, 1.5) - 12 * smoothstep(distance, 3, 20) + roughness;
}

function createFlatLand({ minX, minZ, width, depth }) {
  const columns = Math.round(width / VERTEX_SPACING);
  const rows = Math.round(depth / VERTEX_SPACING);
  const landWidth = columns * VERTEX_SPACING;
  const landDepth = rows * VERTEX_SPACING;
  const geometry = new THREE.PlaneGeometry(landWidth, landDepth, columns, rows).rotateX(-Math.PI / 2);
  return geometry.translate(minX + landWidth / 2, 0, minZ + landDepth / 2);
}

// Returns which corners of the mesh are on a path.
function raiseLand(geometry, getLand) {
  const { position } = geometry.attributes;
  const isPath = [];
  for (let index = 0; index < position.count; index++) {
    const { height, distance } = getLand(position.getX(index), position.getZ(index));
    position.setY(index, height);
    isPath.push(distance <= PATH_EDGE);
  }
  return isPath;
}

// The floor's picture covers the dungeon's bounds.
function lieOverPicture(geometry, { minX, maxX, minZ, maxZ }) {
  const { position, uv } = geometry.attributes;
  for (let index = 0; index < position.count; index++) {
    const across = (position.getX(index) - minX) / (maxX - minX);
    const down = (position.getZ(index) - minZ) / (maxZ - minZ);
    uv.setXY(index, across, 1 - down);
  }
}

function colourLand(geometry, isPath) {
  const { position, normal } = geometry.attributes;
  const colours = new Float32Array(position.count * 3);
  for (let index = 0; index < position.count; index++) {
    // white on the paths: the floor's picture shows there
    const colour = isPath[index] ? [1, 1, 1] : getLandColour(position, index, normal.getY(index));
    colours.set(colour, index * 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colours, 3));
}

// Snow on gentle tops, banded rock on steep faces, sinking into blue murk the deeper it goes.
function getLandColour(position, index, uprightness) {
  const x = position.getX(index);
  const y = position.getY(index);
  const z = position.getZ(index);
  const band = 0.8 + 0.2 * Math.sin(y * 3.1 + smoothNoise(x * 0.3, z * 0.3) * 4);
  const rock = ROCK.map(value => value * band);
  // some faces are old glacier ice, pale blue and banded with the years
  const ice = OLD_ICE.map(value => value * (0.85 + 0.15 * band));
  const iceShare = smoothstep(smoothNoise(x * 0.045 + 50, z * 0.045 - 20), 0.58, 0.68);
  const snowShare = smoothstep(uprightness + (smoothNoise(x * 0.5, z * 0.5) - 0.5) * 0.3, 0.72, 0.9);
  const face = mix(rock, ice, iceShare);
  return mix(mix(face, SNOW, snowShare), MURK, smoothstep(-y, 1, 17) * 0.85);
}

function mix(from, to, share) {
  return from.map((value, index) => value + (to[index] - value) * share);
}
