// Wildflowers: a stem and a head of five petals, each in one of the palette's colours.
import * as THREE from 'three';
import { ShapeBuilder } from './geometry.js';
import { createInstances, standAt } from './instances.js';
import { random, randomBetween } from './sequence.js';

const HEIGHT = 0.26; // metres
const BRIGHT = [0xffffff, 0xffe066, 0xb48aff, 0xff6a6a, 0x8ab8ff];
const WITHERED = [0xd8c890, 0xb89a6a, 0xc8b0a0];

const WHITE = new THREE.Color(1, 1, 1); // takes the flower's own colour
const STEM_GREEN = new THREE.Color(0.25, 0.45, 0.15);

// `places`: [x, z] each.
export function createWildflowers(places, palette) {
  const colors = palette === 'dry' ? WITHERED : BRIGHT;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7 });
  const flowers = places.map(([x, z]) => {
    const size = randomBetween(0.8, 1.3);
    const matrix = standAt(x, z, randomBetween(0, 6), [size, size, size]);
    return { matrix, color: new THREE.Color(colors[Math.floor(random() * colors.length)]) };
  });
  return createInstances(createFlowerShape(), material, flowers);
}

function createFlowerShape() {
  const shape = new ShapeBuilder();
  const stem = new THREE.PlaneGeometry(0.012, HEIGHT).translate(0, HEIGHT / 2, 0);
  const head = new THREE.CircleGeometry(0.05, 5).rotateX(-Math.PI / 2).translate(0, HEIGHT, 0);
  addPart(shape, stem, STEM_GREEN);
  addPart(shape, head, WHITE);
  return shape.build();
}

function addPart(shape, part, color) {
  const first = shape.pointCount;
  const { position, uv } = part.attributes;
  for (let index = 0; index < position.count; index++) {
    const point = [position.getX(index), position.getY(index), position.getZ(index)];
    shape.addPoint(point, [0, 1, 0], [uv.getX(index), uv.getY(index)], color);
  }
  for (const index of part.index.array) {
    shape.triangles.push(first + index);
  }
}
