// Shared world definition: used by the server simulation (collision / pathfinding)
// and by the client renderer (so what you see is exactly what you collide with).
// Units are metres. x = east, z = south, y = up. The hero is ~1.75 m tall.

import { DUNGEONS, GLACIER } from './dungeon.js';
// The town map's editable lists live in shared/maps/town.json (edited with /editor on a dev server): buildings, props
// (the tavern's too), decoration, streets, dirt paths, regions, chest spots and enemy spawns. This file exports them
// under their old names; walls, towers, portals, the quay, the pier and the people stay in code.
import TOWN from './maps/town.json' with { type: 'json' };

export const TOWN_MAP = TOWN;
// the wild chests' spots (Sim.placeWildChest)
export const CHEST_SPOTS = TOWN.chestSpots;

// a new version of the map, applied in place (the dev server's editor saves): every list keeps its identity, so code
// that imported them sees the change. The server then rebuilds what it made from them (Sim.reloadTown).
export function applyTownMap(m) {
  for (const k of ['buildings', 'props', 'decor', 'streets', 'dirtPaths', 'regions', 'chestSpots', 'enemySpawns']) {
    if (Array.isArray(m[k])) TOWN[k].splice(0, TOWN[k].length, ...m[k]);
  }
}

// nav-grid resolution
export const CELL = 0.5;
// obstacles are inflated by this when rasterised
export const AGENT_RADIUS = 0.35;

// ---------------------------------------------------------------- zones
export const ZONES = {
  town: {
    name: 'Ravenhold — Lower Town',
    // the town, and the wilds outside the east gate (see REGIONS)
    bounds: { minX: -46, maxX: 152, minZ: -96, maxZ: 96 },
    spawn: { x: 2, z: 4 },
    outdoor: true,
  },
  tavern: {
    name: 'The Drowned Raven — Tavern',
    bounds: { minX: 189, maxX: 207, minZ: -7, maxZ: 7 },
    spawn: { x: 202, z: 4.2 },
    outdoor: false,
    room: { minX: 190, maxX: 206, minZ: -6, maxZ: 6 }, // interior walls
  },
  // the player's house (moved 18 Nov to the old merchant's house on the market square, whose door faces the camera;
  // town.json: portal 'home'). Private: each player who goes in gets their own copy, 'home~<n>' (Sim.homeZone), like a
  // dungeon's; for now it holds the stash (STASH)
  home: {
    name: 'Your House',
    bounds: { minX: 219, maxX: 233, minZ: -6, maxZ: 6 },
    spawn: { x: 226, z: 2.4 },
    outdoor: false,
    room: { minX: 221, maxX: 231, minZ: -4, maxZ: 4 }, // interior walls: 10 × 8 m, like the house outside
  },
  // the Haldane farmhouse (town.json: portal 'farm', on the farm in the Southern Fields): shared, like the tavern, a
  // kitchen with a hearth, for the farmer's quests later
  farm: {
    name: 'Haldane Farmhouse',
    bounds: { minX: 239, maxX: 255, minZ: -7, maxZ: 7 },
    spawn: { x: 247, z: 2.4 },
    outdoor: false,
    room: { minX: 242, maxX: 252, minZ: -4, maxZ: 4 }, // 10 × 8 m, like the farmhouse outside
  },
  // the Exchange: the stone hall on the north side of the square (town.json: portal 'market'), where Hesper Vane the
  // broker keeps the market board (server/market.js). Shared by everyone, like the tavern.
  market: {
    name: 'The Exchange',
    bounds: { minX: 259, maxX: 277, minZ: -7, maxZ: 7 },
    spawn: { x: 268, z: 3.0 },
    outdoor: false,
    room: { minX: 262, maxX: 274, minZ: -4.5, maxZ: 4.5 }, // 12 × 9 m, like the hall outside
  },
  // and one zone per dungeon (shared/maps/dungeons.json): the Hollow Deep, Frostfang Glacier, any made in /editor.
  // Each player who enters one gets a private copy of it.
};

export const dungeonZone = D => ({
  name: D.name,
  bounds: D.bounds,
  spawn: D.start,
  outdoor: false,
  cave: true,
  inside: D.inside,
});

for (const dungeon of Object.values(DUNGEONS)) {
  ZONES[dungeon.key] = dungeonZone(dungeon);
}

// ---------------------------------------------------------------- buildings
// cx/cz = centre, w along x, d along z, floors = storeys (3 m each), style drives visuals.
// door: which facade ('n','s','e','w') and offset along it. portal => enterable.
export const BUILDINGS = TOWN.buildings;

// Day and night: one clock for everyone, kept by the server (Sim.dayPhase) and sent with every snapshot. A whole day
// takes DAY.len real seconds (40 minutes: an in-game hour is 100 s). `keys` say, hour by hour, how far into night (n)
// and how much dawn/dusk light (d) the world is; the client blends the theme's day, dusk and night palettes from them
// and moves the sun across the sky (src/main.js applyLighting).
export const DAY = {
  len: 2400,
  keys: [
    [0, 1, 0],
    [4, 1, 0],
    [5.2, 0.4, 1],
    [6.5, 0, 0],
    [18, 0, 0],
    [19.5, 0.3, 1],
    [21, 1, 0],
    [24, 1, 0],
  ],
};

// at a phase of the day (0 = midnight, 0.5 = noon): [hour, night 0..1, dawn/dusk 0..1]
export function dayLight(phase) {
  const h = (((phase % 1) + 1) % 1) * 24;
  const keys = DAY.keys;
  for (let index = 1; index < keys.length; index++) {
    if (h <= keys[index][0]) {
      const key = keys[index - 1];
      const b = keys[index];
      const t = (h - key[0]) / (b[0] - key[0]);
      const e = t * t * (3 - 2 * t);
      return [h, key[1] + (b[1] - key[1]) * e, key[2] + (b[2] - key[2]) * e];
    }
  }
  return [h, 1, 0];
}

// Door portals: clicking the door walks you there and moves you into the target zone.
export const PORTALS = [
  { id: 'tavern-in', zone: 'town', x: -17, z: -4.6, to: 'tavern', tx: 202, tz: 4.2 },
  { id: 'tavern-out', zone: 'tavern', x: 202, z: 5.8, to: 'town', tx: -17, tz: -3.4 },
  // the old merchant's house's south door, on the market square
  { id: 'home-in', zone: 'town', x: 19, z: -5.1, to: 'home', tx: 226, tz: 2.4 },
  { id: 'home-out', zone: 'home', x: 226, z: 3.8, to: 'town', tx: 19, tz: -4.1 },
  // the farmhouse's south door, on the farmyard
  { id: 'farm-in', zone: 'town', x: 74, z: 61.0, to: 'farm', tx: 247, tz: 2.4 },
  { id: 'farm-out', zone: 'farm', x: 247, z: 3.8, to: 'town', tx: 74, tz: 62.0 },
  // the Exchange's door, on the square beside the clock tower
  { id: 'market-in', zone: 'town', x: -4, z: -17.6, to: 'market', tx: 268, tz: 3.0 },
  { id: 'market-out', zone: 'market', x: 268, z: 4.3, to: 'town', tx: -4, tz: -16.6 },
  // each dungeon's door on the main map (its `mouth`: the cave mouth on the northern edge, the ice cave in Frostfang
  // Ridge, ...) and the way back out, to `outside` (going in makes you a fresh copy of the dungeon)
];

export const dungeonDoors = D => [
  {
    id: `${D.key}-in`,
    zone: 'town',
    x: D.mouth.x,
    z: D.mouth.z,
    to: D.key,
    tx: D.start.x,
    tz: D.start.z,
    dungeon: D.key,
  },
  {
    id: `${D.key}-out`,
    zone: D.key,
    x: D.exit.x,
    z: D.exit.z,
    to: 'town',
    tx: D.outside.x,
    tz: D.outside.z,
    leave: D.key,
  },
];

for (const dungeon of Object.values(DUNGEONS)) {
  PORTALS.push(...dungeonDoors(dungeon));
}

// after the map editor saved the dungeons (shared/dungeon.js applyDungeons): their zones and doors again
export function applyDungeonZones() {
  for (const key of Object.keys(ZONES)) {
    if (ZONES[key].cave && !DUNGEONS[key]) delete ZONES[key];
  }
  for (const dungeon of Object.values(DUNGEONS)) {
    ZONES[dungeon.key] = dungeonZone(dungeon);
  }
  PORTALS.splice(
    0,
    PORTALS.length,
    ...PORTALS.filter(portal => !portal.dungeon && !portal.leave),
    ...Object.values(DUNGEONS).flatMap(dungeonDoors),
  );
}

// ---------------------------------------------------------------- town walls (axis aligned segments)
export const WALLS = [
  { x1: -34, z1: -34, x2: 34, z2: -34 }, // north
  { x1: -34, z1: 34, x2: 34, z2: 34 }, // south
  { x1: 34, z1: -34, x2: 34, z2: -4 }, // east, north of gate
  { x1: 34, z1: 4, x2: 34, z2: 34 }, // east, south of gate
];

export const WALL_THICK = 1.4;
export const WALL_HEIGHT = 4.2;

export const TOWERS = [
  { x: 34, z: -34, r: 2.6 },
  { x: 34, z: 34, r: 2.6 },
  { x: 34, z: -5.2, r: 2.2 },
  { x: 34, z: 5.2, r: 2.2 },
  { x: -35, z: -34, r: 2.2 },
  { x: -35, z: 34, r: 2.2 }, // the quay's ends (drawn on the map before; solid now that the forests outside are open)
];

// west of this is harbour water
export const QUAY_X = -36;

// ---------------------------------------------------------------- streets (render only)
export const STREETS = TOWN.streets;
export const DIRT_PATHS = TOWN.dirtPaths;
export const PIER = { minX: -46, maxX: -36, minZ: 6, maxZ: 9 };

// ---------------------------------------------------------------- props (collision + visuals)
// shape: 'c' circle (r) | 'r' rect (w,d). type drives visuals.
// both zones' props (each has a zone): the town's and the tavern's furniture
export const PROPS = TOWN.props;

// Seated / standing townsfolk (render only, purely decorative for now)
export const NPCS = [
  { zone: 'tavern', x: 195.5, z: -4.9, rot: 0, pose: 'stand', look: 'barkeep' },
  { zone: 'tavern', x: 193.0, z: -0.25, rot: 0, pose: 'sit', look: 'sailor' },
  { zone: 'tavern', x: 194.2, z: 1.25, rot: Math.PI, pose: 'sit', look: 'merchant' },
  { zone: 'tavern', x: 193.0, z: 4.75, rot: Math.PI, pose: 'sit', look: 'sailor2' },
  { zone: 'tavern', x: 199.3, z: 1.1, rot: Math.PI * 0.75, pose: 'sit', look: 'noble' },
  { zone: 'tavern', x: 202.0, z: -2.3, rot: 0.3, pose: 'sit', look: 'sailor' },
  { zone: 'tavern', x: 198.1, z: -2.55, rot: 0, pose: 'sit', look: 'merchant' },
  { zone: 'town', x: 7.2, z: 5.2, rot: 0, pose: 'stand', look: 'merchant' },
  // Hesper Vane the broker, behind her counter (the market board: server/market.js)
  { zone: 'market', x: 268, z: -2.75, rot: 0, pose: 'stand', look: 'noble' },
  { zone: 'town', x: -6.5, z: 5.2, rot: 0, pose: 'stand', look: 'woman' },
  { zone: 'town', x: 6.5, z: 5.2, rot: 0, pose: 'stand', look: 'lapidary' },
  { zone: 'town', x: -6.5, z: -6.5, rot: 0.79, pose: 'stand', look: 'scribe' },
  // at the stall across the well from the scribe // the scribe, test books (dev server only), facing the well // Idony
  // the Lapidary, the gem trader
  { zone: 'town', x: 6.5, z: -6.5, rot: -0.79, pose: 'stand', look: 'glamourer' },
  { zone: 'town', x: 26.3, z: -7.3, rot: Math.PI / 2, pose: 'stand', look: 'smith' },
  { zone: 'town', x: 33, z: -2.4, rot: -Math.PI / 2, pose: 'stand', look: 'guard' },
  { zone: 'town', x: 33, z: 2.4, rot: -Math.PI / 2, pose: 'stand', look: 'guard' },
  { zone: 'town', x: 80, z: 66, rot: Math.PI, pose: 'stand', look: 'woman' }, // the outposts' traders (VENDORS above)
  { zone: 'town', x: 86, z: -9, rot: -Math.PI / 2, pose: 'stand', look: 'guard' },
  { zone: 'town', x: 101, z: -75, rot: 0.6, pose: 'stand', look: 'noble' },
  // quest NPCs (clickable): Act 1's people, from shared/quests.js
  ...Object.entries(QUEST_NPCS_FOR_WORLD).map(([id, n]) => ({
    zone: 'town',
    x: n.x,
    z: n.z,
    rot: n.rot,
    pose: 'stand',
    look: n.look,
    id,
    name: n.name,
  })),
];

// quests, their people and the Act 1 story live in shared/quests.js
import { armsToHand } from './armoury.js';
import {
  QUEST_NPCS as QUEST_NPCS_FOR_WORLD,
  QUESTS as QUESTS_FOR_WORLD,
  ACT1 as ACT1_FOR_WORLD,
  nextMain as nextMainForWorld,
  questState,
  stepOf,
} from './quests.js';
import { litWays, wayById } from './waystones.js';

export { QUESTS, ACT1, QUEST_NPCS } from './quests.js';

// The wilds outside the east gate, in rings: the further from the gate, the tougher it gets.
// Near the gate there are only wolves; bears live far out, in the fields to the south, the hills to the north and
// beyond. Each region is named on the world map (M). r = rough radius in metres, lvl = the levels you meet there.
export const REGIONS = TOWN.regions;

// the region of the wilds a spot is in (the nearest whose circle, a quarter wider, holds it), or null (quests: chests
// opened in a region)
export const regionAt = (x, z) => {
  let best = null;
  let nearestDistance = Infinity;
  for (const region of REGIONS) {
    const distance = Math.hypot(x - region.x, z - region.z);
    if (distance < region.r * 1.25 && distance < nearestDistance) {
      nearestDistance = distance;
      best = region;
    }
  }
  return best;
};

// Enemy spawn points (server-authoritative). pack: creatures of one pack (wolves) or band (bandits) come to each
// other's aid. Groups were made bigger and more frequent (89 -> 130 creatures); bears stay loners.
export const ENEMY_SPAWNS = TOWN.enemySpawns;

// wild-area decoration for the first map: no collision (it doesn't change the nav grid, so every theme plays the same);
// drawn with the Meshy / Blender models in the Dark fantasy theme only. rot in radians, s = size multiplier
export const DECOR = TOWN.decor;

// vendors: talk within ~4 m
export const VENDORS = [
  { id: 'smith', name: 'Oswin the Smith', kind: 'gear', x: 26.3, z: -7.3, npc: 'smith' },
  { id: 'herbalist', name: 'Mira the Herbalist', kind: 'potions', x: -6.5, z: 5.2, npc: 'woman' },
  { id: 'lapidary', name: 'Idony the Lapidary', kind: 'gems', x: 6.5, z: 5.2, npc: 'lapidary' },
  // the scribe: every skill book (shared/books.js bookStock), DEV_PRICE each. Only on a RAVENHOLD_DEV=1 server:
  // elsewhere he isn't drawn and sells nothing
  { id: 'scribe', name: 'Aldric the Scribe', kind: 'books', x: -6.5, z: -6.5, npc: 'scribe', dev: 1 },
  // moves one item's look onto another (shared/looks.js)
  { id: 'glamourer', name: 'Sabine the Glamourer', kind: 'looks', x: 6.5, z: -6.5, npc: 'glamourer' },
  // the market board (server/market.js), in the Exchange
  { id: 'broker', name: 'Hesper Vane, Broker', kind: 'market', zone: 'market', x: 268, z: -2.75, npc: 'noble' },
  { id: 'board', name: 'Bounty Board', kind: 'board', x: 31, z: 8.2 },
  // the outposts' traders (shared/waystones.js): potions at the farm and the shrine, the smith's stock at the watch
  // post
  { id: 'farmcook', name: "Wenna, the Farm's Cook", kind: 'potions', x: 80, z: 66, npc: 'woman' },
  { id: 'quartermaster', name: 'Quartermaster Rusk', kind: 'gear', x: 86, z: -9, npc: 'guard' },
  // the bounty board (shared/bounty.js): on the open ground just inside the east gate, south of it, facing south
  // towards the town square's road (solid: the `board` prop in shared/maps/town.json)
  { id: 'pilgrim', name: 'Brother Cole, Pilgrim', kind: 'potions', x: 101, z: -75, npc: 'noble' },
  // the gem trader: three skill gems for one new one (shared/gems.js tradeGems), at the stall east of the well, Mira's
  // mirror
];

// the stash chest: in your house, against the back wall; click it to open your stash (shared/items.js)
export const STASH = { id: 'stash', name: 'Stash', kind: 'stash', zone: 'home', x: 226, z: -3.1, r: 0, w: 1.3, d: 0.8 };

// the house's furniture (drawn in src/render/world/rooms/player-house.js, painted on the maps, and solid):
// [type, x, z, w, d]
export const HOME_PROPS = [
  ['bed', 229.4, -2.6, 1.6, 2.3],
  ['table', 223.6, -0.2, 1.6, 1.0],
  ['hearth', 221.6, -2.4, 0.9, 2.0],
  ['shelf', 223.2, -3.6, 2.0, 0.5],
  ['chair', 223.6, 0.75, 0.5, 0.5],
];

// the farmhouse's furniture [type, x, z, w, d] (src/render/world/rooms/farmhouse-and-exchange.js; the Poly Haven
// table, chairs and bookshelf): they block the way like the house's
export const FARM_PROPS = [
  ['hearth', 242.6, -1.6, 0.9, 2.0],
  ['table', 247.0, -1.0, 2.4, 1.1],
  ['chair', 246.3, 0.05, 0.5, 0.5],
  ['chair', 247.7, 0.05, 0.5, 0.5],
  ['chair', 245.4, -2.4, 0.5, 0.5],
  ['shelf', 249.6, -3.6, 1.4, 0.6],
  ['barrels', 251.2, -3.2, 1.2, 1.2],
  ['sacks', 251.3, 0.6, 1.0, 1.6],
];

// the Exchange's furniture [type, x, z, w, d] (src/render/world/rooms/farmhouse-and-exchange.js): the broker's
// counter, her shelves, a
// hearth, a table of wares, crates, barrels and sacks; solid like the farmhouse's
export const MARKET_PROPS = [
  ['counter', 268, -1.7, 3.6, 0.7],
  ['hearth', 262.6, -0.8, 0.9, 2.0],
  ['shelf', 265.2, -4.1, 1.4, 0.6],
  ['shelf', 270.8, -4.1, 1.4, 0.6],
  ['barrels', 273.0, -3.4, 1.2, 1.2],
  ['sacks', 273.1, 1.2, 1.0, 1.6],
  ['crates', 263.6, 3.0, 1.3, 1.3],
  ['table', 265.6, 1.4, 1.8, 0.9],
];

// ---------------------------------------------------------------- water
// the lakes, ponds and bogs (town.json props of type 'water'; a lake, a pond): an ellipse w x d with a wavering shore.
// waterRim(p, a): the shore's distance from the middle at angle a, as a share of the ellipse's; inWater(p, x, z, m):
// whether (x, z) is within the shore grown by m metres (shrunk if m < 0). The walk grid and the client's water both use
// these.
export const waterRim = (p, a) =>
  1 + 0.08 * Math.sin(3 * a + p.x) + 0.05 * Math.sin(5 * a + p.z * 1.3) + 0.025 * Math.sin(9 * a + p.x * 0.7);

export const inWater = (p, x, z, m = 0) => {
  if (p.pts) return streamDist(p, x, z) < m;
  const u = (x - p.x) / (p.w / 2);
  const v = (z - p.z) / (p.d / 2);
  return Math.hypot(u, v) < waterRim(p, Math.atan2(v, u)) * (1 + (m / Math.min(p.w, p.d)) * 2);
};

// a stream (kind 'stream'): its course through the points pts (a smooth curve through them, a point every half metre,
// each [x, z, distance along, half width]); its width (width) wavers along it; x, z, w, d are the box round it (for the
// editor). streamDist: how far (x, z) is outside its banks (< 0: in it)
const SPATH = new WeakMap();

export function streamPath(p) {
  if (SPATH.has(p)) return SPATH.get(p);
  const P = p.pts;
  const out = [];
  let L = 0;
  let px = null;
  let pz = null;
  for (let index = 0; index < P.length - 1; index++) {
    const p0 = P[Math.max(0, index - 1)];
    const p1 = P[index];
    const p2 = P[index + 1];
    const p3 = P[Math.min(P.length - 1, index + 2)];
    const n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 0.5));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const cr = (a, b, c, d) =>
        0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
      const x = cr(p0[0], p1[0], p2[0], p3[0]);
      const z = cr(p0[1], p1[1], p2[1], p3[1]);
      if (px !== null) L += Math.hypot(x - px, z - pz);
      px = x;
      pz = z;
      out.push([x, z, L, (p.width / 2) * (1 + 0.16 * Math.sin(L * 0.42 + p.pts[0][0]) + 0.09 * Math.sin(L * 1.27))]);
    }
  }
  const e = P[P.length - 1];
  L += Math.hypot(e[0] - px, e[1] - pz);
  out.push([e[0], e[1], L, p.width / 2]);
  SPATH.set(p, out);
  return out;
}

export function streamDist(p, x, z) {
  const S = streamPath(p);
  let best = Infinity;
  for (let index = 0; index < S.length - 1; index++) {
    const a = S[index];
    const b = S[index + 1];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l2 = dx * dx + dz * dz || 1e-6;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
    const d = Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) - (a[3] + (b[3] - a[3]) * t);
    if (d < best) best = d;
  }
  return best;
}

// ---------------------------------------------------------------- nav grid
export function buildGrid(zoneId) {
  const z = ZONES[zoneId];
  const bounds = z.bounds;
  const cols = Math.ceil((bounds.maxX - bounds.minX) / CELL);
  const rows = Math.ceil((bounds.maxZ - bounds.minZ) / CELL);
  const blocked = new Uint8Array(cols * rows);
  const R = AGENT_RADIUS;

  const rect = (minX, maxX, minZ, maxZ) => {
    const c0 = Math.max(0, Math.floor((minX - R - bounds.minX) / CELL));
    const c1 = Math.min(cols - 1, Math.floor((maxX + R - bounds.minX) / CELL));
    const r0 = Math.max(0, Math.floor((minZ - R - bounds.minZ) / CELL));
    const r1 = Math.min(rows - 1, Math.floor((maxZ + R - bounds.minZ) / CELL));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        blocked[r * cols + c] = 1;
      }
    }
  };
  const circle = (x, zz, rad) => {
    const rr = rad + R;
    const c0 = Math.max(0, Math.floor((x - rr - bounds.minX) / CELL));
    const c1 = Math.min(cols - 1, Math.floor((x + rr - bounds.minX) / CELL));
    const r0 = Math.max(0, Math.floor((zz - rr - bounds.minZ) / CELL));
    const r1 = Math.min(rows - 1, Math.floor((zz + rr - bounds.minZ) / CELL));
    for (let r = r0; r <= r1; r++) {
      for (let c = c0; c <= c1; c++) {
        const px = bounds.minX + (c + 0.5) * CELL;
        const pz = bounds.minZ + (r + 0.5) * CELL;
        if ((px - x) ** 2 + (pz - zz) ** 2 <= rr * rr) blocked[r * cols + c] = 1;
      }
    }
  };

  if (zoneId === 'town') {
    for (const building of BUILDINGS) {
      rect(
        building.cx - building.w / 2,
        building.cx + building.w / 2,
        building.cz - building.d / 2,
        building.cz + building.d / 2,
      );
    }
    const t = WALL_THICK / 2;
    for (const wall of WALLS) {
      rect(
        Math.min(wall.x1, wall.x2) - t,
        Math.max(wall.x1, wall.x2) + t,
        Math.min(wall.z1, wall.z2) - t,
        Math.max(wall.z1, wall.z2) + t,
      );
    }
    for (const tower of TOWERS) {
      circle(tower.x, tower.z, tower.r);
    }
    // water west of the quay (except the pier)
    rect(bounds.minX, QUAY_X - R - 0.01, bounds.minZ, PIER.minZ - R * 2 - 0.01);
    rect(bounds.minX, QUAY_X - R - 0.01, PIER.maxZ + R * 2 + 0.01, bounds.maxZ);
    rect(bounds.minX, PIER.minX - R * 2, PIER.minZ, PIER.maxZ);
    // the forests north and south of the walls are walkable; the quay-end towers close the shore past the walls' west
    // ends
  } else if (z.cave) {
    // a dungeon: solid rock except its chambers and tunnels
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        blocked[r * cols + c] = z.inside(bounds.minX + (c + 0.5) * CELL, bounds.minZ + (r + 0.5) * CELL, R) ? 0 : 1;
      }
    }
  } else {
    const room = z.room;
    rect(bounds.minX, room.minX, bounds.minZ, bounds.maxZ);
    rect(room.maxX, bounds.maxX, bounds.minZ, bounds.maxZ);
    rect(bounds.minX, bounds.maxX, bounds.minZ, room.minZ);
    rect(bounds.minX, bounds.maxX, room.maxZ, bounds.maxZ);
  }
  // the stash chest
  if (zoneId === STASH.zone) {
    rect(STASH.x - STASH.w / 2, STASH.x + STASH.w / 2, STASH.z - STASH.d / 2, STASH.z + STASH.d / 2);
  }
  if (zoneId === 'home') {
    for (const [, x, z, w, d] of HOME_PROPS) {
      rect(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
    }
  }
  if (zoneId === 'farm') {
    for (const [, x, z, w, d] of FARM_PROPS) {
      rect(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
    }
  }
  if (zoneId === 'market') {
    for (const [, x, z, w, d] of MARKET_PROPS) {
      rect(x - w / 2, x + w / 2, z - d / 2, z + d / 2);
    }
  }
  for (const p of PROPS) {
    // ("pass": walked through, e.g. the farm's fields)
    if (p.zone !== zoneId || p.pass) continue;
    if (p.type === 'water') {
      // the water, from about half a metre in from the shore (the hero wades the edge)
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const x = bounds.minX + (c + 0.5) * CELL;
          const zz = bounds.minZ + (r + 0.5) * CELL;
          if (Math.abs(x - p.x) < p.w && Math.abs(zz - p.z) < p.d && inWater(p, x, zz, R - (p.pts ? 0.35 : 0.5))) {
            blocked[r * cols + c] = 1;
          }
        }
      }
      continue;
    }
    if (p.shape === 'c') circle(p.x, p.z, p.r);
    else rect(p.x - p.w / 2, p.x + p.w / 2, p.z - p.d / 2, p.z + p.d / 2);
  }
  // a jetty's deck ("walk": walkable over the water under it)
  for (const p of PROPS) {
    if (p.zone === zoneId && p.walk) {
      const c0 = Math.max(0, Math.floor((p.x - p.w / 2 - bounds.minX) / CELL));
      const c1 = Math.min(cols - 1, Math.floor((p.x + p.w / 2 - bounds.minX) / CELL));
      const r0 = Math.max(0, Math.floor((p.z - p.d / 2 - bounds.minZ) / CELL));
      const r1 = Math.min(rows - 1, Math.floor((p.z + p.d / 2 - bounds.minZ) / CELL));
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          blocked[r * cols + c] = 0;
        }
      }
    }
  }
  // keep portal cells walkable so the hero can reach the door
  for (const portal of PORTALS) {
    if (portal.zone === zoneId) {
      const c = Math.floor((portal.x - bounds.minX) / CELL);
      const r = Math.floor((portal.z - bounds.minZ) / CELL);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const rr = r + dr;
          const cc = c + dc;
          if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) blocked[rr * cols + cc] = 0;
        }
      }
    }
  }
  return { zoneId, cols, rows, minX: bounds.minX, minZ: bounds.minZ, blocked };
}

// ---------------------------------------------------------------- where a player's quests send them next
// For each quest under way (in story order), the places its current step points at:
//   reach -> the spot; talk -> the person; collect -> each item still lying out; escort -> the destination;
//   kill / loot -> the regions where those creatures live; ready to hand in -> the person who takes it.
// Each target: { q, title, x, z, r, label, kind }. Used by the world map, the minimap and the guide arrow.
export const regionsOf = (kinds, lvl) => {
  const out = [];
  for (const enemySpawn of ENEMY_SPAWNS) {
    if (kinds.includes(enemySpawn.kind)) {
      const r = REGIONS.reduce(
        (b, R) => {
          const d = Math.hypot(enemySpawn.x - R.x, enemySpawn.z - R.z) / R.r;
          return d < b.d ? { R, d } : b;
        },
        { R: null, d: 1.6 },
      ).R;
      if (r && !out.includes(r)) out.push(r);
    }
  }
  // where the creatures live in several places, keep the ones whose levels suit the quest
  const off = R => Math.max(0, R.lvl[0] - lvl, lvl - R.lvl[1]);
  const best = Math.min(...out.map(off));
  return out.filter(R => off(R) <= best + 1);
};

export function questTargets(p) {
  const out = [];
  for (const id of ACT1_FOR_WORLD) {
    const Q = QUESTS_FOR_WORLD[id];
    const st = questState(p, id);
    if (st !== 'active' && st !== 'ready') continue;
    const add = (x, z, label, kind, r = 2) =>
      // main: the story's (gold), the rest silver
      out.push({ q: id, title: Q.title, x, z, r, label, kind, ...(Q.main && { main: 1 }) });
    if (st === 'ready') {
      const N = QUEST_NPCS_FOR_WORLD[Q.to];
      if (N) add(N.x, N.z, `Return to ${N.name}`, 'turnin');
      continue;
    }
    const s = stepOf(p, id);
    if (!s) continue;
    if (s.type === 'reach') {
      add(s.x, s.z, s.place || s.text, 'reach', s.r || 2);
    } else if (s.type === 'talk') {
      const N = QUEST_NPCS_FOR_WORLD[s.npc];
      add(N.x, N.z, `Talk to ${N.name}`, 'talk');
    } else if (s.type === 'arms') {
      // (only once you carry some)
      const N = QUEST_NPCS_FOR_WORLD[Q.to];
      if (armsToHand(p).length) add(N.x, N.z, `Hand arms over to ${N.name}`, 'talk');
    } else if (s.type === 'collect' && !s.zone) {
      s.spots.forEach(([x, z], index) => {
        if (!p.qstate[id]?.got?.includes(index)) add(x, z, s.item, 'collect', 1.5);
      });
    } else if (s.type === 'escort') {
      const [x, z] = s.path[s.path.length - 1];
      add(x, z, s.text, 'escort', 3);
    } else if (s.type === 'dungeon' && s.ev === 'enter') {
      // the dungeon's door
      const D = s.dk === 'cave' ? Object.values(DUNGEONS).find(dungeon => dungeon.key === 'cave') : GLACIER;
      if (D?.mouth) {
        add(D.mouth.x, D.mouth.z, s.dk === 'cave' ? 'The Hollow Deep' : 'The ice cave on Frostfang Ridge', 'reach', 3);
      }
    }
    // the rebuilt questline's steps: your house, the vendors and the forge, and chests in a region
    else if (
      s.type === 'home' ||
      (s.type === 'stash' && p.zone === 'town') ||
      (s.type === 'collect' && s.zone === 'home' && p.zone === 'town')
    ) {
      const portal = PORTALS.find(portal => portal.id === 'home-in');
      if (portal) add(portal.x, portal.z, 'Your house', 'reach', 2);
    } else if (s.type === 'buy' || s.type === 'sell') {
      const vendor = VENDORS.find(vendor => vendor.id === 'herbalist');
      if (vendor) add(vendor.x, vendor.z, 'Mira the Herbalist', 'talk');
    } else if (s.type === 'salvage' || s.type === 'forge') {
      const vendor = VENDORS.find(vendor => vendor.id === 'smith');
      if (vendor) add(vendor.x, vendor.z, 'Oswin the Smith', 'talk');
    } else if (s.type === 'way') {
      // (shared/waystones.js)
      const W = wayById(s.id);
      if (W) add(W.x, W.z, `The waystone at ${W.name}`, 'reach', 2);
    } else if (s.type === 'travel') {
      const W =
        litWays(p)
          .filter(w => w.id !== 'town')
          .pop() || wayById('town');
      add(W.x, W.z, 'A lit waystone', 'reach', 2);
    } else if (s.type === 'chest' && s.region) {
      const region = REGIONS.find(region => region.id === s.region);
      if (region) add(region.x, region.z, s.text, 'hunt', region.r);
    } else if (s.kinds) {
      for (const R of regionsOf(s.kinds, Q.level)) {
        add(R.x, R.z, s.text, 'hunt', R.r);
      }
    }
  }
  // between story missions: the next one's giver, once it is offered, so the story always shows you where to go
  {
    const nm = nextMainForWorld(p);
    const Q = nm && QUESTS_FOR_WORLD[nm];
    const N = Q && QUEST_NPCS_FOR_WORLD[Q.from];
    if (N && questState(p, nm) === 'offer' && !out.some(t => t.main)) {
      out.push({
        q: nm,
        title: Q.title,
        x: N.x,
        z: N.z,
        r: 2,
        label: `Talk to ${N.name}`,
        kind: 'talk',
        main: 1,
        offer: 1,
      });
    }
  }
  // the bounty board's contracts (shared/bounty.js): the creatures' region, the hunted one where it was last seen
  // (p.hunt, or its spawn), or the board once a contract is fulfilled
  for (const c of p.bounty?.taken || []) {
    const add = (x, z, label, kind, r = 2) => out.push({ q: 'b:' + c.id, title: c.title, x, z, r, label, kind });
    if (c.done) {
      const vendor = VENDORS.find(vendor => vendor.kind === 'board');
      if (vendor) add(vendor.x, vendor.z, 'Claim at the Bounty Board', 'turnin');
    } else if (c.t === 'hunt') {
      const [x, z] = p.hunt || [c.sx, c.sz];
      add(x, z, c.name, 'hunt', 3);
    } else {
      for (const R of regionsOf([c.k], c.lvl)) {
        add(R.x, R.z, `${c.got || 0} / ${c.n}`, 'hunt', R.r);
      }
    }
  }
  return out;
}
