// The square stone tower, with a clock on the two sides the camera sees.
import * as THREE from 'three';
import { boxGeo } from '../../builder.js';
import { textTexture } from '../../textures.js';
import { FLOOR_HEIGHT } from './house-sizes.js';
import { placeFrom, wallsOf } from './wall-places.js';

const CLOCK_SIDES = ['s', 'e'];
const NUMERALS = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
const INK = '#2a2420';

export function addClockTower({ building, batch, materials }) {
  const { w: width, d: depth, floors } = building;
  const { stone, brass, glass, glassLit, iron, roof, wood } = materials;
  const height = floors * FLOOR_HEIGHT;
  const roofHeight = width * 1.5;
  batch.add(stone, boxGeo(width + 0.3, 0.5, depth + 0.3, 3), 0, 0.25, 0);
  batch.add(stone, boxGeo(width, height, depth, 3), 0, height / 2, 0);
  batch.add(stone, boxGeo(width + 0.4, 0.4, depth + 0.4, 3), 0, height - 0.2, 0);
  batch.add(stone, boxGeo(width + 0.3, 0.25, depth + 0.3, 3), 0, FLOOR_HEIGHT * 2, 0);
  const pyramid = new THREE.ConeGeometry(width * 0.78, roofHeight, 4, 1);
  pyramid.rotateY(Math.PI / 4);
  batch.add(roof, pyramid, 0, height + width * 0.75, 0);
  batch.add(iron, new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), 0, height + roofHeight + 0.6, 0);
  batch.add(brass, new THREE.SphereGeometry(0.16, 12, 8), 0, height + roofHeight + 0.3, 0);

  const walls = wallsOf(width, depth);
  for (const side of ['s', 'e', 'n', 'w']) {
    for (let floor = 1; floor < floors - 1; floor++) {
      const slit = placeFrom(walls[side].at(0, floor * FLOOR_HEIGHT + 1.6), 0, 0, 0.03);
      batch.addMatrix(glass, boxGeo(0.35, 1.1, 0.1), slit);
    }
    // the belfry's opening
    batch.addMatrix(stone, boxGeo(0.7, 1.9, 0.5), walls[side].at(0, height - 1.5));
    batch.addMatrix(glassLit, boxGeo(0.6, 1.5, 0.52), walls[side].at(0, height - 1.6));
  }
  const clockY = FLOOR_HEIGHT * 3 + 1.4;
  if (building.clock !== false) {
    const face = new THREE.MeshStandardMaterial({ map: textTexture(paintClock, 512, 512), roughness: 0.7 });
    for (const side of CLOCK_SIDES) {
      batch.addMatrix(face, new THREE.CircleGeometry(1.1, 32), placeFrom(walls[side].at(0, clockY), 0, 0, 0.02));
    }
  }
  for (const side of CLOCK_SIDES) {
    const rim = new THREE.TorusGeometry(1.12, 0.07, 6, 32);
    batch.addMatrix(brass, rim, placeFrom(walls[side].at(0, clockY), 0, 0, 0.03));
  }
  batch.addMatrix(wood, boxGeo(1.4, 2.6, 0.12), placeFrom(walls.s.at(0, 1.3), 0, 0, 0.04));
  batch.addMatrix(stone, boxGeo(2, 0.4, 0.4), placeFrom(walls.s.at(0, 2.8), 0, 0, 0.1));
}

function paintClock(context, width, height) {
  const middleX = width / 2;
  const middleY = height / 2;
  context.fillStyle = '#e9e0c8';
  context.beginPath();
  context.arc(middleX, middleY, width / 2 - 6, 0, 7);
  context.fill();
  context.lineWidth = 10;
  context.strokeStyle = INK;
  context.stroke();
  context.fillStyle = INK;
  context.font = 'bold 34px serif';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  NUMERALS.forEach((numeral, hour) => {
    const angle = (hour / 12) * Math.PI * 2;
    context.fillText(numeral, middleX + Math.sin(angle) * width * 0.36, middleY - Math.cos(angle) * width * 0.36);
  });
  context.lineCap = 'round';
  strokeHand(context, 12, [middleX, middleY], [middleX + 50, middleY - 70]);
  strokeHand(context, 8, [middleX, middleY], [middleX - 20, middleY + 150]);
}

function strokeHand(context, thickness, from, to) {
  context.lineWidth = thickness;
  context.beginPath();
  context.moveTo(...from);
  context.lineTo(...to);
  context.stroke();
}
