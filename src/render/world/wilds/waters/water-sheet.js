// The water itself: see-through at the shore, dark and nearly opaque further in.
import * as THREE from 'three';
import { createFlatSheet } from './flat-sheet.js';
import { FULL_TURN, getLakeKind, getLakePoint, isBog, listBanks, RIM_POINTS, STREAM } from './shores.js';
import { createWaterMaterial } from './water-material.js';

const LEVEL = 0.05; // metres above the ground

const LAKE_RINGS = [1, 0.97, 0.93, 0.87, 0.78, 0.66, 0.5, 0.3]; // share of the way out, from the shore in
const STREAM_STRIPS = [-1, -0.72, 0, 0.72, 1]; // across, in half widths

export function createWaterSheet({ lakes, streams, textures, time }) {
  const sheet = createFlatSheet(LEVEL);
  const bogs = []; // for each point, 1 on a bog
  const flows = []; // and which way it flows
  const parts = { sheet, bogs, flows };
  lakes.forEach(lake => addLake(parts, lake));
  streams.forEach(stream => addStream(parts, stream));

  const geometry = sheet.createGeometry();
  geometry.setAttribute('aBog', new THREE.Float32BufferAttribute(bogs, 1));
  geometry.setAttribute('aFlow', new THREE.Float32BufferAttribute(flows, 2));
  const mesh = new THREE.Mesh(geometry, createWaterMaterial(textures.waterNormal, time));
  mesh.renderOrder = 2;
  mesh.receiveShadow = true;
  return mesh;
}

// Rings of points from the shore in, round one in the middle.
function addLake({ sheet, bogs, flows }, lake) {
  const kind = getLakeKind(lake);
  const first = sheet.countPoints();
  const addPoint = (x, z, share) => {
    const { colour, opacity } = getDepthLook(kind, (1 - share) * (Math.min(lake.w, lake.d) / 2));
    sheet.addPoint(x, z, colour, share === 1 ? 0 : opacity);
    bogs.push(isBog(lake) ? 1 : 0);
    flows.push(0, 0);
  };
  for (const share of LAKE_RINGS) {
    for (let index = 0; index < RIM_POINTS; index++) {
      const [x, z] = getLakePoint(lake, (index / RIM_POINTS) * FULL_TURN, share);
      addPoint(x, z, share);
    }
  }
  addPoint(lake.x, lake.z, 0);
  joinRings(sheet, first);
}

function getDepthLook({ shoreColour, deepColour, shoreOpacity, deepOpacity, deepAt }, metresIn) {
  const depth = THREE.MathUtils.smoothstep(metresIn, 0, deepAt);
  return {
    colour: new THREE.Color(shoreColour).lerp(new THREE.Color(deepColour), depth),
    opacity: shoreOpacity + (deepOpacity - shoreOpacity) * Math.min(1, depth * 1.6),
  };
}

function joinRings(sheet, first) {
  const lastRing = LAKE_RINGS.length - 1;
  const middle = first + LAKE_RINGS.length * RIM_POINTS;
  for (let ring = 0; ring <= lastRing; ring++) {
    const outer = first + ring * RIM_POINTS;
    const inner = outer + RIM_POINTS;
    for (let index = 0; index < RIM_POINTS; index++) {
      const next = (index + 1) % RIM_POINTS;
      if (ring === lastRing) {
        sheet.addTriangle(outer + index, middle, outer + next);
      } else {
        sheet.addTriangle(outer + index, inner + index, outer + next);
        sheet.addTriangle(outer + next, inner + index, inner + next);
      }
    }
  }
}

// Strips along its course: clear at the banks, darkest in the middle.
function addStream({ sheet, bogs, flows }, stream) {
  const first = sheet.countPoints();
  const banks = listBanks(stream);
  const strips = STREAM_STRIPS.map(across => ({ across, ...getStreamLook(Math.abs(across)) }));
  for (const { x, z, sideX, sideZ, flowX, flowZ, halfWidth } of banks) {
    for (const { across, colour, opacity } of strips) {
      sheet.addPoint(x + sideX * halfWidth * across, z + sideZ * halfWidth * across, colour, opacity);
      bogs.push(0);
      flows.push(flowX, -flowZ);
    }
  }
  sheet.joinRows(first, banks.length, strips.length);
}

function getStreamLook(fromMiddle) {
  const { shoreColour, deepColour, shoreOpacity, deepOpacity } = STREAM;
  const colour = new THREE.Color(shoreColour).lerp(new THREE.Color(deepColour), 1 - fromMiddle * 0.8);
  if (fromMiddle === 1) return { colour, opacity: 0 };
  return { colour, opacity: fromMiddle > 0.5 ? shoreOpacity : deepOpacity };
}
