// The tiles of the palette. `group` and `type` say what a tile places.
import { createPicture } from './pictures.js';

export const createTile = (group, type, name, picture) =>
  `<div class="it" data-cat="${group}" data-t="${type}" title="${name}">
    <span class="ic">${picture}</span>${name}</div>`;

// Whether what is being placed, on either map, is that tile's.
export const isPlacing = (placing, group, type) => placing?.group === group && placing.type === type;

export const createGrid = tiles => `<div class="grid">${tiles.join('')}</div>`;

// The weakest first.
export function createCreatureTiles(group, kinds, creatures) {
  const byHealth = [...kinds].sort((first, second) => creatures[first].hp - creatures[second].hp);
  return byHealth.map(kind => createTile(group, kind, creatures[kind].name, createPicture('kinds', kind)));
}
