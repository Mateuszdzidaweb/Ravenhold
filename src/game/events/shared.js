// What every event handler uses: the game's shared state and a few small helpers.
import * as THREE from 'three';
import { ACTIVE } from '../../../shared/skills.js';

// the colour of an element's arrows and effects
export const ELEMENT_COLORS = { fire: 0xffa04a, lightning: 0xb8c8ff, poison: 0xa8b04a, frost: 0xd4e4ec };
const NO_ELEMENT_COLOR = 0xffd060;

// src/main.js's shared state (see its `game`), set once by initEvents
export let game;

export function setGame(sharedState) {
  game = sharedState;
}

export const isHere = entity => entity?.zone === game.myZone;
export const elementColor = element => ELEMENT_COLORS[element] || NO_ELEMENT_COLOR;
export const skillName = (skillId, fallback = skillId) => ACTIVE[skillId]?.name || fallback;

// the point on the ground at an event's or an entity's place
export const groundPoint = place => new THREE.Vector3(place.x, 0, place.z);

// a big message's text with a smaller line under it
export const withSubtitle = (title, subtitle) => `${title}<br><small style="font-size:18px">${subtitle}</small>`;

export const plural = count => (count > 1 ? 's' : '');

export function shakeAtLeast(strength) {
  game.shake = Math.max(game.shake || 0, strength);
}

export function kickAtLeast(strength) {
  game.kick = Math.max(game.kick || 0, strength);
}
