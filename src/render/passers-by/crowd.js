// A crowd of people who are only there to be looked at: each has a home, walks from one place to the next and does
// something at each. Decoration only: each player's game runs its own and the server knows nothing of them, so they cost
// no network and no server time. They walk the town's own grid, so they keep off walls, stalls and props. Off screen
// they only move along their path; on screen they are animated like any creature.
//
// What they do and where is theirs: townsfolk.js and farmfolk.js.
import * as THREE from 'three';
import { findPath, walkable } from '../../../shared/path.js';
import { buildGrid, BUILDINGS } from '../../../shared/world.js';
import { randomBetween } from '../random.js';
import { skipHidden } from '../scene.js';
import { turnTowards } from './turning.js';

const MOST_STEPS = 20000; // of a search for a way, so that a hard one can't hold up a frame
const FROM_DOOR = 0.9; // metres

// `planNext(person, hour)`: gives a person who has nothing to do something, usually with `setOff`.
// `arrive(person, hour)`: they have reached `person.goal`.
// `standAbout(person, dt)`: each frame somewhere.
// `stayInside(person, dt, hour)`: each frame indoors; returns whether they come out now.
export function createCrowd({ name, parent, planNext, arrive, standAbout = () => {}, stayInside }) {
  const grid = buildGrid('town');
  const group = new THREE.Group();
  group.name = name;
  skipHidden(group);
  parent.add(group);
  const people = [];

  function add(person) {
    people.push({
      rotation: 0,
      path: [], // the corners still to pass
      state: 'idle',
      face: null, // the way to turn to where they stand
      isInside: false,
      goal: null,
      ...person,
    });
    group.add(person.figure.root);
  }

  // `goal`: { x, z, face, … }, or null when there is no such place. Returns whether there is a way there.
  function setOff(person, goal) {
    const path = goal && findPath(grid, person.x, person.z, goal.x, goal.z, MOST_STEPS);
    if (!path?.length) {
      person.state = 'idle';
      person.timeLeft = randomBetween(2, 4);
      person.face = null;
      return false;
    }
    person.path = path;
    person.state = 'walk';
    person.goal = goal;
    return true;
  }

  // Returns how fast they walk.
  function live(person, dt, hour) {
    if (person.isInside) {
      if (stayInside(person, dt, hour)) comeOut(person, hour);
      return 0;
    }
    if (person.state === 'walk') return walk(person, dt, hour);
    if (person.face != null) person.rotation = turnTowards(person.rotation, person.face, dt * 4);
    standAbout(person, dt);
    person.timeLeft -= dt;
    if (person.timeLeft <= 0) planNext(person, hour);
    return 0;
  }

  function comeOut(person, hour) {
    person.isInside = false;
    person.x = person.home.x;
    person.z = person.home.z;
    planNext(person, hour);
  }

  function walk(person, dt, hour) {
    const [corner] = person.path;
    const dx = corner.x - person.x;
    const dz = corner.z - person.z;
    const distance = Math.hypot(dx, dz);
    const step = person.speed * dt;
    if (distance > step) {
      person.x += (dx / distance) * step;
      person.z += (dz / distance) * step;
      person.rotation = turnTowards(person.rotation, Math.atan2(dx, dz), dt * 8);
      return person.speed;
    }
    person.x = corner.x;
    person.z = corner.z;
    person.path.shift();
    if (!person.path.length) {
      person.face = person.goal.face ?? null;
      arrive(person, hour);
    }
    return 0;
  }

  return {
    people,
    add,
    setOff,
    isFree: (x, z) => walkable(grid, x, z),
    getFigures: () => people.map(({ figure }) => figure),
    // `hour`: the town's clock. `isInView(x, z)`: only what is on screen is animated.
    update(dt, hour, isInView) {
      for (const person of people) {
        const speed = live(person, dt, hour);
        show(person, dt, speed, isInView);
      }
    },
  };
}

export function goInside(person, seconds) {
  person.isInside = true;
  person.state = 'idle';
  person.timeLeft = seconds;
}

function show({ figure, x, z, rotation, isInside }, dt, speed, isInView) {
  const { root } = figure;
  root.position.set(x, 0, z);
  root.rotation.y = rotation;
  root.visible = !isInside && isInView(x, z);
  if (root.visible) figure.update(dt, speed);
}

// Just outside a building's door, facing it.
export function getDoorstep({ cx, cz, w: width, d: depth, door }) {
  const outX = width / 2 + FROM_DOOR;
  const outZ = depth / 2 + FROM_DOOR;
  if (door.side === 's') return { x: cx + door.at, z: cz + outZ, face: Math.PI };
  if (door.side === 'n') return { x: cx + door.at, z: cz - outZ, face: 0 };
  if (door.side === 'e') return { x: cx + outX, z: cz + door.at, face: -Math.PI / 2 };
  return { x: cx - outX, z: cz + door.at, face: Math.PI / 2 };
}

// Null if the map has no such building.
export function findDoorstep(buildingId) {
  const building = BUILDINGS.find(({ id }) => id === buildingId);
  return building ? getDoorstep(building) : null;
}
