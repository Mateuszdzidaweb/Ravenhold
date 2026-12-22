// The well: a model in Dark fantasy, or a ring of stone under a small tiled roof.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { boxGeo } from '../../builder.js';
import { MODELS } from '../../models.js';
import { placeModel } from '../prop-models.js';
import { randomBetween } from '../world-random.js';

const QUARTER_TURN = Math.PI / 2;
const ROOF_HEIGHT = 0.9; // metres
const ROOF_Y = 2.75;
const ROOF_DEPTH = 0.7; // as a share of its width
const TILE = 1.4; // metres to one repeat of the roof tiles

export function addWell({ textures, materials, batch, world }, { x, z }) {
  if (placeModel(world.town, 'well', x, z, randomBetween(0, 6))) return;
  const { stone, wood, woodDark } = materials;
  const ring = new THREE.CylinderGeometry(1.15, 1.25, 0.9, 20, 1, true);
  const uv = ring.attributes.uv;
  for (let index = 0; index < uv.count; index++) {
    uv.setXY(index, uv.getX(index) * 2.5, uv.getY(index) * 0.3);
  }
  batch.add(stone, ring, x, 0.45, z);
  batch.add(stone, new THREE.TorusGeometry(1.15, 0.14, 6, 24), x, 0.92, z, QUARTER_TURN);
  const water = new THREE.MeshStandardMaterial({ color: 0x0a1416, roughness: 0.1, metalness: 0.4 });
  batch.add(water, new THREE.CircleGeometry(1.05, 20), x, 0.3, z, -QUARTER_TURN);
  for (const side of [-1, 1]) {
    batch.add(woodDark, boxGeo(0.14, 2.4, 0.14), x + side, 1.2, z);
  }
  batch.add(woodDark, new THREE.CylinderGeometry(0.07, 0.07, 2.2, 8), x, 1.95, z, 0, 0, QUARTER_TURN);
  addRoof({ textures, batch }, x, z);
  batch.add(wood, new THREE.CylinderGeometry(0.16, 0.13, 0.28, 10), x + 0.2, 1.3, z); // the bucket
}

// In Dark fantasy of the houses' own clay tiles, which are loaded already.
function addRoof({ textures, batch }, x, z) {
  const pyramid = new THREE.ConeGeometry(1.6, ROOF_HEIGHT, 4);
  pyramid.rotateY(Math.PI / 4);
  const houseRoof = THEME.id === 'dark' && findHouseRoof();
  if (!houseRoof) {
    const tiles = new THREE.MeshStandardMaterial({ map: textures.roof.map, color: 0x9c4a2e });
    batch.add(tiles, pyramid, x, ROOF_Y, z, 0, 0, 0, 1, 1, ROOF_DEPTH);
    return;
  }
  const tiles = new THREE.MeshStandardMaterial({
    map: houseRoof.map,
    normalMap: houseRoof.normalMap,
    normalScale: new THREE.Vector2(1.5, 1.5),
    roughnessMap: houseRoof.roughnessMap,
    roughness: 1,
    color: 0x9a6c5c,
  });
  const faces = pyramid.toNonIndexed().scale(1, 1, ROOF_DEPTH);
  layTilesDownSlopes(faces);
  faces.computeVertexNormals();
  batch.add(tiles, faces, x, ROOF_Y, z);
}

function findHouseRoof() {
  for (const building of Object.values(MODELS.buildings)) {
    let roof = null;
    building.traverse?.(part => {
      if (part.isMesh && part.material.name === 'roof') roof ??= part.material;
    });
    if (roof) return roof;
  }
  return null;
}

// Makes the UVs of each face run in metres, from the ridge down to the eaves.
function layTilesDownSlopes(geometry) {
  const { position, uv } = geometry.attributes;
  for (let first = 0; first < position.count; first += 3) {
    const corners = [first, first + 1, first + 2];
    const sumX = corners.reduce((sum, corner) => sum + position.getX(corner), 0);
    const sumZ = corners.reduce((sum, corner) => sum + position.getZ(corner), 0);
    const distance = Math.hypot(sumX, sumZ) || 1;
    const outX = sumX / distance; // the way the face looks
    const outZ = sumZ / distance;
    const reach = Math.max(0, ...corners.map(corner => position.getX(corner) * outX + position.getZ(corner) * outZ));
    const slope = Math.hypot(reach, ROOF_HEIGHT);
    for (const corner of corners) {
      const along = position.getX(corner) * -outZ + position.getZ(corner) * outX;
      const down = (slope * (ROOF_HEIGHT / 2 - position.getY(corner))) / ROOF_HEIGHT;
      uv.setXY(corner, along / TILE, down / TILE);
    }
  }
}
