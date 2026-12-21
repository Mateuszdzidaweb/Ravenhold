// Townsfolk: people who live in Ravenhold and go about their day, to make the town feel lived in. Decoration only: each
// player's game runs its own (the server knows nothing of them), so they cost no network and no server time. Each has a
// home (a house door) and runs errands: the market, a shop door, the quay to look at the sea, a chat with a neighbour,
// the gate. They go indoors now and then, and at night most go home and stay in. They walk the town's own nav grid
// (shared/world.js buildGrid, shared/path.js findPath), so they keep off walls, stalls and props. Models: the Meshy
// townsfolk (`townswoman`, `labourer`, `townsman`); only those that exist walk. (The game's code-built figures were
// tried as stand-ins and were too heavy: about 35 parts each, so 9 of them took the town from ~575 to ~800-900 draw
// calls, budget 600, and +0.2-0.5 ms a frame. A Meshy figure is one to three parts.) Cost: a handful of figures; off
// screen they only move along their path (a few lines of maths), on screen they animate like any creature. Their group
// skips hidden ones when positions are worked out (as main.js `actors`).
import * as THREE from 'three';
import { buildGrid, BUILDINGS, STREETS } from '../../shared/world.js';
import { findPath, walkable } from '../../shared/path.js';
import { roadSpot } from '../../shared/roads.js';

// who: the Meshy model (and a code-built look, used only if `make` is told to fall back on it)
export const FOLK = [
  { model: 'townswoman', looks: ['woman'] },
  { model: 'labourer', looks: ['sailor', 'sailor2'] },
  { model: 'townsman', looks: ['merchant', 'noble'] },
];

const R = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const WALK = [1.05, 1.35]; // m/s: an amble, slower than the hero

// where errands take them
function doorOf(b) {
  // just outside a building's door, facing it
  const door = b.door;
  const o = 0.9;
  if (door.side === 's') return { x: b.cx + door.at, z: b.cz + b.d / 2 + o, face: Math.PI };
  if (door.side === 'n') return { x: b.cx + door.at, z: b.cz - b.d / 2 - o, face: 0 };
  if (door.side === 'e') return { x: b.cx + b.w / 2 + o, z: b.cz + door.at, face: -Math.PI / 2 };
  return { x: b.cx - b.w / 2 - o, z: b.cz + door.at, face: Math.PI / 2 };
}

const HOMES = BUILDINGS.filter(building => /^house/.test(building.id) && building.portal !== 'home').map(building => ({
  id: building.id,
  ...doorOf(building),
}));

const SHOPS = BUILDINGS.filter(
  building => /tavern|merchant|smithy|warehouse|hall/.test(building.id) && building.portal !== 'home',
).map(building => ({ id: building.id, ...doorOf(building) }));
// the market square, and the streets wide enough to stroll (3 m or more: not the tavern lane); shared/maps/town.json
const MARKET = STREETS.find(street => street.id === 'market') || STREETS[0];
const ROADS = STREETS.filter(street => street.w >= 3);

export function createTownsfolk({ parent, make, count = 9 }) {
  const grid = buildGrid('town'); // about a millisecond
  const group = new THREE.Group();
  group.name = 'townsfolk';
  parent.add(group);
  group.updateMatrixWorld = function (force) {
    if (this.matrixWorldNeedsUpdate || force) {
      this.updateMatrix();
      this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      this.matrixWorldNeedsUpdate = false;
      force = true;
    }
    for (const child of this.children) {
      if (child.visible) child.updateMatrixWorld(force);
    }
  };
  const free = (x, z) => walkable(grid, x, z);
  // on a street, or in a rectangle
  const spotIn = r => {
    for (let k = 0; k < 30; k++) {
      const { x, z } = r.pts ? roadSpot(r) : { x: R(r.minX + 1, r.maxX - 1), z: R(r.minZ + 1, r.maxZ - 1) };
      if (free(x, z)) return { x, z };
    }
    return null;
  };
  const people = [];
  for (let index = 0; index < count; index++) {
    const kind = FOLK[index % FOLK.length];
    const c = make(kind.model, kind.looks[Math.floor(index / FOLK.length) % kind.looks.length]);
    // that model isn't made yet
    if (!c) continue;
    if (c.state) c.state.phase = Math.random() * 10;
    group.add(c.root);
    const P = {
      c,
      home: HOMES[index % HOMES.length],
      x: 0,
      z: 0,
      rot: 0,
      path: [],
      speed: R(...WALK),
      state: 'idle',
      t: R(0, 6),
      face: null,
      inside: false,
      talk: null,
      goal: null,
    };
    // start out somewhere about town, or indoors
    const at = spotIn(pick(ROADS)) || { x: P.home.x, z: P.home.z };
    P.x = at.x;
    P.z = at.z;
    P.rot = R(0, Math.PI * 2);
    if (Math.random() < 0.2) {
      P.inside = true;
      P.x = P.home.x;
      P.z = P.home.z;
      P.t = R(5, 30);
    }
    people.push(P);
  }

  function go(P, to, then) {
    const path = findPath(grid, P.x, P.z, to.x, to.z, 20000);
    if (!path || !path.length) {
      P.state = 'idle';
      P.t = R(2, 4);
      P.face = null;
      return;
    }
    P.path = path;
    P.state = 'walk';
    P.goal = { ...to, then };
  }
  // the next thing to do (night: home, mostly)
  function plan(P, hour) {
    const night = hour >= 21 || hour < 6;
    if (night && Math.random() < 0.85) return go(P, P.home, 'enter');
    const r = Math.random();
    if (r < 0.32) {
      const s = spotIn(MARKET);
      if (s) return go(P, { ...s, face: R(0, 6.28) }, 'browse');
    }
    if (r < 0.52) {
      const s = pick(SHOPS);
      return go(P, s, Math.random() < 0.5 ? 'enter' : 'wait');
    }
    // the quay: look out to sea
    if (r < 0.64) {
      const s = spotIn({ minX: -35.5, maxX: -33.5, minZ: -26, maxZ: 26 });
      if (s) return go(P, { ...s, face: -Math.PI / 2 }, 'look');
    }
    if (r < 0.76) {
      const o = people.find(q => q !== P && !q.inside && q.state === 'browse' && !q.talk);
      if (o) {
        const a = R(0, 6.28);
        return go(P, { x: o.x + Math.sin(a) * 1.3, z: o.z + Math.cos(a) * 1.3, with: o }, 'talk');
      }
    }
    // the gate: look out at the wilds
    if (r < 0.84) {
      const s = spotIn({ minX: 26, maxX: 31, minZ: -2.5, maxZ: 2.5 });
      if (s) return go(P, { ...s, face: Math.PI / 2 }, 'look');
    }
    if (r < 0.92) return go(P, P.home, 'enter');
    const s = spotIn(pick(ROADS));
    if (s) return go(P, s, 'look');
    P.state = 'idle';
    P.t = R(2, 5);
  }
  function arrive(P, hour) {
    const goal = P.goal;
    P.path = [];
    P.face = goal.face ?? null;
    if (goal.then === 'enter') {
      P.inside = true;
      P.state = 'idle';
      const night = hour >= 21 || hour < 6;
      P.t = night ? R(60, 200) : R(10, 45);
      return;
    }
    if (goal.then === 'talk' && goal.with && !goal.with.inside) {
      const o = goal.with;
      P.state = 'talk';
      P.talk = o;
      P.t = R(6, 14);
      P.face = Math.atan2(o.x - P.x, o.z - P.z);
      if (o.state !== 'walk') {
        o.talk = P;
        o.state = 'talk';
        o.t = P.t + R(0, 2);
        o.face = Math.atan2(P.x - o.x, P.z - o.z);
      }
      return;
    }
    P.state = goal.then === 'browse' ? 'browse' : 'idle';
    if (goal.then === 'browse') {
      P.t = R(5, 12);
    } else if (goal.then === 'wait') {
      P.t = R(3, 8);
    } else {
      P.t = R(4, 10);
    }
  }
  const turn = (a, b, k) => {
    let d = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
    return a + d * Math.min(1, k);
  };

  return {
    group,
    people,
    // hour: the town's clock (0-24); view: the camera's frustum (only what's on screen animates)
    update(dt, hour, view, sphere) {
      for (const P of people) {
        let moving = false;
        // morning: out soon, not hours after dawn
        if (P.inside) {
          if (P.t > 30 && hour >= 6.5 && hour < 20) P.t = R(2, 30);
          // out of the door again
          if ((P.t -= dt) <= 0) {
            P.inside = false;
            P.x = P.home.x;
            P.z = P.home.z;
            plan(P, hour);
          }
        } else if (P.state === 'walk') {
          const n = P.path[0];
          if (!n) {
            arrive(P, hour);
            continue;
          }
          const dx = n.x - P.x;
          const dz = n.z - P.z;
          const distance = Math.hypot(dx, dz);
          const step = P.speed * dt;
          if (distance <= step) {
            P.x = n.x;
            P.z = n.z;
            P.path.shift();
            if (!P.path.length) arrive(P, hour);
          } else {
            P.x += (dx / distance) * step;
            P.z += (dz / distance) * step;
            P.rot = turn(P.rot, Math.atan2(dx, dz), dt * 8);
            moving = true;
          }
        } else {
          if (P.face != null) P.rot = turn(P.rot, P.face, dt * 4);
          // looking about the stalls
          if (P.state === 'browse' && Math.random() < dt * 0.25) P.face = R(0, 6.28);
          if ((P.t -= dt) <= 0) {
            if (P.talk) {
              P.talk.talk = null;
              P.talk = null;
            }
            plan(P, hour);
          }
        }
        const root = P.c.root;
        root.position.set(P.x, 0, P.z);
        root.rotation.y = P.rot;
        sphere.center.set(P.x, 1, P.z);
        root.visible = !P.inside && view.intersectsSphere(sphere);
        if (root.visible) P.c.update(dt, moving ? P.speed : 0);
      }
    },
    dispose() {
      parent.remove(group);
    },
  };
}
