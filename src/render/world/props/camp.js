// The tents and campfires.
import * as THREE from 'three';
import { THEME } from '../../../theme.js';
import { MODELS } from '../../models.js';
import { addEmitter, addFireLight } from '../fires.js';
import { placeModel } from '../prop-models.js';

const QUARTER_TURN = Math.PI / 2;
const FULL_TURN = Math.PI * 2;
const CAMPFIRE_LIGHT = { colour: 0xff7a2a, strength: 8, reach: 14, decay: 1.6 };

// The logs to sit on, from the fire: [x, z, turn]
const LOG_SEATS = [
  [1.8, 0.4, 0.3],
  [-1.6, 1.0, -0.6],
  [0.2, -1.8, 1.4],
];

export function addTent({ materials, batch, world }, { x, z, w: width, d: depth }) {
  if (placeModel(world.town, 'tent', x, z, 0)) return;
  const prism = new THREE.CylinderGeometry(depth / 1.6, depth / 1.6, width, 3, 1, true);
  prism.rotateZ(QUARTER_TURN);
  prism.rotateX(Math.PI / 6 + Math.PI);
  batch.add(materials.canvas, prism, x, depth / 3.5, z, 0, 0, 0, 1, 1.25, 1);
  for (const side of [-1, 1]) {
    const pole = new THREE.CylinderGeometry(0.05, 0.05, 2.1, 5);
    batch.add(materials.woodDark, pole, x + (side * width) / 2, 1.05, z);
  }
}

export function addCampfire(site, { x, z }) {
  const { materials, batch, world } = site;
  if (!placeModel(world.town, 'campfire', x, z)) addFireplace(site, x, z);
  addFireLight(world, x, 1.1, z, CAMPFIRE_LIGHT);
  addEmitter(world, x, 0.25, z, { type: 'fire', rate: 40, scale: 1 });
  addEmitter(world, x, 1.6, z, { type: 'smoke', rate: 4 });
  for (const [seatX, seatZ, turn] of LOG_SEATS) {
    const log = new THREE.CylinderGeometry(0.22, 0.22, 1.5, 8);
    batch.add(materials.bark, log, x + seatX, 0.22, z + seatZ, 0, turn, QUARTER_TURN);
  }
}

// A ring of stones round four logs.
function addFireplace({ materials, batch }, x, z) {
  for (let index = 0; index < 9; index++) {
    const angle = (index / 9) * FULL_TURN;
    const stone = new THREE.DodecahedronGeometry(0.18, 0);
    batch.add(materials.rock, stone, x + Math.cos(angle) * 0.65, 0.1, z + Math.sin(angle) * 0.65);
  }
  for (let index = 0; index < 4; index++) {
    const log = new THREE.CylinderGeometry(0.07, 0.07, 1, 6);
    batch.add(materials.bark, log, x, 0.2, z, QUARTER_TURN - 0.3, (index * Math.PI) / 4, 0);
  }
}

// Dark fantasy: the tent model's clean cream cloth gets the stall canvas's grime, laid on from above on the roof and
// from the side on the walls, and mud splashed up its foot.
export function weatherTents({ canvas }) {
  if (THEME.id !== 'dark' || !MODELS.props.tent || !canvas) return;
  MODELS.props.tent.gltf.scene.traverse(part => {
    // the model outlives the world: the map editor builds that again
    if (!part.isMesh || part.material.userData.weathered) return;
    part.material.userData.weathered = true;
    addGrime(part.material, canvas.map);
  });
}

const GRIME_COLOUR = `#include <map_fragment>
{
  vec3 place = vPlace / 3.4;
  float roofShare = smoothstep(0.35, 0.8, abs(normalize(vFacing).y));
  vec3 grime = mix(
    texture2D(grimeMap, vec2(place.x + place.z, place.y)).rgb, texture2D(grimeMap, place.xz).rgb, roofShare);
  diffuseColor.rgb *= grime * 1.08 * mix(vec3(0.5, 0.43, 0.35), vec3(1.0), smoothstep(0.05, 0.75, vPlace.y));
}`;

function addGrime(material, grimeMap) {
  material.color.multiply(new THREE.Color(0.8, 0.76, 0.68));
  material.onBeforeCompile = shader => {
    shader.uniforms.grimeMap = { value: grimeMap };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPlace; varying vec3 vFacing;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vPlace = (modelMatrix * vec4(transformed, 1.0)).xyz;
        vFacing = normalize(mat3(modelMatrix) * objectNormal);`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform sampler2D grimeMap; varying vec3 vPlace; varying vec3 vFacing;',
      )
      .replace('#include <map_fragment>', GRIME_COLOUR);
  };
  material.customProgramCacheKey = () => 'tentWeathered';
  material.needsUpdate = true;
}
