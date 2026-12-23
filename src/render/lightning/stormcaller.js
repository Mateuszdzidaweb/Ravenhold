// Stormcaller: the sky answers the archer's raised hand, and arcs flick round them while it lasts. The strikes on their
// enemies are in strikes.js.
import * as THREE from 'three';
import { randomBetween } from '../random.js';
import { crawlRound, CRAWLING } from './crawling-arcs.js';
import { GROUND, placeRound } from './places.js';
import { throwSparks } from './sparks.js';

const SKY = 12; // metres
const ARC_RATE = 7; // a second

const SKY_BOLT = { w: 0.12, life: 0.4, br: 4, rough: 0.12, every: 0.07, flash: 30 };
const SIDE_CHANNEL = { w: 0.04, life: 0.25, br: 1, rough: 0.2, a: 0.6 };
const INTO_GROUND = { w: 0.03, life: 0.22, br: 1, rough: 0.2 };
const SPARKS = { sideways: 3, rise: [-1, 4], life: [0.25, 0.55], size: [0.06, 0.12], drag: 8 };
const ROUND_BODY = { radius: [0.4, 0.6], height: [0.5, 1.8], turn: [0.6, 1.6], climb: 0.5 };

const end = new THREE.Vector3();

// A bolt into the hand, and through the archer into the ground.
export function callStorm(light, hand, feet) {
  const top = new THREE.Vector3(hand.x + randomBetween(-1, 1), SKY, hand.z + randomBetween(-1, 1));
  light.bolt(top, hand, SKY_BOLT);
  light.bolt(top, hand, SIDE_CHANNEL);
  for (let count = 0; count < 4; count++) {
    placeRound(end, feet, randomBetween(0, Math.PI * 2), randomBetween(0.9, 1.8), GROUND);
    light.bolt(hand, end, INTO_GROUND);
  }
  light.glow(feet.x, feet.z, 3, 0.6, 1.1);
  throwSparks(light.fx, hand, 26, SPARKS);
}

// Called each frame.
export function crackleRoundCaller(light, feet, dt) {
  if (Math.random() <= dt * ARC_RATE) crawlRound(light, feet, ROUND_BODY, CRAWLING);
}
