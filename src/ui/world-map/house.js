// Where your house is on the map.
import { PORTALS } from '../../../shared/world.js';

const findPortal = id => PORTALS.find(portal => portal.id === id);

// `distance` metres out from its door; behind the door, over the house, when negative.
export function findPlaceAtHouse(distance) {
  const door = findPortal('home-in');
  const wayOut = findPortal('home-out'); // it leads to the step in front of the door
  const [stepX, stepZ] = [wayOut.tx - door.x, wayOut.tz - door.z];
  const length = Math.hypot(stepX, stepZ) || 1;
  return { x: door.x + (stepX / length) * distance, z: door.z + (stepZ / length) * distance };
}
