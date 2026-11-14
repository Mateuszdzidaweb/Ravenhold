// The Hollow Deep: the first dungeon, a cave reached through a cave mouth on the northern edge of the map.
// Shared by the server (walkable grid, monsters, the boss) and the client (the rock you see is what you collide with).
//   - Each player who enters gets a private copy (zone 'cave~<n>' on the server; the client only ever sees 'cave').
//   - Its monsters never respawn. Kill them all and the boss rises in the last chamber.
//   - Monsters are the entering player's level, the boss two above; dying puts you outside the cave mouth, and
//     going in again starts it afresh.
// Units are metres; the cave sits far east of everything else so its coordinates never meet the town's.
//
// The dungeons (14 Nov 2026): DUNGEONS lists every one by its zone, so the sim, the server and the client ask
// "is this a dungeon, and which?" instead of checking for 'cave'. The second, Frostfang Glacier, is in
// shared/glacier.js. A dungeon has: key/zone, name, minLevel, bounds, rooms, tunnels, start, exit, mouth (its door
// on the main map), packs, boss, and an `inside(x, z, margin)` test for its walkable space. The second is Frostfang
// Glacier (shared/glacier.js).
import { insideShape } from './dshape.js';
import { GLACIER, inGlacier } from './glacier.js';

// chambers (circles) joined by tunnels (capsules: a segment and a width). The main way runs east from the mouth to the
// throne; three side branches (the pit and nest, the pool, the ossuary) hold a cave bear each. Monsters live in the
// tunnels too (TUNNEL_LIVES), so there is no quiet walk between fights.
const ROOMS = [
  { id: 'mouth', x: 310, z: 0, r: 6.5 },
  { id: 'den', x: 334, z: -10, r: 8 },
  { id: 'shrine', x: 356, z: 8, r: 9 },
  { id: 'pit', x: 344, z: 31, r: 7.5 },
  { id: 'nest', x: 336, z: 51, r: 8 },
  { id: 'hall', x: 382, z: -6, r: 8.5 },
  { id: 'crossing', x: 404, z: -22, r: 9 },
  { id: 'pool', x: 381, z: -38, r: 8 },
  { id: 'gallery', x: 431, z: -10, r: 10 },
  { id: 'ossuary', x: 431, z: 19, r: 8 },
  { id: 'ante', x: 457, z: -6, r: 7 },
  // the deep half (made bigger again the same day): a loop with two ways to the gate, and the throne beyond it
  { id: 'hub', x: 484, z: 4, r: 10 },
  { id: 'catacomb', x: 468, z: -34, r: 8.5 },
  { id: 'forge', x: 498, z: -30, r: 9 },
  { id: 'mine', x: 444, z: 42, r: 8 },
  { id: 'lake', x: 468, z: 54, r: 11 },
  { id: 'grotto', x: 500, z: 38, r: 9 },
  { id: 'gate', x: 522, z: 6, r: 7.5 },
  { id: 'throne', x: 552, z: 4, r: 14 },
];
const TUNNELS = [
  { x1: 314, z1: 0, x2: 330, z2: -8, w: 4.2 },     // mouth - den
  { x1: 339, z1: -6, x2: 351, z2: 5, w: 3.8 },     // den - shrine
  { x1: 353, z1: 15, x2: 346, z2: 25, w: 3.6 },    // shrine - pit
  { x1: 342, z1: 37, x2: 338, z2: 45, w: 3.4 },    // pit - nest
  { x1: 363, z1: 5, x2: 377, z2: -4, w: 4.2 },     // shrine - hall
  { x1: 388, z1: -11, x2: 398, z2: -18, w: 4.4 },  // hall - crossing
  { x1: 397, z1: -27, x2: 387, z2: -34, w: 3.8 },  // crossing - pool
  { x1: 412, z1: -19, x2: 422, z2: -13, w: 4.6 },  // crossing - gallery
  { x1: 431, z1: -1, x2: 431, z2: 12, w: 3.8 },    // gallery - ossuary
  { x1: 440, z1: -9, x2: 451, z2: -7, w: 4.4 },    // gallery - antechamber
  { x1: 463, z1: -5, x2: 475, z2: 1, w: 5 },       // antechamber - hub
  { x1: 459, z1: -13, x2: 465, z2: -26, w: 4 },    // antechamber - catacomb
  { x1: 476, z1: -33, x2: 489, z2: -31, w: 4 },    // catacomb - forge
  { x1: 504, z1: -23, x2: 517, z2: 0, w: 4.4 },    // forge - gate
  { x1: 494, z1: 5, x2: 515, z2: 6, w: 4.6 },      // hub - gate
  { x1: 435, z1: 26, x2: 441, z2: 35, w: 3.8 },    // ossuary - mine
  { x1: 451, z1: 45, x2: 458, z2: 49, w: 4 },      // mine - lake
  { x1: 478, z1: 50, x2: 492, z2: 43, w: 4 },      // lake - grotto
  { x1: 497, z1: 30, x2: 489, z2: 13, w: 4 },      // grotto - hub
  { x1: 529, z1: 6, x2: 539, z2: 5, w: 5.5 },      // gate - throne
];
// who lives in each chamber: [kind, how many]; 'up' = levels above the player (the cave bears)
// counts raised on 14 Nov 2026 ("bigger groups"): wolves and cultists ×1.6 in the chambers, ×1.5 in the tunnels
const LIVES = {
  den: [['cave_wolf', 10]],
  shrine: [['cultist', 7], ['cave_wolf', 4]],
  pit: [['cave_bear', 1, 1], ['cave_wolf', 5]],
  nest: [['cave_wolf', 8]],
  hall: [['cultist', 7], ['cave_wolf', 4]],
  crossing: [['cave_wolf', 10]],
  pool: [['cave_bear', 1, 1], ['cultist', 7]],
  gallery: [['cultist', 5], ['cave_wolf', 5], ['brute', 1]],
  ossuary: [['cave_bear', 1, 1], ['cave_wolf', 7]],
  ante: [['cultist', 7], ['brute', 1]],
  hub: [['cultist', 7], ['cave_wolf', 5], ['brute', 1]],
  catacomb: [['cultist', 5], ['cave_wolf', 4], ['brute', 1]],
  forge: [['cultist', 8], ['brute', 1]],
  mine: [['cave_wolf', 7], ['brute', 1]],
  lake: [['cave_wolf', 8], ['cave_bear', 1, 1]],
  grotto: [['cultist', 5], ['cave_wolf', 5]],
  gate: [['brute', 2], ['cultist', 4]],
};
// who lurks in each tunnel, in the order of TUNNELS (13 Nov 2026: "monsters everywhere, not just in chambers").
// They stand along the middle of the tunnel, away from both ends, and fight as their own pack.
const TUNNEL_LIVES = [
  [['cave_wolf', 3]],                       // mouth - den
  [['cave_wolf', 3]],                       // den - shrine
  [['cultist', 3]],                         // shrine - pit
  [['cave_wolf', 3]],                       // pit - nest
  [['cultist', 3], ['cave_wolf', 2]],       // shrine - hall
  [['cave_wolf', 5]],                       // hall - crossing
  [['cultist', 3]],                         // crossing - pool
  [['cultist', 3], ['cave_wolf', 2]],       // crossing - gallery
  [['cave_wolf', 5]],                       // gallery - ossuary
  [['cultist', 5]],                         // gallery - antechamber
  [['cultist', 3], ['cave_wolf', 3]],       // antechamber - hub
  [['cave_wolf', 5]],                       // antechamber - catacomb
  [['cultist', 5]],                         // catacomb - forge
  [['brute', 1], ['cultist', 5]],           // forge - gate (the long one)
  [['cave_wolf', 5], ['cultist', 2]],       // hub - gate
  [['cave_wolf', 5]],                       // ossuary - mine
  [['cave_wolf', 3]],                       // mine - lake
  [['cultist', 3], ['cave_wolf', 2]],       // lake - grotto
  [['brute', 1], ['cave_wolf', 3]],         // grotto - hub
  [['cultist', 3]],                         // gate - throne
];

export const CAVE = {
  key: 'cave', zone: 'cave', name: 'The Hollow Deep', minLevel: 1,
  bounds: { minX: 296, maxX: 574, minZ: -52, maxZ: 72 },
  rooms: ROOMS, tunnels: TUNNELS,
  // the way out: a portal just inside the mouth; outside, the cave mouth on the main map
  exit: { x: 305.5, z: 0 }, start: { x: 310.5, z: 0 },
  mouth: { x: 44, z: -91 },   // where the entrance stands on the main map
  outside: { x: 44, z: -88 }, // where you stand when you come out (or die in it)
  packs: [],                  // filled below from LIVES; levels are set when a copy is made
  boss: { kind: 'hollow_king', x: 557, z: 4, up: 2 },
};

// is (x, z) inside the cave's open space, with `margin` metres to spare?
export const inCave = (x, z, margin = 0) => insideShape(CAVE.rooms, CAVE.tunnels, x, z, margin);

// a private copy's zone name on the server, and the plain zone it is a copy of
export const baseZone = z => (typeof z === 'string' && z.includes('~')) ? z.slice(0, z.indexOf('~')) : z;
// each chamber's creatures, spread through it out towards the walls, and each tunnel's along its length
// (seeded: the same spots every time, on the server and in tests)
{ let seed = 4242; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const taken = [], free = (x, z) => inCave(x, z, 0.9) && taken.every(([p, q]) => Math.hypot(p - x, q - z) >= 1.5);
  const snap = v => Math.round(v * 2) / 2;
  for (const [room, list] of Object.entries(LIVES)) {
    const r = ROOMS.find(q => q.id === room);
    for (const [kind, n, up] of list) {
      const pts = [];
      for (let tries = 0; tries < 400 && pts.length < n; tries++) {
        const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r.r * 0.8, x = snap(r.x + Math.cos(a) * d), z = snap(r.z + Math.sin(a) * d);
        if (free(x, z)) { pts.push([x, z]); taken.push([x, z]); }
      }
      CAVE.packs.push({ kind, pack: room, pts, ...(up ? { up } : {}) });
    }
  }
  TUNNEL_LIVES.forEach((list, ti) => {
    const t = TUNNELS[ti], dx = t.x2 - t.x1, dz = t.z2 - t.z1, L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L;
    for (const [kind, n] of list) {
      const pts = [];
      for (let tries = 0; tries < 400 && pts.length < n; tries++) {
        const k = 0.2 + rnd() * 0.6, side = (rnd() * 2 - 1) * Math.max(0, t.w / 2 - 1), x = snap(t.x1 + dx * k + nx * side), z = snap(t.z1 + dz * k + nz * side);
        if (free(x, z)) { pts.push([x, z]); taken.push([x, z]); }
      }
      CAVE.packs.push({ kind, pack: 't' + ti, pts });
    }
  });
}

export const CAVE_MONSTERS = CAVE.packs.reduce((n, p) => n + p.pts.length, 0) || 0;
CAVE.inside = inCave; CAVE.total = CAVE_MONSTERS;
GLACIER.inside = inGlacier; GLACIER.total = GLACIER.packs.reduce((n, p) => n + p.pts.length, 0);
export const DUNGEONS = { cave: CAVE, glacier: GLACIER };
// the dungeon a zone belongs to ('cave', 'cave~3', 'glacier~7' ...), or null
export const dungeonOf = zone => DUNGEONS[baseZone(zone)] || null;
export { GLACIER, inGlacier };
