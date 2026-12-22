// Weapon racks (Dark fantasy; Poly Haven's ornate mace, war hammer and dagger, CC0): two posts, two rails and three or
// four weapons. By the smithy, by every wild anvil and beside about half the wild tents. Only for the eye.
import * as THREE from 'three';
import { DECOR, PROPS } from '../../../../shared/world.js';
import { boxGeo } from '../../builder.js';
import { MODELS } from '../../models.js';
import { createRandom } from '../../random.js';
import { untonedMaterial } from '../scans.js';

const QUARTER_TURN = Math.PI / 2;
const BOTH_SIDES = [-1, 1];

const LONG_WEAPONS = { ornate_medieval_mace: 2.4, ornate_war_hammer: 2.2 }; // model -> scale
const DAGGER = 'ornate_medieval_dagger';
const DAGGER_SCALE = 2.6;

// metres
const RAIL_Y = 1.0;
const FOOT_BAR = 0.6; // how far in front of the posts the weapons stand
const WEAPON_SPACE = 0.36;

const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Y = new THREE.Vector3(0, 1, 0);

// `crateSides`: from addCampClutter in scanned-clutter.js.
export function addWeaponRacks({ materials, batch }, crateSides) {
  if (!Object.keys(LONG_WEAPONS).every(model => MODELS.ph[model])) return;
  const { randomBetween: between } = createRandom(9151);
  const tools = {
    batch,
    between,
    wood: materials.woodDark,
    post: boxGeo(0.1, 1.1, 0.1, 1),
    rail: boxGeo(1, 0.07, 0.08, 1),
  };
  for (const { x, z } of PROPS.filter(prop => prop.zone === 'town' && prop.type === 'anvil')) {
    addRack(tools, { x: x - 2.4, z: z + 1.6, turn: 0.35 }); // on the street's side: the roof hides the other
  }
  for (const { x, z } of DECOR.filter(prop => prop.type === 'anvil')) {
    addRack(tools, { x: x - 2.2, z: z + 0.8, turn: between(-0.3, 0.3) });
  }
  for (const tent of DECOR.filter(prop => prop.type === 'tent')) {
    if (between(0, 1) <= 0.5) addRack(tools, findPlaceBesideTent(tent, crateSides.get(tent) ?? 1));
  }
}

// One of the tent's ends or the side without its crates: the one nearest the camera that is free. The rack's front
// looks away from the tent.
function findPlaceBesideTent(tent, crateSide) {
  const turn = tent.rot ?? 0;
  const places = [turn, turn + Math.PI, turn - crateSide * QUARTER_TURN].map(angle => {
    const x = tent.x + Math.cos(angle) * 2.8;
    const z = tent.z - Math.sin(angle) * 2.8;
    const crowding = countNeighbours(tent, x, z) * 3;
    return { x, z, turn: Math.atan2(Math.cos(angle), -Math.sin(angle)), score: -Math.sin(angle) - crowding };
  });
  return places.reduce((best, place) => (place.score > best.score ? place : best));
}

// 0 to 2: whether a campfire's clutter is in the way, and whether anything else is.
function countNeighbours(tent, x, z) {
  const isWithin = (prop, distance) => Math.hypot(prop.x - x, prop.z - z) < distance;
  const isByFire = DECOR.some(prop => prop.type === 'campfire' && isWithin(prop, 4));
  const isByOther = DECOR.some(prop => prop !== tent && prop.type !== 'campfire' && isWithin(prop, 2.5));
  return Number(isByFire) + Number(isByOther);
}

function addRack(tools, { x, z, turn }) {
  const { between } = tools;
  const count = 3 + Math.floor(between(0, 1.99));
  const width = count * WEAPON_SPACE + 0.3;
  // from `right` and `out` (metres from the rack's middle, seen from its front) to the world
  const placeAt = (right, out) => [
    x + right * Math.cos(turn) + out * Math.sin(turn),
    z - right * Math.sin(turn) + out * Math.cos(turn),
  ];
  addFrame(tools, { width, turn, placeAt });
  for (let index = 0; index < count; index++) {
    const right = -width / 2 + 0.33 + index * WEAPON_SPACE;
    const isDagger = MODELS.ph[DAGGER] && index === count - 1 && between(0, 1) < 0.5;
    if (isDagger) hangDagger(tools, placeAt(right, 0.07), turn);
    else leanLongWeapon(tools, placeAt(right, FOOT_BAR), turn);
  }
}

function addFrame({ batch, wood, post, rail }, { width, turn, placeAt }) {
  for (const side of BOTH_SIDES) {
    const [postX, postZ] = placeAt((side * width) / 2, 0);
    batch.add(wood, post, postX, 0.55, postZ, 0, turn, 0);
  }
  const [railX, railZ] = placeAt(0, 0);
  batch.add(wood, rail, railX, RAIL_Y, railZ, 0, turn, 0, width, 1, 1);
  const [barX, barZ] = placeAt(0, FOOT_BAR);
  batch.add(wood, rail, barX, 0.05, barZ, 0, turn, 0, width, 1, 1.4);
  for (const side of BOTH_SIDES) {
    const [footX, footZ] = placeAt((side * width) / 2, FOOT_BAR / 2);
    batch.add(wood, rail, footX, 0.05, footZ, 0, turn + QUARTER_TURN, 0, FOOT_BAR + 0.1, 1, 1);
  }
}

function hangDagger({ batch }, [x, z], turn) {
  const height = MODELS.ph[DAGGER][0].size.y * DAGGER_SCALE;
  const y = RAIL_Y + 0.05 - height * 0.75;
  addWeapon(batch, { model: DAGGER, scale: DAGGER_SCALE, x, y, z, turn, lean: 0, spin: 0 });
}

// Its foot on the bar, leaning back on the rail, so that its length shows from above.
function leanLongWeapon({ batch, between }, [x, z], turn) {
  const models = Object.keys(LONG_WEAPONS);
  const model = models[Math.floor(between(0, models.length - 0.01))];
  const lean = -Math.atan(FOOT_BAR / RAIL_Y);
  addWeapon(batch, { model, scale: LONG_WEAPONS[model], x, y: 0.06, z, turn, lean, spin: between(-0.4, 0.4) });
}

// `spin` turns the weapon round its own shaft.
function addWeapon(batch, { model, scale, x, y, z, turn, lean, spin }) {
  const rotation = new THREE.Quaternion()
    .setFromAxisAngle(AXIS_Y, turn)
    .multiply(new THREE.Quaternion().setFromAxisAngle(AXIS_X, lean))
    .multiply(new THREE.Quaternion().setFromAxisAngle(AXIS_Y, spin));
  const angles = new THREE.Euler().setFromQuaternion(rotation, 'XYZ');
  for (const part of MODELS.ph[model]) {
    const material = untonedMaterial(part.mat);
    batch.add(material, part.geo, x, y, z, angles.x, angles.y, angles.z, scale, scale, scale);
  }
}
