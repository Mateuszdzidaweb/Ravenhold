// The gold that comes out of a chest: a puff of sparks as the lid flies back, and motes that drift up through the light.
import * as THREE from 'three';
import { randomBetween } from '../random.js';

const SPARKS = 16;
const SPARK_START = [1, 0.9, 0.6, 1]; // red, green, blue and how solid
const SPARK_END = [1, 0.55, 0.15, 0];
const MOTE_START = [1, 0.9, 0.6, 0.9];
const MOTE_END = [1, 0.65, 0.25, 0];

const FLASH_COLOUR = 0xffa850;
const FLASH_STRENGTH = 12;

const place = new THREE.Vector3();

export function burstOpen(effects, x, z) {
  for (let index = 0; index < SPARKS; index++) {
    effects.add.spawn(
      x + randomBetween(-0.2, 0.2),
      0.5,
      z + randomBetween(-0.15, 0.15),
      randomBetween(-0.7, 0.7),
      randomBetween(1.2, 2.6),
      randomBetween(-0.7, 0.7),
      randomBetween(0.5, 0.9),
      randomBetween(0.04, 0.08),
      0.02,
      SPARK_START,
      SPARK_END,
      3,
    );
  }
  // the scene's one flash light, low over the chest, so that the ground and the lid catch the glow for a moment
  const { flash } = effects;
  flash.color.set(FLASH_COLOUR);
  flash.position.set(x, 0.75, z);
  flash.intensity = Math.max(flash.intensity, FLASH_STRENGTH);
}

// `height`: metres, of the chest's rim.
export function releaseMote(effects, chest, height) {
  const { x, y, z } = chest.getWorldPosition(place);
  const scale = chest.scale.x;
  effects.add.spawn(
    x + randomBetween(-0.22, 0.22) * scale,
    y + height * 0.9,
    z + randomBetween(-0.16, 0.16) * scale,
    randomBetween(-0.06, 0.06),
    randomBetween(0.25, 0.55),
    randomBetween(-0.06, 0.06),
    randomBetween(1.2, 2.2),
    randomBetween(0.03, 0.06),
    0.01,
    MOTE_START,
    MOTE_END,
  );
}
