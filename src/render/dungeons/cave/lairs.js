// What the beasts dragged into their den and nest.
import { addProp } from './props.js';

// From the middle of the chamber, in metres.
const CARCASSES = [
  { id: 'den', x: -2, z: 2.5, turn: 0.8 },
  { id: 'den', x: 3.5, z: -2, turn: 2.6, scale: 0.9 },
  { id: 'nest', x: 1.5, z: -2, turn: 4.1, scale: 0.85 },
];

export function addCarcasses({ group, findRoom }) {
  for (const { id, x, z, turn, scale } of CARCASSES) {
    const room = findRoom(id);
    if (room) addProp(group, 'deer_carcass', { x: room.x + x, z: room.z + z, turn, scale });
  }
}
