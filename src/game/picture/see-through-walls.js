// Buildings in the way of your view of your hero turn see-through. `world.fadeables` (src/render/world.js) lists what
// can: { group, box, mats, opacity }.
import * as THREE from 'three';
import { damp } from '../easing.js';
import { camera, cameraTarget } from './camera.js';

const SEEN_HEIGHTS = [0.3, 1, 1.8]; // metres: the hero's feet, middle and head
const HERO_SPACE = 0.5; // metres in front of the hero that never count as in the way
const SEE_THROUGH = 0.22; // opacity
const FADE_SPEED = 10;
const SOLID = 0.985; // opacity from which it is drawn as solid again, which costs less

const raycaster = new THREE.Raycaster();
const lineOfSight = raycaster.ray; // from the camera's side to the hero
const towardsCamera = new THREE.Vector3();
const boxHit = new THREE.Vector3();
const hits = []; // emptied after each use

let game; // src/main.js's shared state

export function initSeeThroughWalls(sharedState) {
  game = sharedState;
}

// Every frame. `hero`: your own figure, once you are in the world.
export function updateSeeThroughWalls(dt, hero) {
  towardsCamera.subVectors(camera.position, cameraTarget);
  const viewDistance = towardsCamera.length();
  towardsCamera.normalize();
  const canBeHidden = Boolean(hero) && game.myZone === 'town';
  for (const building of game.world.fadeables) {
    const isInTheWay = canBeHidden && hidesHero(building, hero, viewDistance);
    building.opacity = damp(building.opacity, isInTheWay ? SEE_THROUGH : 1, FADE_SPEED, dt);
    applyOpacity(building);
  }
}

function hidesHero(building, hero, viewDistance) {
  raycaster.far = viewDistance - HERO_SPACE;
  return SEEN_HEIGHTS.some(height => {
    lineOfSight.origin.set(hero.x, height, hero.z).addScaledVector(towardsCamera, viewDistance);
    lineOfSight.direction.copy(towardsCamera).negate();
    return crossesBox(building.box) && crossesWalls(building.group);
  });
}

// Quick, and enough to rule out nearly every building.
function crossesBox(box) {
  const hit = lineOfSight.intersectBox(box, boxHit);
  return Boolean(hit) && hit.distanceTo(lineOfSight.origin) < raycaster.far;
}

function crossesWalls(group) {
  raycaster.intersectObject(group, true, hits);
  const isCrossed = hits.some(({ object }) => object.material.visible !== false);
  hits.length = 0;
  return isCrossed;
}

function applyOpacity({ mats, opacity }) {
  const isSeeThrough = opacity < SOLID;
  for (const material of mats) {
    if (material.transparent !== isSeeThrough) {
      material.transparent = isSeeThrough;
      material.needsUpdate = true;
    }
    material.opacity = opacity;
    material.depthWrite = !isSeeThrough;
  }
}
