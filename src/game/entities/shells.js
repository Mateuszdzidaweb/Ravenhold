// What can close round a body: the Crystal Matron's shield, the Frost Colossus's armour of ice, the block of ice of
// someone frozen, and the archer's Frost Ward.
import * as THREE from 'three';
import { ACTIVE } from '../../../shared/skills.js';
import { BLOCK_RADIUS, createFrozenBlock } from '../../render/frozen-block.js';
import { bodyOf } from './bodies.js';

const FROZEN = 8; // the bit of fx, the server's status flags

const CRYSTAL_SHIELD = {
  height: 1.9, // metres; turn: radians a second
  turn: 0.6,
  geometry: new THREE.IcosahedronGeometry(1.75, 1),
  material: new THREE.MeshBasicMaterial({
    color: 0xb890ff,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    wireframe: false,
  }),
};

const ICE_ARMOUR = {
  height: 1.5,
  turn: -0.3,
  geometry: new THREE.IcosahedronGeometry(1.7, 0),
  material: new THREE.MeshStandardMaterial({
    color: 0xbfe8ff,
    emissive: 0x2a6a9a,
    emissiveIntensity: 0.8,
    roughness: 0.05,
    metalness: 0.2,
    transparent: true,
    opacity: 0.35,
    flatShading: true,
    depthWrite: false,
  }),
};

let game; // src/main.js's shared state

export function initShells(sharedState) {
  game = sharedState;
}

export function updateBossShells(view, dt) {
  view.shieldM = updateShell(view, view.shieldM, view.d.ms, CRYSTAL_SHIELD, dt);
  view.armourM = updateShell(view, view.armourM, view.d.ia, ICE_ARMOUR, dt);
}

export function updateFrozenBlock(view) {
  const isFrozen = isFrozenSolid(view);
  if (isFrozen && !view.ice) {
    view.ice = createIce(view.d.k);
    view.ice.visible = false;
    view.c.root.add(view.ice);
  }
  if (!view.ice || view.ice.visible === isFrozen) return;
  view.ice.visible = isFrozen;
  if (!isFrozen) breakIce(view);
}

export function isFrozenSolid(view) {
  return view.d.hp > 0 && (view.d.fx & FROZEN) !== 0;
}

// A coat of ice on the archer, shattering off when it ends.
export function updateFrostWard(view) {
  const isWarded = view.d.hp > 0 && hasWard(view.d.bf);
  if (view.wardOn && !isWarded && game.DARK && view.zone === game.myZone) {
    game.fx.frost.shards(game.headPos(view, 1.0), new THREE.Vector3(1, 0, 0), 1.6, Math.PI, 18);
    game.snd.play('shatter', view, { gain: 0.6 });
  }
  view.wardOn = isWarded;
  view.c.setWard?.(isWarded);
}

// Made the first time it is needed. Returns its mesh, if there is one.
function updateShell(view, mesh, isOn, shell, dt) {
  if (!mesh && !isOn) return undefined;
  const shown = mesh || addShell(view, shell);
  shown.visible = Boolean(isOn) && view.d.hp > 0;
  if (shown.visible) shown.rotation.y += dt * shell.turn;
  return shown;
}

function addShell(view, { geometry, material, height }) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = height;
  view.c.root.add(mesh);
  return mesh;
}

// Sized from the body: a wolf is low, a man tall and narrow.
function createIce(kind) {
  const [, radius, height] = bodyOf(kind);
  if (game.DARK) return game.fx.frost.encase(radius, height);
  const ice = createFrozenBlock();
  const width = (radius * 1.2) / BLOCK_RADIUS;
  ice.userData.sharedMat = true;
  ice.scale.set(width, (height * 0.58) / BLOCK_RADIUS, width);
  ice.position.y = height * 0.5;
  return ice;
}

function breakIce(view) {
  if (!game.DARK || view.zone !== game.myZone) return;
  const [, radius, height] = bodyOf(view.d.k);
  game.fx.frost.thaw(view.c.root.position, radius, height);
  game.snd.play('shatter', view, { gain: 0.55 });
}

function hasWard(buffs) {
  return Boolean(buffs?.some(buff => ACTIVE[buff]?.ward));
}
