// Treasure chests in the world (rules in shared/chests.js): a box, and a lid hinged at the back. A glint shows one that
// is still shut. Opening swings the lid back and lets the light out: a pool of it on the chest's floor, a haze rising
// out of the opening and gold motes drifting up through it. The light swells as the lid opens, flickers like a candle
// and dies down over a few seconds, as an emptied chest's should.
//
// No real lights, and nothing is made anew each frame.
import * as THREE from 'three';
import { buildChest } from './chests/built-chest.js';
import { createGlint, updateGlint } from './chests/glint.js';
import { createHaze, updateHaze } from './chests/haze.js';
import { createModelledChest } from './chests/modelled-chest.js';
import { releaseMote } from './chests/sparks.js';

const OPEN_ANGLE = 1.95; // radians
const OPEN_TIME = 0.55; // seconds
const OVERSHOOT = 0.18; // radians

// The light, in seconds after the lid starts to open.
const FULLY_LIT = 0.45;
const STARTS_TO_DIE = 2.2;
const DYING_TIME = 4.8;
const LONG_OUT = 99;

const DARK = 0.003; // light this weak isn't drawn
const MOTES_ABOVE = 0.25; // of the light's full strength
const MOTE_INTERVAL = 0.09; // seconds, at full strength
const VANISH_TIME = 1 / 1.5; // seconds
const REACH = 0.5; // metres: how much wider than the chest you may click

let effects = null; // src/render/effects.js, for the motes

export function setChestEffects(gameEffects) {
  effects = gameEffects;
}

// `details`: what the server sent. The view's fields that others use:
//   id, k: its id and kind      zn, x, z: its zone and place      g: the whole of it
//   hit: the shape you click    open: whether it has been opened  glow, glint: its light, inside and over it
//   gone: set once it is taken away, and it shrinks to nothing
export function createChest({ id, k: kind, zn: zone, x, z, r: rotation, o: isOpen }) {
  const { body, lid, glow, rim, width, depth } = createModelledChest(kind) ?? buildChest(kind);
  const glint = createGlint(rim + 0.35);
  const hit = createHitShape(width, depth);
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotation;
  group.add(body, lid, glow, glint, hit);

  let time = Math.random() * 10; // seconds, so that they don't glint together
  let lidShare = isOpen ? 1 : 0; // how far it has opened
  let sinceOpened = isOpen ? LONG_OUT : 0; // seconds
  let untilMote = 0; // seconds
  let size = 1;
  let haze = null; // made when it opens

  const view = { id, k: kind, zn: zone, x, z, g: group, hit, glow, glint, open: Boolean(isOpen), gone: false };
  hit.userData.chest = view;
  if (isOpen) {
    lid.rotation.x = -OPEN_ANGLE;
    glint.visible = false;
  }

  view.openNow = () => {
    if (view.open) return;
    view.open = true;
    haze = createHaze({ width, depth }, rim - 0.07);
    group.add(haze);
  };

  view.update = dt => {
    time += dt;
    if (!view.open) {
      updateGlint(glint, time);
      return;
    }
    glint.visible = false;
    if (lidShare < 1) {
      lidShare = Math.min(1, lidShare + dt / OPEN_TIME);
      lid.rotation.x = -getLidAngle(lidShare);
    }
    sinceOpened += dt;
    shine(dt);
    if (view.gone) {
      size -= dt / VANISH_TIME;
      group.scale.setScalar(Math.max(0.01, size));
    }
  };

  function shine(dt) {
    const light = getLight(sinceOpened);
    const strength = light * getFlicker(time);
    const isLit = light > DARK;
    glow.visible = isLit;
    glow.material.opacity = 0.85 * strength;
    if (haze) {
      haze.visible = isLit;
      updateHaze(haze, { strength, time, sinceOpened });
    }
    if (!effects || light <= MOTES_ABOVE) return;
    untilMote -= dt;
    if (untilMote > 0) return;
    untilMote = MOTE_INTERVAL / light;
    releaseMote(effects, group, rim);
  }

  view.dispose = () => {
    hit.geometry.dispose();
    hit.material.dispose();
    glint.material.dispose();
    glow.material.dispose();
    haze?.material.dispose();
  };
  return view;
}

function createHitShape(width, depth) {
  const shape = new THREE.Mesh(
    new THREE.BoxGeometry(width + REACH, 1.1, depth + REACH),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  shape.position.y = 0.5;
  return shape;
}

// It slows down as it falls back, and swings a little too far on the way.
function getLidAngle(share) {
  const eased = 1 - (1 - share) ** 3;
  return OPEN_ANGLE * eased + OVERSHOOT * Math.sin(share * Math.PI);
}

// 0 to 1.
function getLight(sinceOpened) {
  if (sinceOpened < FULLY_LIT) return sinceOpened / FULLY_LIT;
  if (sinceOpened < STARTS_TO_DIE) return 1;
  return Math.max(0, 1 - (sinceOpened - STARTS_TO_DIE) / DYING_TIME);
}

const getFlicker = time => 0.88 + 0.08 * Math.sin(time * 13.1) + 0.05 * Math.sin(time * 31.7 + 1.3);
