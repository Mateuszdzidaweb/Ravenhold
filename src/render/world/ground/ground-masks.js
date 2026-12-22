// What covers the ground where: the streets' cobbles, bare dirt, wheel ruts, and the grass between the ruts.
import { roadPath, roadSegs, segBox, straight } from '../../../../shared/roads.js';
import { BUILDINGS, DIRT_PATHS, PROPS, STREETS, WALLS } from '../../../../shared/world.js';
import { THEME } from '../../../theme.js';
import { createSequence } from '../../random.js';
import { TRODDEN } from '../map-marks.js';
import { random, randomBetween } from '../world-random.js';
import {
  MASK_SCALE,
  boxAround,
  createMask,
  drawRounded,
  fillBox,
  fillEllipse,
  toMaskX,
  toMaskZ,
  widthOnMask,
} from './ground-area.js';
import { isCartRoad, isGrassyTrack, strokeRoadLine, walkRoad } from './road-lines.js';

const isDark = THEME.id === 'dark';

const STREET_ROUNDING = 16; // pixels
const RUT_WIDTH = 0.6; // metres
const RUT_FROM_MIDDLE = 0.78;
const GRASS_STRIP_WIDTH = 0.75;
const BLOB_STEP = 0.6; // metres between the blobs a dirt road is drawn with

export function createGroundMasks() {
  return {
    cobbles: createMask(drawStreets),
    ruts: createMask(drawRuts, 2),
    grassStrips: createMask(drawGrassStrips, 2),
    dirt: createMask(drawDirt),
  };
}

function drawStreets(context) {
  const fillStreets = target => {
    for (const street of STREETS) {
      fillRoad(target, street);
    }
  };
  if (isDark) context.drawImage(drawRounded(fillStreets, STREET_ROUNDING), 0, 0);
  else fillStreets(context);
}

// Straight north-south and east-west stretches are filled as boxes, slanted ones and the bends as a path: a path's
// edges come out a shade softer.
function fillRoad(context, road) {
  const segments = roadSegs(road);
  const straightOnes = segments.filter(straight);
  for (const segment of straightOnes) {
    fillBox(context, segBox(segment));
  }
  if (segments.length === 1 && straightOnes.length === 1) return;
  context.beginPath();
  roadPath(context, road, (x, z) => [toMaskX(x), toMaskZ(z)], MASK_SCALE, segment => !straight(segment));
  context.fill();
}

function drawRuts(context) {
  strokeDirtRoads(context, isCartRoad, RUT_WIDTH, [-RUT_FROM_MIDDLE, RUT_FROM_MIDDLE]);
}

function drawGrassStrips(context) {
  strokeDirtRoads(context, isGrassyTrack, GRASS_STRIP_WIDTH, [0]);
}

function strokeDirtRoads(context, isWanted, width, asides) {
  if (!isDark) return;
  context.strokeStyle = '#fff';
  context.lineWidth = widthOnMask(width);
  for (const segment of DIRT_PATHS.flatMap(roadSegs).filter(isWanted)) {
    for (const aside of asides) {
      strokeRoadLine(context, segment, aside);
    }
  }
}

function drawDirt(context) {
  drawDirtRoads(context);
  fillEllipse(context, 52, 13, 9, 8); // the camp outside the east gate
  for (const [x, z, radiusX, radiusZ, strength] of TRODDEN) {
    context.globalAlpha = strength;
    fillEllipse(context, x, z, radiusX, radiusZ);
  }
  context.globalAlpha = 1;
  for (const field of PROPS.filter(prop => prop.type === 'field')) {
    fillBox(context, boxAround(field.x, field.z, field.w, field.d), 0.6);
  }
  for (const building of BUILDINGS) {
    fillBox(context, boxAround(building.cx, building.cz, building.w, building.d), 0.9);
  }
  for (const { x1, x2, z1, z2 } of WALLS) {
    const foot = { minX: Math.min(x1, x2), maxX: Math.max(x1, x2), minZ: Math.min(z1, z2), maxZ: Math.max(z1, z2) };
    fillBox(context, foot, 1.6);
  }
  drawWornPatches(context);
}

// In Dark fantasy a chain of overlapping blobs, for ragged edges.
function drawDirtRoads(context) {
  const randomSize = createSequence(4049);
  for (const road of DIRT_PATHS) {
    if (!isDark) {
      fillRoad(context, road);
      continue;
    }
    skipOldBlobDraws(road);
    walkRoad(road, BLOB_STEP, (x, z, segment) => {
      const radius = segment.h * (0.8 + randomSize() * 0.32);
      fillEllipse(context, x, z, radius, radius);
    });
  }
}

// The blobs once took their sizes from the world's sequence. Its numbers are still used up, or every tree and stone
// placed later would move.
function skipOldBlobDraws(road) {
  for (const segment of roadSegs(road)) {
    for (let along = 0; along <= segment.L; along += BLOB_STEP) {
      random();
    }
  }
}

function drawWornPatches(context) {
  context.globalAlpha = 0.5;
  for (let patch = 0; patch < 40; patch++) {
    const x = toMaskX(randomBetween(-34, 60));
    const z = toMaskZ(randomBetween(-34, 34));
    const radius = randomBetween(4, 14); // pixels
    context.beginPath();
    context.arc(x, z, radius, 0, 7);
    context.fill();
  }
  context.globalAlpha = 1;
}
