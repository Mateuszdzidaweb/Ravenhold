// The map's edges in Dark fantasy: rocky ridges past the north, south and east bounds of the town's zone, running out
// into the sea at the west as headlands. The walk grid already stops at the bounds.
//
// They are cut into chunks so the ones off screen aren't drawn. No lights.
import * as THREE from 'three';
import { ZONES } from '../../../shared/world.js';
import { createSequence } from '../random.js';
import { createBoulders } from './ridges/ridge-boulders.js';
import { createLandShape, listChunks } from './ridges/ridge-land.js';
import { createRidgeMaterial } from './ridges/ridge-material.js';

export function addRidges({ textures, world }) {
  const { bounds } = ZONES.town;
  const group = new THREE.Group();
  group.name = 'ridges';
  const material = createRidgeMaterial(textures.meadowP?.map || textures.grass.map);
  const random = createSequence(2903);
  for (const chunk of listChunks(bounds)) {
    const shape = createLandShape(bounds, chunk);
    if (!shape) continue;
    const land = new THREE.Mesh(shape, material);
    land.castShadow = true;
    land.receiveShadow = true;
    group.add(land, createBoulders(bounds, chunk, random));
  }
  world.town.add(group);
}
