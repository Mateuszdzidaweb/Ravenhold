// What creatures throw, in the air: the Rime Casters' ice shards, the Bone Archers' arrows and the Colossus's icicles.
// The server moves the shots and decides what they hit; this draws them on the same line, at the same speed.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const ICICLE_HEIGHT = 14; // metres above the ground where one appears
const ICICLE_FALL_TIME = 0.3; // seconds
const ICICLE_BURST_SIZE = 0.55;

const ICE_MATERIAL = new THREE.MeshStandardMaterial({
  color: 0xd8f2ff,
  emissive: 0x2a6a9a,
  emissiveIntensity: 0.6,
  roughness: 0.1,
  flatShading: true,
});

// Shapes and materials are shared by every shot. `live`: shot id -> { m: mesh, t: seconds left, vx, vz }, filled by
// events/creature-shots.js.
export const SHOT = {
  geo: new THREE.OctahedronGeometry(0.22, 0).scale(0.6, 0.6, 2.2),
  iceMat: ICE_MATERIAL,
  live: new Map(),
  // a Bone Archer's arrow: a thin shaft along z, its point forward
  arrowGeo: mergeGeometries([
    new THREE.CylinderGeometry(0.018, 0.018, 0.85, 4).rotateX(Math.PI / 2),
    new THREE.ConeGeometry(0.045, 0.14, 4).rotateX(Math.PI / 2).translate(0, 0, 0.49),
  ]),
  arrowMat: new THREE.MeshStandardMaterial({ color: 0x5a4a38, roughness: 0.8 }),
};

const ICICLE = {
  geo: new THREE.ConeGeometry(0.4, 2.4, 6).rotateX(Math.PI).translate(0, 1.2, 0),
  mat: ICE_MATERIAL,
};

const fallingIcicles = []; // { mesh, time: seconds since it landed (negative while it falls), x, z }

let game; // src/main.js's shared state

export function initCreatureMissiles(sharedState) {
  game = sharedState;
}

// An icicle that reaches the ground in `secondsToLand`, onto one of the Colossus's red circles.
export function dropIcicle(x, z, secondsToLand) {
  const mesh = new THREE.Mesh(ICICLE.geo, ICICLE.mat);
  mesh.position.set(x, ICICLE_HEIGHT, z);
  mesh.visible = false;
  game.scene.add(mesh);
  fallingIcicles.push({ mesh, time: -secondsToLand, x, z });
}

export function updateCreatureMissiles(dt) {
  if (fallingIcicles.length) updateIcicles(dt);
  if (SHOT.live.size) updateShots(dt);
}

function updateIcicles(dt) {
  for (let index = fallingIcicles.length - 1; index >= 0; index--) {
    const icicle = fallingIcicles[index];
    icicle.time += dt;
    if (icicle.time < -ICICLE_FALL_TIME) continue;
    icicle.mesh.visible = true;
    icicle.mesh.position.y = Math.max(0, ICICLE_HEIGHT * (-icicle.time / ICICLE_FALL_TIME));
    if (icicle.time >= 0) {
      game.scene.remove(icicle.mesh);
      fallingIcicles.splice(index, 1);
      game.fx.shatter(new THREE.Vector3(icicle.x, 0, icicle.z), ICICLE_BURST_SIZE);
    }
  }
}

function updateShots(dt) {
  for (const [id, shot] of SHOT.live) {
    shot.t -= dt;
    shot.m.position.x += shot.vx * dt;
    shot.m.position.z += shot.vz * dt;
    if (shot.t <= 0) {
      game.scene.remove(shot.m);
      SHOT.live.delete(id);
    }
  }
}
