// The windmill's sails: four arms with a lattice and a cloth on each, turning as one. The mill's own model has only the
// cap and its shaft (tools/blender_meshy_house.py).
import * as THREE from 'three';
import { Batch, boxGeo } from '../builder.js';
import { createCloth } from './cloth.js';

const CLOTH_COLOUR = 0xb3a684;
const TURNING_SPEED = -0.45; // radians a second
const HUB = new THREE.Vector3(-0.35, 8.42, 4.0); // the end of the shaft, from the middle of the tower

const ARM = boxGeo(0.18, 5.4, 0.16, 1);
const CROSSBAR = boxGeo(1.45, 0.05, 0.06, 1);
const RAIL = boxGeo(0.06, 4.3, 0.06, 1);
const SAIL = createSail();

// Bellied in the wind.
function createSail() {
  const width = 1.3;
  const sail = new THREE.PlaneGeometry(width, 4.1, 1, 4);
  const corners = sail.attributes.position;
  for (let index = 0; index < corners.count; index++) {
    corners.setZ(index, -0.12 * Math.sin((corners.getX(index) / width + 0.5) * Math.PI));
  }
  sail.computeVertexNormals();
  return sail;
}

export function createWindmillSails({ textures, materials, world }) {
  const batch = new Batch();
  const cloth = textures.clothP
    ? createCloth(textures, new THREE.Color(CLOTH_COLOUR))
    : new THREE.MeshStandardMaterial({ color: CLOTH_COLOUR, roughness: 1, side: THREE.DoubleSide });
  for (let arm = 0; arm < 4; arm++) {
    const angle = (arm * Math.PI) / 2;
    addToArm(batch, angle, materials.woodDark, ARM, [0, 2.95, 0]);
    for (let height = 1.15; height <= 5.3; height += 0.6) {
      addToArm(batch, angle, materials.wood, CROSSBAR, [0.72, height, -0.03]);
    }
    addToArm(batch, angle, materials.wood, RAIL, [1.42, 3.25, -0.03]);
    addToArm(batch, angle, cloth, SAIL, [0.74, 3.25, -0.07]);
  }
  batch.add(materials.iron, new THREE.CylinderGeometry(0.32, 0.36, 0.5, 10), 0, 0, -0.05, Math.PI / 2);
  const sails = batch.build();
  sails.position.copy(HUB);
  sails.rotation.z = 0.4;
  world.spin.push({ obj: sails, speed: TURNING_SPEED, axis: 'z' });
  return sails;
}

// `place` is where it goes on an arm that points straight up.
function addToArm(batch, angle, material, geometry, [x, y, z]) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  batch.add(material, geometry, x * cos - y * sin, x * sin + y * cos, z, 0, 0, angle);
}
