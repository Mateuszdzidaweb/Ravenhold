// Shared world definition: used by the server simulation (collision / pathfinding)
// and by the client renderer (so what you see is exactly what you collide with).
// Units are metres. x = east, z = south, y = up. The hero is ~1.75 m tall.

import { CAVE, inCave, GLACIER, inGlacier } from './dungeon.js';

export const CELL = 0.5;          // nav-grid resolution
export const AGENT_RADIUS = 0.35; // obstacles are inflated by this when rasterised

// ---------------------------------------------------------------- zones
export const ZONES = {
  town: {
    name: 'Ravenhold — Lower Town',
    bounds: { minX: -46, maxX: 152, minZ: -96, maxZ: 96 }, // the town, and the wilds outside the east gate (see REGIONS)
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
  // the first dungeon (shared/dungeon.js): each player who enters gets a private copy of it
  cave: { name: CAVE.name, bounds: CAVE.bounds, spawn: CAVE.start, outdoor: false, cave: true, inside: inCave },
  // the second, Frostfang Glacier (shared/glacier.js), level 15 and up: an ice world under an open sky
  glacier: { name: GLACIER.name, bounds: GLACIER.bounds, spawn: GLACIER.start, outdoor: false, cave: true, inside: inGlacier },
};

// ---------------------------------------------------------------- buildings
// cx/cz = centre, w along x, d along z, floors = storeys (3 m each), style drives visuals.
// door: which facade ('n','s','e','w') and offset along it. portal => enterable.
export const BUILDINGS = [
  { id: 'tavern', name: 'The Drowned Raven', cx: -17, cz: -9.5, w: 12, d: 9, floors: 2, style: 'timber',
    roof: 0xa4462b, shutter: 0x2f5a3a, door: { side: 's', at: 0 }, portal: 'tavern', sign: true },
  { id: 'warehouse', cx: -27, cz: -17, w: 6, d: 10, floors: 2, style: 'stone', roof: 0x8e4a33, shutter: 0x4a3a2a, door: { side: 'e', at: 2 } },
  { id: 'hall', cx: 0, cz: -23, w: 11, d: 10, floors: 3, style: 'stone', roof: 0x55606a, shutter: 0x2c3e5a, door: { side: 's', at: -3 } },
  { id: 'tower', cx: 0, cz: -16, w: 4.4, d: 4.4, floors: 5, style: 'tower', roof: 0x55606a, door: { side: 's', at: 0 } },
  { id: 'merchant', cx: 17, cz: -10, w: 10, d: 9, floors: 2, style: 'timber', roof: 0xb4532f, shutter: 0x2b4a7a, door: { side: 's', at: 2 } },
  { id: 'smithy', cx: 27.5, cz: -11, w: 6, d: 6, floors: 1, style: 'stone', roof: 0x7a4a30, shutter: 0x3a2a1a, door: { side: 's', at: 0 }, chimneySmoke: true },
  { id: 'houseA', cx: -17, cz: 10, w: 10, d: 8, floors: 2, style: 'plaster', roof: 0xa9502e, shutter: 0x6a2f2a, door: { side: 'n', at: 1 } },
  { id: 'houseC', cx: 17, cz: 11, w: 9, d: 8, floors: 2, style: 'timber', roof: 0x9c4429, shutter: 0x2f5a3a, door: { side: 'n', at: -1 } },
  { id: 'houseD', cx: -9, cz: 23, w: 8, d: 7, floors: 2, style: 'plaster', roof: 0xb05a33, shutter: 0x2b4a7a, door: { side: 'n', at: 0 } },
  { id: 'houseE', cx: 9, cz: 24, w: 8, d: 8, floors: 3, style: 'timber', roof: 0xa04a2c, shutter: 0x6a2f2a, door: { side: 'n', at: 0 } },
  { id: 'houseF', cx: -26, cz: 23, w: 7, d: 8, floors: 2, style: 'stone', roof: 0x8f4b30, shutter: 0x2f5a3a, door: { side: 'n', at: 0 } },
  { id: 'houseG', cx: 26, cz: 24, w: 8, d: 7, floors: 2, style: 'plaster', roof: 0xb4532f, shutter: 0x2c3e5a, door: { side: 'w', at: 0 } },
];

// Day and night (13 Nov 2026): one clock for everyone, kept by the server (Sim.dayPhase) and sent with every snapshot.
// A whole day takes DAY.len real seconds (40 minutes: an in-game hour is 100 s). `keys` say, hour by hour, how far
// into night (n) and how much dawn/dusk light (d) the world is; the client blends the theme's day, dusk and night
// palettes from them and moves the sun across the sky (src/main.js applyLighting).
export const DAY = {
  len: 2400,
  keys: [[0, 1, 0], [4, 1, 0], [5.2, 0.4, 1], [6.5, 0, 0], [18, 0, 0], [19.5, 0.3, 1], [21, 1, 0], [24, 1, 0]],
};
// at a phase of the day (0 = midnight, 0.5 = noon): [hour, night 0..1, dawn/dusk 0..1]
export function dayLight(phase) {
  const h = ((phase % 1) + 1) % 1 * 24, K = DAY.keys;
  for (let i = 1; i < K.length; i++) if (h <= K[i][0]) { const a = K[i - 1], b = K[i], t = (h - a[0]) / (b[0] - a[0]), e = t * t * (3 - 2 * t);
    return [h, a[1] + (b[1] - a[1]) * e, a[2] + (b[2] - a[2]) * e]; }
  return [h, 1, 0];
}

// Door portals: clicking the door walks you there and moves you into the target zone.
export const PORTALS = [
  { id: 'tavern-in', zone: 'town', x: -17, z: -4.6, to: 'tavern', tx: 202, tz: 4.2 },
  { id: 'tavern-out', zone: 'tavern', x: 202, z: 5.8, to: 'town', tx: -17, tz: -3.4 },
  // the cave mouth on the northern edge, and the way back out (going in makes you a fresh copy of the cave)
  { id: 'cave-in', zone: 'town', x: CAVE.mouth.x, z: CAVE.mouth.z, to: 'cave', tx: CAVE.start.x, tz: CAVE.start.z, dungeon: 'cave' },
  { id: 'cave-out', zone: 'cave', x: CAVE.exit.x, z: CAVE.exit.z, to: 'town', tx: CAVE.mouth.x, tz: CAVE.mouth.z + 3, leave: 'cave' },
  // Frostfang Glacier: the ice cave in the side of Frostfang Ridge, and the way back out
  { id: 'glacier-in', zone: 'town', x: GLACIER.mouth.x, z: GLACIER.mouth.z, to: 'glacier', tx: GLACIER.start.x, tz: GLACIER.start.z, dungeon: 'glacier' },
  { id: 'glacier-out', zone: 'glacier', x: GLACIER.exit.x, z: GLACIER.exit.z, to: 'town', tx: GLACIER.outside.x, tz: GLACIER.outside.z, leave: 'glacier' },
];

// ---------------------------------------------------------------- town walls (axis aligned segments)
export const WALLS = [
  { x1: -34, z1: -34, x2: 34, z2: -34 },   // north
  { x1: -34, z1: 34, x2: 34, z2: 34 },     // south
  { x1: 34, z1: -34, x2: 34, z2: -4 },     // east, north of gate
  { x1: 34, z1: 4, x2: 34, z2: 34 },       // east, south of gate
];
export const WALL_THICK = 1.4;
export const WALL_HEIGHT = 4.2;
export const TOWERS = [
  { x: 34, z: -34, r: 2.6 }, { x: 34, z: 34, r: 2.6 }, { x: 34, z: -5.2, r: 2.2 }, { x: 34, z: 5.2, r: 2.2 },
];
export const QUAY_X = -36; // west of this is harbour water

// ---------------------------------------------------------------- streets (render only)
export const STREETS = [
  { minX: -36, maxX: 36, minZ: -3, maxZ: 3 },   // main street (to gate)
  { minX: -3, maxX: 3, minZ: -18, maxZ: 34 },   // cross street
  { minX: -10, maxX: 10, minZ: -10, maxZ: 10 }, // market square
  { minX: -36, maxX: -33, minZ: -30, maxZ: 30 }, // quay
  { minX: -24, maxX: -10, minZ: -5, maxZ: -3 }, // tavern forecourt
];
export const DIRT_PATHS = [
  { minX: 34, maxX: 52, minZ: -2.5, maxZ: 2.5 },
  { minX: 44, maxX: 56, minZ: 2.5, maxZ: 20 },
  { minX: 52, maxX: 146, minZ: -2.2, maxZ: 2.2 },  // the old road, east to the warcamp and the den
  { minX: 59.5, maxX: 63, minZ: 2, maxZ: 88 },     // the track south to the fields
  { minX: 63, maxX: 142, minZ: 46, maxZ: 49.5 },   // ... east past the ridge
  { minX: 140, maxX: 143.5, minZ: 2, maxZ: 48 },   // ... and north again to the old road by the den
  { minX: 108, maxX: 111.5, minZ: 49.5, maxZ: 86 }, // the track down into the Ashen Glade
  { minX: 66, maxX: 69.5, minZ: -88, maxZ: -2 },   // the track north through the woods to the hills
  { minX: 69.5, maxX: 140, minZ: -57, maxZ: -53.5 }, // the hill road, east along the north
  { minX: 136.5, maxX: 140, minZ: -55, maxZ: -2 }, // ... and south past the warcamp to the old road
  { minX: 88, maxX: 91.5, minZ: -38, maxZ: -2 },   // the path into Blighted Hollow
  { minX: 39, maxX: 42.5, minZ: -86, maxZ: -2 },   // the wall track north from the gate
  { minX: 42.5, maxX: 66, minZ: -88, maxZ: -84.5 }, // ... across the top to the hills
  { minX: 39, maxX: 42.5, minZ: 2, maxZ: 86 },     // the wall track south from the gate
  { minX: 42.5, maxX: 59.5, minZ: 84.5, maxZ: 88 }, // ... across the bottom to the fields
  // narrow footpaths (about 1.6 m wide) through the woods between the roads
  { minX: 50, maxX: 51.6, minZ: -84.5, maxZ: -40 },   // a trail down through the north-west woods
  { minX: 42.5, maxX: 66, minZ: -70, maxZ: -68.4 },   // ... crossing it towards the hills
  { minX: 76, maxX: 77.6, minZ: -53.5, maxZ: -2 },    // between Wolfwood and the Hollow
  { minX: 100, maxX: 101.6, minZ: -92, maxZ: -57 },   // a hunters' trail to the far north
  { minX: 101.6, maxX: 136.5, minZ: -78, maxZ: -76.4 }, // ... and east along the northern edge
  { minX: 118, maxX: 119.6, minZ: -53.5, maxZ: -36 }, // the back way into the warcamp
  { minX: 63, maxX: 140, minZ: 20, maxZ: 21.6 },      // a trail between the old road and the ridge
  { minX: 82, maxX: 83.6, minZ: 2.2, maxZ: 20 },      // ... joined to the old road
  { minX: 96, maxX: 97.6, minZ: 21.6, maxZ: 46 },     // ... and to the ridge road
  { minX: 42.5, maxX: 59.5, minZ: 30, maxZ: 31.6 },   // a cut through the copse
  { minX: 42.5, maxX: 59.5, minZ: 60, maxZ: 61.6 },   // a field edge path
  { minX: 128, maxX: 129.6, minZ: 49.5, maxZ: 92 },   // a trail south from the ridge road
  { minX: 111.5, maxX: 150, minZ: 70, maxZ: 71.6 },   // ... crossing the south-east woods
];
export const PIER = { minX: -46, maxX: -36, minZ: 6, maxZ: 9 };

// ---------------------------------------------------------------- props (collision + visuals)
// shape: 'c' circle (r) | 'r' rect (w,d). type drives visuals.
export const PROPS = [
  // square
  { zone: 'town', type: 'well', x: 0, z: 0, shape: 'c', r: 1.3 },
  { zone: 'town', type: 'stall', x: -6.5, z: 6.5, shape: 'r', w: 3, d: 2, color: 0x9a2f2a },
  { zone: 'town', type: 'stall', x: 6.5, z: 6.5, shape: 'r', w: 3, d: 2, color: 0xd8c9a0 },
  { zone: 'town', type: 'stall', x: 6.5, z: -6.5, shape: 'r', w: 3, d: 2, color: 0x2e4f7a },
  { zone: 'town', type: 'lamp', x: -4, z: 4, shape: 'c', r: 0.2, light: true },
  { zone: 'town', type: 'lamp', x: 4, z: -4, shape: 'c', r: 0.2, light: true },
  { zone: 'town', type: 'lamp', x: -14, z: 3.6, shape: 'c', r: 0.2, light: true },
  { zone: 'town', type: 'lamp', x: 22, z: -3.6, shape: 'c', r: 0.2, light: true },
  { zone: 'town', type: 'lamp', x: 3.6, z: 20, shape: 'c', r: 0.2 },
  { zone: 'town', type: 'lamp', x: -3.6, z: -14, shape: 'c', r: 0.2 },
  // clutter
  { zone: 'town', type: 'barrel', x: -10.3, z: -4.3, shape: 'c', r: 0.45 },
  { zone: 'town', type: 'barrel', x: -10.4, z: -5.4, shape: 'c', r: 0.45 },
  { zone: 'town', type: 'crate', x: -23.4, z: -5.6, shape: 'r', w: 1, d: 1 },
  { zone: 'town', type: 'barrel', x: -34.6, z: 5, shape: 'c', r: 0.45 },
  { zone: 'town', type: 'crate', x: -34.5, z: 10.5, shape: 'r', w: 1.1, d: 1.1 },
  { zone: 'town', type: 'crate', x: -34.4, z: 11.8, shape: 'r', w: 0.9, d: 0.9 },
  { zone: 'town', type: 'barrel', x: -34.6, z: -8, shape: 'c', r: 0.45 },
  { zone: 'town', type: 'anvil', x: 27.5, z: -6.8, shape: 'r', w: 1, d: 0.6 },
  { zone: 'town', type: 'cart', x: 23, z: 4.8, shape: 'r', w: 3, d: 1.6 },
  { zone: 'town', type: 'barrel', x: 12.6, z: -5, shape: 'c', r: 0.45 },
  { zone: 'town', type: 'crate', x: 21, z: -4.8, shape: 'r', w: 1, d: 1 },
  { zone: 'town', type: 'bench', x: 0, z: -11.4, shape: 'r', w: 2.2, d: 0.6 },
  // trees inside walls
  { zone: 'town', type: 'tree', x: -6, z: 30, shape: 'c', r: 0.6, s: 1.1 },
  { zone: 'town', type: 'tree', x: 13, z: -29, shape: 'c', r: 0.6, s: 1.2 },
  { zone: 'town', type: 'tree', x: -14, z: -29, shape: 'c', r: 0.6, s: 1.0 },
  { zone: 'town', type: 'cypress', x: -7, z: -15.5, shape: 'c', r: 0.5 },
  { zone: 'town', type: 'cypress', x: 7, z: -15.5, shape: 'c', r: 0.5 },
  { zone: 'town', type: 'tree', x: 28, z: 14, shape: 'c', r: 0.6, s: 1.3 },
  { zone: 'town', type: 'tree', x: -28, z: 8, shape: 'c', r: 0.6, s: 1.0 },
  // outside the gate — the bandit camp
  { zone: 'town', type: 'tent', x: 51, z: 17, shape: 'r', w: 3.4, d: 3 },
  { zone: 'town', type: 'tent', x: 56, z: 11, shape: 'r', w: 3.4, d: 3 },
  { zone: 'town', type: 'campfire', x: 50.5, z: 11.5, shape: 'c', r: 0.8 },
  { zone: 'town', type: 'crate', x: 54, z: 15.5, shape: 'r', w: 1, d: 1 },
  { zone: 'town', type: 'tree', x: 40, z: -14, shape: 'c', r: 0.7, s: 1.4 },
  { zone: 'town', type: 'tree', x: 46, z: -8, shape: 'c', r: 0.7, s: 1.2 },
  { zone: 'town', type: 'tree', x: 58, z: -20, shape: 'c', r: 0.7, s: 1.5 },
  { zone: 'town', type: 'tree', x: 41, z: 25, shape: 'c', r: 0.7, s: 1.3 },
  { zone: 'town', type: 'tree', x: 60, z: 26, shape: 'c', r: 0.7, s: 1.1 },
  { zone: 'town', type: 'tree', x: 61, z: 0, shape: 'c', r: 0.7, s: 1.4 },
  { zone: 'town', type: 'tree', x: 52, z: -28, shape: 'c', r: 0.7, s: 1.2 },
  { zone: 'town', type: 'rock', x: 44, z: 8, shape: 'c', r: 0.9 },
  { zone: 'town', type: 'rock', x: 58, z: 4, shape: 'c', r: 1.1 },

  // tavern interior (room x 190..206, z -6..6)
  { zone: 'tavern', type: 'bar', x: 195.5, z: -3.6, shape: 'r', w: 7, d: 0.9 },
  { zone: 'tavern', type: 'shelf', x: 195.5, z: -5.6, shape: 'r', w: 6, d: 0.6 },
  { zone: 'tavern', type: 'fireplace', x: 203, z: -5.4, shape: 'r', w: 2.6, d: 1.2 },
  { zone: 'tavern', type: 'table', x: 193.5, z: 0.5, shape: 'r', w: 2.2, d: 1.1, benches: true },
  { zone: 'tavern', type: 'table', x: 193.5, z: 4, shape: 'r', w: 2.2, d: 1.1, benches: true },
  { zone: 'tavern', type: 'rtable', x: 198.5, z: 1.5, shape: 'c', r: 0.75 },
  { zone: 'tavern', type: 'rtable', x: 202.5, z: -1.5, shape: 'c', r: 0.75 },
  { zone: 'tavern', type: 'table', x: 198.5, z: -1.8, shape: 'r', w: 2.2, d: 1.1, benches: true },
  { zone: 'tavern', type: 'barrel', x: 190.7, z: -5.3, shape: 'c', r: 0.45 },
  { zone: 'tavern', type: 'barrel', x: 190.7, z: -4.3, shape: 'c', r: 0.45 },
  { zone: 'tavern', type: 'barrel', x: 205.3, z: 1.2, shape: 'c', r: 0.45 },
  { zone: 'tavern', type: 'crate', x: 205.2, z: 2.4, shape: 'r', w: 0.9, d: 0.9 },
];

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
  { zone: 'town', x: -6.5, z: 5.2, rot: 0, pose: 'stand', look: 'woman' },
  { zone: 'town', x: 26.3, z: -7.3, rot: Math.PI / 2, pose: 'stand', look: 'smith' },
  { zone: 'town', x: 33, z: -2.4, rot: -Math.PI / 2, pose: 'stand', look: 'guard' },
  { zone: 'town', x: 33, z: 2.4, rot: -Math.PI / 2, pose: 'stand', look: 'guard' },
  // quest NPCs (clickable): Act 1's people, from shared/quests.js
  ...Object.entries(QUEST_NPCS_FOR_WORLD).map(([id, n]) => ({ zone: 'town', x: n.x, z: n.z, rot: n.rot, pose: 'stand', look: n.look, id, name: n.name })),
];

// quests, their people and the Act 1 story live in shared/quests.js
import { QUEST_NPCS as QUEST_NPCS_FOR_WORLD, QUESTS as QUESTS_FOR_WORLD, ACT1 as ACT1_FOR_WORLD, questState, stepOf } from './quests.js';
export { QUESTS, ACT1, QUEST_NPCS } from './quests.js';

// The wilds outside the east gate, in rings: the further from the gate, the tougher it gets.
// Near the gate there are only wolves; bears live far out, in the fields to the south, the hills to the north and beyond.
// Each region is named on the world map (M). r = rough radius in metres, lvl = the levels you meet there.
export const REGIONS = [
  { id: 'meadow', name: 'Gate Meadow', x: 50, z: 4, r: 16, lvl: [1, 3], kind: 'wolf', lx: 3, lz: -10 }, // lx/lz: nudge the map label
  { id: 'copse', name: 'Southern Copse', x: 62, z: 37, r: 13, lvl: [2, 5], kind: 'wolf' },
  { id: 'wolfwood', name: 'Wolfwood', x: 60, z: -30, r: 16, lvl: [4, 7], kind: 'wolf' },
  { id: 'road', name: 'Marauders\' Road', x: 85, z: 0, r: 13, lvl: [7, 10], kind: 'raider' },
  { id: 'hollow', name: 'Blighted Hollow', x: 89, z: -34, r: 11, lvl: [8, 10], kind: 'wolf' },
  { id: 'ridge', name: 'Frostfang Ridge', x: 120, z: 40, r: 14, lvl: [10, 12], kind: 'wolf' },
  { id: 'warcamp', name: 'The Warcamp', x: 116, z: -20, r: 16, lvl: [12, 15], kind: 'raider' },
  { id: 'fields', name: 'Southern Fields', x: 64, z: 73, r: 19, lvl: [5, 7], kind: 'bear' },
  { id: 'hills', name: 'Northern Hills', x: 70, z: -73, r: 19, lvl: [7, 10], kind: 'bear' },
  { id: 'glade', name: 'Ashen Glade', x: 111, z: 75, r: 15, lvl: [10, 12], kind: 'bear' },
  { id: 'den', name: 'The Old Den', x: 140, z: 10, r: 11, lvl: [12, 14], kind: 'bear' },
];

// Enemy spawn points (server-authoritative). pack: creatures of one pack (wolves) or band (bandits) come to each other's aid.
// Groups were made bigger and more frequent on 13 Nov 2026 (89 -> 130 creatures); bears stay loners.
const at = (kind, lvl, pack, ...pts) => pts.map(([x, z]) => ({ kind, x, z, lvl, pack }));
const grow = (kind, lvl, pack, ...pts) => pts.map(([x, z]) => ({ kind, x, z, lvl, pack, grown: true }));   // extra pack members (tools/gen-spawns.mjs, 14 Nov 2026)
export const ENEMY_SPAWNS = [
  // ---- Gate Meadow (levels 1-3): small grey-wolf packs, a lone wolf by the road for the gentle first fight
  ...at('wolf', [1, 2], 'gate', [48, 13], [52, 9], [47, 17], [49, 10]),
  ...at('dire_wolf', [3, 3], 'gate', [53, 14]),
  ...at('wolf', [1, 1], 'road', [44, -4]),
  ...at('wolf', [1, 2], 'm1', [46, -17], [49, -19], [48, -14]),
  ...at('wolf', [2, 3], 'm2', [62, 6], [64, 9], [60, 9]),
  ...at('wolf', [1, 2], 'm3', [39, 19], [42, 21], [41, 17]),
  ...at('wolf', [2, 3], 'm4', [58, -8], [61, -6]),
  ...at('wolf', [1, 2], 'm5', [38, -24], [40, -27]),
  // ---- Southern Copse (levels 2-5)
  ...at('wolf', [2, 4], 's1', [50, 32], [53, 35], [51, 38], [48, 35], [54, 31]),
  ...at('wolf', [3, 4], 's2', [66, 40], [69, 43], [64, 44], [68, 47], [71, 39]),
  ...at('wolf_black', [4, 5], 's3', [74, 30], [77, 33], [76, 28], [73, 34]),
  ...at('wolf', [3, 4], 's4', [58, 50], [61, 52], [56, 53]),
  // ---- Wolfwood, the north-east woods (levels 4-6, the white pack leader 7)
  ...at('wolf_black', [4, 5], 'woods', [58, -22]),
  ...at('wolf_black', [5, 6], 'woods', [61, -27], [63, -24], [56, -26]),
  ...at('dire_wolf', [5, 6], 'woods', [55, -31]),
  ...at('pack_leader', [7, 7], 'woods', [59, -30]),
  ...at('wolf_black', [4, 5], 'w2', [46, -36], [49, -39], [45, -42], [48, -43], [43, -38]),
  ...at('dire_wolf', [5, 6], 'w3', [70, -42], [73, -39]),
  ...at('wolf_black', [5, 6], 'w3', [72, -44]),
  ...at('wolf_black', [5, 5], 'w4', [70, -16], [73, -19], [72, -12], [75, -15], [69, -20]),
  ...at('wolf_black', [5, 6], 'w5', [64, -50], [67, -52], [62, -53]),
  // ---- the deep wilds (levels 7-15). Some creatures there resist one element by 25%.
  // Marauders' Road: a raiders' outpost on the old road (levels 7-10, their captain 10)
  ...at('bandit', [7, 7], 'mr', [74, -3], [79, 1]),
  ...at('bandit', [7, 8], 'mr', [77, 3]),
  ...at('bandit', [7, 9], 'mr', [81, -6]),
  ...at('bandit', [8, 9], 'mr', [84, 2]),
  ...at('captain', [10, 10], 'mr', [82, -1]),
  ...at('bandit', [7, 9], 'mr2', [92, 5], [96, 1]),
  ...at('bandit', [8, 9], 'mr2', [95, -4]),
  ...at('bandit', [8, 10], 'mr2', [98, 2]),
  // Blighted Hollow: sickly wolves that shrug off poison (levels 8-10)
  ...at('blight_wolf', [8, 10], 'hollow', [80, -24], [84, -28], [82, -26], [86, -25]),
  ...at('blight_wolf', [9, 10], 'hollow', [87, -22]),
  ...at('blight_wolf', [9, 10], 'hollow2', [92, -40], [95, -36], [89, -43], [93, -44], [97, -41]),
  // Frostfang Ridge, far to the south-east: a white pack that cold barely touches (levels 10-12, its leader 12)
  ...at('frost_wolf', [10, 11], 'ridge', [112, 40], [116, 45]),
  ...at('frost_wolf', [10, 12], 'ridge', [121, 40], [118, 49], [114, 42], [123, 46]),
  ...at('pack_leader', [12, 12], 'ridge', [119, 44]),
  ...at('frost_wolf', [10, 12], 'ridge2', [131, 32], [134, 36], [129, 38], [133, 39], [127, 34]),
  // the Warcamp: the raiders' main camp, their captains and Warlord Brannoc (levels 12-14, the warlord 15)
  ...at('bandit', [12, 13], 'wc1', [108, -14], [112, -10]),
  ...at('bandit', [12, 14], 'wc1', [116, -18]),
  ...at('captain', [13, 14], 'wc1', [119, -12]),
  ...at('bandit', [12, 13], 'wc2', [104, -30], [110, -30]),
  ...at('bandit', [12, 14], 'wc2', [113, -24], [108, -34]),
  ...at('captain', [13, 14], 'wc2', [118, -26]),
  ...at('bandit', [12, 14], 'wc3', [126, -34], [124, -31]),
  ...at('bandit', [12, 14], 'wc4', [128, -8], [126, -11]),
  ...at('warlord', [15, 15], undefined, [124, -19]),
  // ---- bears: only far from the gate, each on its own
  // the Southern Fields (levels 5-6, the cave bear 7)
  ...at('bear', [5, 5], undefined, [52, 62], [70, 60]),
  ...at('bear', [5, 6], undefined, [57, 81], [78, 74]),
  ...at('bear_black', [5, 6], undefined, [47, 73]),
  ...at('bear_black', [5, 7], undefined, [69, 87], [83, 86]),
  ...at('cave_bear', [7, 7], undefined, [63, 71]),
  // the Northern Hills (levels 7-9, a cave bear 10)
  ...at('bear', [7, 8], undefined, [54, -62], [67, -59], [85, -64]),
  ...at('bear_black', [7, 9], undefined, [49, -78], [62, -87], [90, -81]),
  ...at('cave_bear', [9, 10], undefined, [75, -77]),
  // the Ashen Glade: charcoal bears from the burnt wood, hard to set alight (levels 10-12)
  ...at('ash_bear', [10, 11], undefined, [98, 68]),
  ...at('ash_bear', [10, 12], undefined, [108, 62], [122, 70]),
  ...at('ash_bear', [11, 12], undefined, [104, 84], [118, 87]),
  // the Old Den, past the warcamp: an ancient storm-scarred bear and two old black bears (levels 12-14)
  ...at('bear_black', [12, 13], undefined, [136, 24], [145, -3]),
  ...at('storm_bear', [14, 14], undefined, [142, 10]),
  // ---- GENERATED by tools/gen-spawns.mjs: more packs everywhere (13 Nov 2026). Re-run the tool to place them again.
  ...at('wolf', [1, 3], 'x_0_0', [49, 2.5], [49, 4.5], [46.5, 1.5]),
  ...at('wolf', [1, 3], 'x_0_1', [57.5, 0.5], [56, 1], [59.5, 2.5]),
  ...at('wolf', [1, 3], 'x_0_2', [69, 3.5], [69.5, 5], [71.5, 3]),
  ...at('wolf', [1, 3], 'x_0_3', [53, 21], [54, 18.5], [53.5, 23]),
  ...at('wolf', [1, 3], 'x_0_4', [63, 16], [64.5, 18.5], [65.5, 15.5]),
  ...at('wolf_black', [3, 5], 'x_1_0', [63, 25.5], [63.5, 27], [61, 26.5]),
  ...at('wolf', [3, 5], 'x_1_1', [50.5, 45], [52, 46.5], [52, 44.5], [53, 43], [50, 47]),
  ...at('wolf_black', [3, 5], 'x_1_3', [77, 43], [78.5, 40.5], [75.5, 44]),
  ...at('wolf_black', [3, 5], 'x_1_4', [60.5, 34.5], [62, 36], [59, 36], [62, 34], [62, 32]),
  ...at('wolf', [3, 5], 'x_1_6', [70, 24], [71.5, 23], [70.5, 21]),
  ...at('wolf_black', [4, 6], 'x_2_0', [56.5, -42.5], [59, -41], [58, -42]),
  ...at('wolf_black', [4, 6], 'x_2_1', [70.5, -29.5], [72, -30], [73, -31], [68.5, -28]),
  ...at('wolf_black', [4, 6], 'x_2_2', [61, -14.5], [61, -16.5], [63, -14.5]),
  ...at('wolf_black', [4, 6], 'x_2_3', [48, -27], [50.5, -28.5], [50, -26], [49.5, -24.5], [47.5, -25]),
  ...at('dire_wolf', [4, 6], 'x_2_4', [65.5, -35.5], [66.5, -37.5], [67, -35.5], [65, -38.5]),
  ...at('dire_wolf', [4, 6], 'x_2_8', [55, -49.5], [54, -48.5], [55.5, -46.5], [56.5, -49.5], [55.5, -48]),
  ...at('blight_wolf', [8, 10], 'x_3_0', [95, -27.5], [95.5, -29.5], [93.5, -25.5]),
  ...at('blight_wolf', [8, 10], 'x_3_1', [82.5, -35], [85, -36], [85, -34.5], [81.5, -33]),
  ...at('blight_wolf', [8, 10], 'x_3_2', [80.5, -42.5], [78, -43.5], [83, -43.5], [83, -41.5], [79.5, -40.5]),
  ...at('frost_wolf', [10, 12], 'x_4_0', [104.5, 40], [107, 39.5], [105, 41.5]),
  ...at('frost_wolf', [10, 12], 'x_4_1', [116, 57], [114.5, 58.5], [117.5, 55.5], [116, 59.5]),
  ...at('frost_wolf', [10, 12], 'x_4_2', [107.5, 30], [109.5, 30], [109.5, 32]),
  ...at('frost_wolf', [10, 12], 'x_4_3', [123.5, 27], [122, 29.5], [124.5, 28], [125.5, 25.5]),
  ...at('frost_wolf', [10, 12], 'x_4_4', [133, 51], [135, 53], [135, 51.5], [131, 50.5], [133, 48.5]),
  ...at('frost_wolf', [10, 12], 'x_4_5', [108.5, 53], [106.5, 54], [110.5, 51], [106.5, 51], [107.5, 56]),
  ...at('bandit', [7, 9], 'x_5_0', [92, -11.5], [92.5, -13], [89.5, -10.5]),
  ...at('bandit', [7, 9], 'x_5_1', [86, 15.5], [88, 14.5], [85.5, 13]),
  ...at('bandit', [7, 9], 'x_5_2', [76.5, 13], [76, 10], [78, 11.5]),
  ...at('bandit', [7, 9], 'x_5_3', [95, 12], [96.5, 14], [93.5, 11], [92.5, 12.5]),
  ...at('bandit', [12, 14], 'x_6_0', [103.5, -23], [104, -25], [102, -24], [106, -23]),
  ...at('bandit', [12, 14], 'x_6_1', [133, -14], [133.5, -11.5], [135.5, -12.5], [130.5, -14]),
  ...at('bandit', [12, 14], 'x_6_2', [131.5, -28.5], [130, -27], [129.5, -30], [133.5, -29.5]),
  ...at('bandit', [12, 14], 'x_6_3', [115.5, -1], [116, 1], [117.5, -2.5], [117, -1]),
  ...at('bear', [5, 6], 'x_7_0', [51, 90]),
  ...at('bear_black', [5, 6], 'x_7_1', [61.5, 59]),
  ...at('bear_black', [5, 6], 'x_7_2', [73, 64]),
  ...at('bear_black', [5, 6], 'x_7_3', [64.5, 76.5]),
  ...at('bear', [5, 6], 'x_7_4', [79.5, 67]),
  ...at('bear', [5, 6], 'x_7_5', [75.5, 92]),
  ...at('bear_black', [5, 6], 'x_7_6', [75, 84.5]),
  ...at('bear', [5, 6], 'x_7_7', [43, 77]),
  ...at('bear_black', [5, 6], 'x_7_8', [74.5, 79.5]),
  ...at('bear', [5, 6], 'x_7_9', [66.5, 55]),
  ...at('bear_black', [7, 9], 'x_8_0', [77, -51.5]),
  ...at('bear', [7, 9], 'x_8_1', [79, -80.5]),
  ...at('bear_black', [7, 9], 'x_8_2', [54, -72]),
  ...at('bear', [7, 9], 'x_8_3', [86, -88.5]),
  ...at('bear', [7, 9], 'x_8_4', [63.5, -75]),
  ...at('bear_black', [7, 9], 'x_8_5', [74, -85.5]),
  ...at('bear', [7, 9], 'x_8_6', [65.5, -95.5]),
  ...at('bear_black', [7, 9], 'x_8_7', [90, -66.5]),
  ...at('bear_black', [7, 9], 'x_8_8', [49.5, -69]),
  ...at('bear', [7, 9], 'x_8_9', [59, -59.5]),
  ...at('ash_bear', [10, 12], 'x_9_0', [121, 63]),
  ...at('ash_bear', [10, 12], 'x_9_1', [102.5, 65]),
  ...at('ash_bear', [10, 12], 'x_9_2', [108, 91.5]),
  ...at('ash_bear', [10, 12], 'x_9_3', [112.5, 67]),
  ...at('ash_bear', [10, 12], 'x_9_4', [128.5, 79.5]),
  ...at('ash_bear', [10, 12], 'x_9_5', [113, 78.5]),
  ...at('ash_bear', [10, 12], 'x_9_6', [117, 73.5]),
  ...at('ash_bear', [10, 12], 'x_9_7', [112, 85]),
  ...at('bear_black', [12, 13], 'x_10_0', [150, 6]),
  ...at('bear_black', [12, 13], 'x_10_1', [138, 4]),
  ...at('bear_black', [12, 13], 'x_10_2', [135.5, 16]),
  ...at('bear_black', [12, 13], 'x_10_3', [151.5, 12.5]),
  ...at('wolf_black', [3, 5], 'x_11_0', [46.5, 53.5], [48, 53], [45.5, 52.5]),
  ...at('wolf_black', [3, 5], 'x_11_2', [58.5, 65.5], [57, 66.5], [56, 64], [57.5, 63]),
  ...at('wolf_black', [5, 7], 'x_12_0', [74, -60], [74, -57], [72.5, -60]),
  ...at('blight_wolf', [8, 10], 'x_13_0', [109.5, 16], [109.5, 17.5], [111, 16.5], [111, 13.5]),
  ...at('blight_wolf', [8, 10], 'x_13_1', [96, 28.5], [98, 26.5], [94.5, 30.5]),
  ...at('blight_wolf', [8, 10], 'x_13_2', [115.5, 25.5], [114, 27], [118, 24.5], [116, 27]),
  ...at('blight_wolf', [8, 10], 'x_13_3', [87.5, 22.5], [86.5, 23.5], [87.5, 21]),
  ...at('blight_wolf', [8, 10], 'x_13_4', [104.5, 7.5], [106.5, 6.5], [103, 7.5]),
  ...at('blight_wolf', [8, 10], 'x_13_5', [102.5, 19.5], [103, 22], [100.5, 17.5]),
  ...at('blight_wolf', [9, 11], 'x_14_0', [113.5, -42.5], [111.5, -42.5], [114, -40], [112.5, -45]),
  ...at('blight_wolf', [9, 11], 'x_14_1', [102.5, -54], [103, -52], [105, -54], [99.5, -53.5]),
  ...at('blight_wolf', [9, 11], 'x_14_2', [104, -41.5], [105.5, -42], [102.5, -41.5]),
  ...at('frost_wolf', [11, 13], 'x_15_0', [136.5, 68.5], [135, 66.5], [137.5, 71]),
  ...at('frost_wolf', [11, 13], 'x_15_1', [142.5, 52.5], [144.5, 54.5], [140.5, 50.5], [141.5, 53.5]),
  ...at('frost_wolf', [11, 13], 'x_15_2', [141.5, 61.5], [143, 62], [142.5, 60], [141.5, 63]),
  ...at('frost_wolf', [11, 13], 'x_15_3', [124.5, 54], [127, 53], [122, 53]),
  ...at('bear_black', [12, 14], 'x_16_0', [136.5, -64]),
  ...at('bear_black', [12, 14], 'x_16_1', [129.5, -77]),
  ...at('bear_black', [12, 14], 'x_16_2', [120, -64]),
  ...at('bear_black', [12, 14], 'x_16_3', [140.5, -47.5]),
  ...at('bear_black', [12, 14], 'x_16_4', [132, -58.5]),
  ...at('bear_black', [12, 14], 'x_16_5', [133, -69]),
  ...at('wolf_black', [3, 5], 'x_17_0', [42, 59.5], [40, 60], [41, 61]),
  ...at('wolf', [3, 5], 'x_17_1', [43, 45.5], [42.5, 47.5], [45, 43.5]),
  ...at('wolf', [3, 5], 'x_17_2', [41, 68], [38.5, 67], [42.5, 66.5], [42.5, 68]),
  ...at('wolf_black', [4, 6], 'x_18_0', [40, -70.5], [40.5, -69], [39, -73]),
  ...at('wolf_black', [4, 6], 'x_18_1', [45.5, -58], [44, -56], [47, -56], [47.5, -57.5]),
  ...at('wolf_black', [4, 6], 'x_18_2', [43.5, -49], [44, -47.5], [44.5, -51]),
  ...at('wolf_black', [8, 10], 'x_19_0', [94, 60.5], [92, 59], [93, 58], [95.5, 60.5]),
  ...at('wolf_black', [8, 10], 'x_19_1', [81, 56.5], [81, 59], [83, 54.5], [78.5, 57.5]),
  ...at('blight_wolf', [8, 10], 'x_19_2', [93.5, 51], [94.5, 53.5], [91, 52.5], [92.5, 53.5]),
  ...at('blight_wolf', [9, 11], 'x_20_0', [97.5, -70], [96, -71.5], [97.5, -67.5], [99.5, -70]),
  ...at('blight_wolf', [9, 11], 'x_20_1', [100, -80], [102.5, -81.5], [100.5, -82]),
  ...at('blight_wolf', [9, 11], 'x_20_2', [99, -60.5], [101, -59.5], [98, -58], [97.5, -60.5]),
  ...at('bandit', [12, 14], 'x_21_0', [133, -39], [130.5, -41], [134.5, -38], [134.5, -41]),
  ...at('bandit', [12, 14], 'x_21_1', [147.5, -39.5], [145, -40.5], [150, -38]),
  ...at('frost_wolf', [12, 14], 'x_22_0', [135.5, 85.5], [135.5, 87.5], [133, 85.5], [136, 83]),
  ...at('frost_wolf', [12, 14], 'x_22_1', [122.5, 95], [124.5, 95.5], [122.5, 93.5]),
  ...at('frost_wolf', [12, 14], 'x_22_2', [145.5, 80], [144, 77.5], [146, 78]),
  // ---- end GENERATED
  // ---- GROWN by tools/gen-spawns.mjs: bigger packs (14 Nov 2026). Re-run the tool to place them again.
  ...grow('wolf', [1, 2], 'gate', [52.5, 12], [46.5, 15.5], [47, 12], [48, 15.5]),
  ...grow('wolf', [1, 2], 'm1', [46, -14], [50.5, -17.5], [45, -20]),
  ...grow('wolf', [2, 3], 'm2', [65.5, 6.5], [64, 5], [59, 6.5]),
  ...grow('wolf', [1, 2], 'm3', [43.5, 15.5], [43.5, 21.5], [38.5, 16.5]),
  ...grow('wolf', [2, 3], 'm4', [57.5, -4.5], [58.5, -9.5]),
  ...grow('wolf', [1, 2], 'm5', [43, -26.5], [39.5, -23]),
  ...grow('wolf', [2, 4], 's1', [48.5, 32], [54.5, 32.5], [54, 36.5], [49.5, 35.5]),
  ...grow('wolf', [3, 4], 's2', [69.5, 46.5], [69, 40.5], [66.5, 44.5], [70, 44.5]),
  ...grow('wolf_black', [4, 5], 's3', [73, 32.5], [77.5, 30.5], [79, 30.5]),
  ...grow('wolf', [3, 4], 's4', [56.5, 49.5], [55.5, 50.5], [58, 54.5]),
  ...grow('wolf_black', [4, 6], 'woods', [58, -24], [60.5, -25], [55.5, -29]),
  ...grow('wolf_black', [4, 5], 'w2', [49.5, -42], [44, -39], [48.5, -37], [47, -44]),
  ...grow('dire_wolf', [5, 6], 'w3', [69.5, -40.5], [75, -44], [74, -40]),
  ...grow('wolf_black', [5, 5], 'w4', [73.5, -13.5], [75.5, -18.5], [70, -13], [69.5, -18.5]),
  ...grow('wolf_black', [5, 6], 'w5', [60.5, -53.5], [62, -49.5], [63.5, -47.5]),
  ...grow('bandit', [7, 9], 'mr', [79.5, -3], [76, -3.5], [78, -4.5]),
  ...grow('bandit', [7, 10], 'mr2', [93, -0.5], [98.5, 3.5], [97.5, 0]),
  ...grow('blight_wolf', [8, 10], 'hollow', [82.5, -21], [83.5, -29.5], [85.5, -27], [80.5, -26.5]),
  ...grow('blight_wolf', [9, 10], 'hollow2', [92.5, -37], [93.5, -38.5], [90.5, -37.5], [94.5, -45]),
  ...grow('frost_wolf', [10, 12], 'ridge', [115, 47.5], [120, 42.5]),
  ...grow('frost_wolf', [10, 12], 'ridge2', [129, 31.5], [131, 39.5], [127, 35.5], [128.5, 36.5]),
  ...grow('bandit', [12, 14], 'wc1', [115, -9.5], [117, -14.5], [118.5, -14.5]),
  ...grow('bandit', [12, 14], 'wc2', [112.5, -33], [106.5, -29], [113, -29.5], [113, -27.5]),
  ...grow('bandit', [12, 14], 'wc3', [129, -32], [129.5, -34]),
  ...grow('bandit', [12, 14], 'wc4', [130.5, -10], [126, -12.5]),
  ...grow('wolf', [1, 3], 'x_0_0', [45.5, -1], [44, 2], [45.5, 6]),
  ...grow('wolf', [1, 3], 'x_0_1', [56, 3], [62, 2.5], [59, 4.5]),
  ...grow('wolf', [1, 3], 'x_0_2', [67.5, 3], [72, 1.5], [72.5, 4]),
  ...grow('wolf', [1, 3], 'x_0_3', [53, 24.5], [56, 20.5], [57.5, 21]),
  ...grow('wolf', [1, 3], 'x_0_4', [66.5, 16.5], [63, 19.5], [61.5, 14.5]),
  ...grow('wolf_black', [3, 5], 'x_1_0', [61.5, 23.5], [65.5, 28.5], [58.5, 28.5]),
  ...grow('wolf', [3, 5], 'x_1_1', [52.5, 48.5], [51.5, 41.5], [54.5, 45], [48, 46]),
  ...grow('wolf_black', [3, 5], 'x_1_3', [79.5, 46], [77.5, 44.5], [73.5, 45.5]),
  ...grow('wolf_black', [3, 5], 'x_1_4', [64.5, 32], [58.5, 34.5], [60.5, 30.5], [59.5, 38]),
  ...grow('wolf', [3, 5], 'x_1_6', [71.5, 19], [67, 22.5], [67, 25]),
  ...grow('wolf_black', [4, 6], 'x_2_0', [55.5, -44.5], [57, -44], [54, -40.5]),
  ...grow('wolf_black', [4, 6], 'x_2_1', [68.5, -30], [70.5, -33.5], [74.5, -30]),
  ...grow('wolf_black', [4, 6], 'x_2_2', [63, -12.5], [58, -15], [60.5, -18]),
  ...grow('wolf_black', [4, 6], 'x_2_3', [53, -26], [45.5, -26], [53, -28.5], [51.5, -26]),
  ...grow('dire_wolf', [4, 6], 'x_2_4', [63.5, -36], [62, -36], [63.5, -38.5]),
  ...grow('dire_wolf', [4, 6], 'x_2_8', [51, -46.5], [57.5, -51], [52.5, -51.5], [53, -47.5]),
  ...grow('blight_wolf', [8, 10], 'x_3_0', [98.5, -26.5], [96.5, -26], [92.5, -24]),
  ...grow('blight_wolf', [8, 10], 'x_3_1', [87.5, -33], [83.5, -38.5], [86.5, -32]),
  ...grow('blight_wolf', [8, 10], 'x_3_2', [80, -46], [84.5, -45], [82.5, -39.5], [77.5, -45]),
  ...grow('frost_wolf', [10, 12], 'x_4_0', [108.5, 40], [101.5, 42], [102.5, 44]),
  ...grow('frost_wolf', [10, 12], 'x_4_1', [112.5, 59], [119, 61], [119, 55]),
  ...grow('frost_wolf', [10, 12], 'x_4_2', [108, 35], [111, 29.5], [111.5, 34]),
  ...grow('frost_wolf', [10, 12], 'x_4_3', [124.5, 24], [126, 29.5], [120, 26]),
  ...grow('frost_wolf', [10, 12], 'x_4_4', [137.5, 50.5], [136, 49.5], [133, 55.5], [131, 53]),
  ...grow('frost_wolf', [10, 12], 'x_4_5', [106.5, 49.5], [110, 53.5], [110.5, 55], [110.5, 49.5]),
  ...grow('bandit', [7, 9], 'x_5_0', [91.5, -8], [89.5, -9], [94.5, -12]),
  ...grow('bandit', [7, 9], 'x_5_1', [84, 12.5], [90, 12], [88, 16.5]),
  ...grow('bandit', [7, 9], 'x_5_2', [73, 10], [77, 8.5], [79.5, 14]),
  ...grow('bandit', [7, 9], 'x_5_3', [95, 16], [94.5, 8.5], [95, 14.5]),
  ...grow('bandit', [12, 14], 'x_6_0', [100.5, -25], [104, -27.5], [107, -21]),
  ...grow('bandit', [12, 14], 'x_6_1', [137, -13.5], [131.5, -15.5], [134.5, -14.5]),
  ...grow('bandit', [12, 14], 'x_6_2', [132, -25], [130.5, -33], [128, -27]),
  ...grow('bandit', [12, 14], 'x_6_3', [116.5, 3], [118.5, 3], [112.5, -2.5]),
  ...grow('wolf_black', [3, 5], 'x_11_0', [48.5, 51], [45, 51], [48.5, 54.5]),
  ...grow('wolf_black', [3, 5], 'x_11_2', [58.5, 67], [57, 68.5], [61, 65.5]),
  ...grow('wolf_black', [5, 7], 'x_12_0', [75.5, -61], [77, -60], [71.5, -56]),
  ...grow('blight_wolf', [8, 10], 'x_13_0', [111, 12], [112.5, 12.5], [108, 16]),
  ...grow('blight_wolf', [8, 10], 'x_13_1', [93, 26], [92.5, 30], [100, 30]),
  ...grow('blight_wolf', [8, 10], 'x_13_2', [116.5, 30], [118, 27.5], [115, 23.5]),
  ...grow('blight_wolf', [8, 10], 'x_13_3', [86.5, 19], [90, 23], [83.5, 23]),
  ...grow('blight_wolf', [8, 10], 'x_13_4', [104, 3.5], [102.5, 3], [108, 6.5]),
  ...grow('blight_wolf', [8, 10], 'x_13_5', [101, 23], [105, 18], [105, 22]),
  ...grow('blight_wolf', [9, 11], 'x_14_0', [116, -45], [109.5, -42.5], [109.5, -44]),
  ...grow('blight_wolf', [9, 11], 'x_14_1', [104.5, -50], [106, -52.5], [98.5, -55.5]),
  ...grow('blight_wolf', [9, 11], 'x_14_2', [102.5, -44.5], [104.5, -39], [104, -37.5]),
  ...grow('frost_wolf', [11, 13], 'x_15_0', [134, 70], [139, 67.5], [133, 68]),
  ...grow('frost_wolf', [11, 13], 'x_15_1', [139.5, 54.5], [146.5, 54.5], [143, 57]),
  ...grow('frost_wolf', [11, 13], 'x_15_2', [146, 60], [144.5, 58.5], [141, 64.5]),
  ...grow('frost_wolf', [11, 13], 'x_15_3', [127, 50], [122, 56], [123, 55]),
  ...grow('wolf_black', [3, 5], 'x_17_0', [45, 58], [44, 60], [40.5, 64]),
  ...grow('wolf', [3, 5], 'x_17_1', [42.5, 42], [40.5, 42], [40.5, 44.5]),
  ...grow('wolf', [3, 5], 'x_17_2', [37, 65.5], [39, 70.5], [39, 63.5]),
  ...grow('wolf_black', [4, 6], 'x_18_0', [39.5, -67.5], [37, -73.5], [37.5, -69]),
  ...grow('wolf_black', [4, 6], 'x_18_1', [49, -58], [42.5, -57.5], [47.5, -53.5]),
  ...grow('wolf_black', [4, 6], 'x_18_2', [47.5, -50], [46, -46], [41.5, -49]),
  ...grow('wolf_black', [8, 10], 'x_19_0', [89, 60.5], [94, 63], [95.5, 63]),
  ...grow('wolf_black', [8, 10], 'x_19_1', [81.5, 52.5], [81, 60.5], [78.5, 60.5]),
  ...grow('blight_wolf', [8, 10], 'x_19_2', [95, 49.5], [92, 49], [90, 55]),
  ...grow('blight_wolf', [9, 11], 'x_20_0', [95.5, -68], [98, -73.5], [96.5, -73]),
  ...grow('blight_wolf', [9, 11], 'x_20_1', [102.5, -78], [98, -81], [97.5, -82.5]),
  ...grow('blight_wolf', [9, 11], 'x_20_2', [103, -60], [96.5, -57], [101.5, -57]),
  ...grow('bandit', [12, 14], 'x_21_0', [132.5, -35.5], [132.5, -37], [130, -39]),
  ...grow('bandit', [12, 14], 'x_21_1', [145.5, -36.5], [151, -42], [149, -36.5]),
  ...grow('frost_wolf', [12, 14], 'x_22_0', [137.5, 84.5], [137.5, 86], [136, 89.5]),
  ...grow('frost_wolf', [12, 14], 'x_22_1', [123, 90], [124.5, 91.5], [119, 92.5]),
  ...grow('frost_wolf', [12, 14], 'x_22_2', [147, 82], [145, 75], [143, 81]),
  // ---- end GROWN
];

// wild-area decoration for the first map: no collision (it doesn't change the nav grid, so every theme plays the same);
// drawn with the Meshy / Blender models in the Dark fantasy theme only. rot in radians, s = size multiplier
export const DECOR = [
  // the deep wilds: Marauders' Road outpost
  { type: 'tent', x: 79, z: -9, rot: 0.4 }, { type: 'tent', x: 86, z: 5, rot: -2.6 }, { type: 'campfire', x: 80, z: -1 },
  { type: 'barrel', x: 76, z: -7 }, { type: 'crate', x: 77, z: -8, rot: 0.3 }, { type: 'cart', x: 72, z: 6, rot: 1.2 },
  // Blighted Hollow and Frostfang Ridge dens
  { type: 'wolf_den', x: 86, z: -32, rot: 0.8 }, { type: 'deer_carcass', x: 82, z: -20, rot: 2.2 }, { type: 'claw_tree', x: 78, z: -29 },
  { type: 'wolf_den', x: 124, z: 49, rot: -2.0 }, { type: 'fallen_log', x: 109, z: 46, rot: 0.5 }, { type: 'deer_carcass', x: 115, z: 38, rot: -1 },
  { type: 'wolf_den', x: 96, z: -44, rot: 2.4, s: 0.9 }, { type: 'wolf_den', x: 137, z: 33, rot: 1.0, s: 0.9 }, { type: 'deer_carcass', x: 66, z: 46, rot: 1.4 },
  // Ashen Glade
  { type: 'claw_tree', x: 101, z: 74 }, { type: 'fallen_log', x: 113, z: 80, rot: 2.1 }, { type: 'claw_tree', x: 115, z: 66 }, { type: 'claw_tree', x: 110, z: 90, s: 1.2 },
  // the Warcamp
  { type: 'tent', x: 110, z: -20, rot: 1.6 }, { type: 'tent', x: 120, z: -8, rot: -0.6 }, { type: 'tent', x: 121, z: -29, rot: 2.6 }, { type: 'tent', x: 106, z: -8, rot: 0.9 },
  { type: 'campfire', x: 114, z: -15 }, { type: 'campfire', x: 122, z: -22 }, { type: 'barrel', x: 117, z: -6 }, { type: 'barrel', x: 118, z: -5.2 },
  { type: 'crate', x: 125, z: -14, rot: 0.6 }, { type: 'crate', x: 126, z: -15, rot: 0.1 }, { type: 'cart', x: 104, z: -18, rot: -0.4 }, { type: 'anvil', x: 115, z: -27 }, { type: 'bench', x: 113, z: -12, rot: 1.2 },
  // the Old Den
  { type: 'wolf_den', x: 146, z: 13, rot: 3.0, s: 1.4 }, { type: 'fallen_log', x: 134, z: 6, rot: 1.7 }, { type: 'claw_tree', x: 139, z: 19 },
  // the gate pack's camp
  { type: 'wolf_den', x: 57, z: 19, rot: -2.4 },
  { type: 'deer_carcass', x: 54.5, z: 7.5, rot: 0.6 },
  { type: 'fallen_log', x: 45, z: 21, rot: 1.1 },
  // deeper woods (black wolves, the pack leader)
  { type: 'wolf_den', x: 62.5, z: -34, rot: 0.5, s: 1.15 },
  { type: 'deer_carcass', x: 57, z: -25.5, rot: 2.2 },
  { type: 'fallen_log', x: 41, z: -11, rot: 0.25 },
  { type: 'fallen_log', x: 60.5, z: -15, rot: 2.0, s: 0.85 },
  { type: 'claw_tree', x: 52, z: -20, rot: 1.3, s: 0.9 },
  // the Southern Fields (bears)
  { type: 'claw_tree', x: 55, z: 66, rot: 0.4 },
  { type: 'claw_tree', x: 74, z: 80, rot: 2.8, s: 1.15 },
  { type: 'berry_bush', x: 59.5, z: 75.5 }, { type: 'berry_bush', x: 61, z: 77, s: 0.8 },
  { type: 'berry_bush', x: 67, z: 66.5, s: 1.1 }, { type: 'berry_bush', x: 76, z: 67 }, { type: 'berry_bush', x: 50, z: 70, s: 0.9 },
  { type: 'deer_carcass', x: 66.5, z: 78, rot: 4.0 },
  { type: 'fallen_log', x: 56, z: 88, rot: 1.6 },
  // the Northern Hills (bears)
  { type: 'claw_tree', x: 60, z: -70, rot: 1.0 }, { type: 'claw_tree', x: 82, z: -72, s: 1.2 },
  { type: 'berry_bush', x: 70, z: -66 }, { type: 'berry_bush', x: 72, z: -64, s: 0.8 }, { type: 'berry_bush', x: 55, z: -84 },
  { type: 'wolf_den', x: 78, z: -88, rot: 0.3, s: 1.3 }, { type: 'fallen_log', x: 64, z: -79, rot: 0.9 }, { type: 'deer_carcass', x: 88, z: -70, rot: 2.6 },
  // the Southern Copse
  { type: 'claw_tree', x: 57, z: 41, rot: 0.4, s: 0.9 }, { type: 'fallen_log', x: 52, z: 42, rot: 1.6 },
];

// vendors: talk within ~4 m
export const VENDORS = [
  { id: 'smith', name: 'Oswin the Smith', kind: 'gear', x: 26.3, z: -7.3, npc: 'smith' },
  { id: 'herbalist', name: 'Mira the Herbalist', kind: 'potions', x: -6.5, z: 5.2, npc: 'woman' },
];

// ---------------------------------------------------------------- nav grid
export function buildGrid(zoneId) {
  const z = ZONES[zoneId];
  const b = z.bounds;
  const cols = Math.ceil((b.maxX - b.minX) / CELL);
  const rows = Math.ceil((b.maxZ - b.minZ) / CELL);
  const blocked = new Uint8Array(cols * rows);
  const R = AGENT_RADIUS;

  const rect = (minX, maxX, minZ, maxZ) => {
    const c0 = Math.max(0, Math.floor((minX - R - b.minX) / CELL));
    const c1 = Math.min(cols - 1, Math.floor((maxX + R - b.minX) / CELL));
    const r0 = Math.max(0, Math.floor((minZ - R - b.minZ) / CELL));
    const r1 = Math.min(rows - 1, Math.floor((maxZ + R - b.minZ) / CELL));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) blocked[r * cols + c] = 1;
  };
  const circle = (x, zz, rad) => {
    const rr = rad + R;
    const c0 = Math.max(0, Math.floor((x - rr - b.minX) / CELL));
    const c1 = Math.min(cols - 1, Math.floor((x + rr - b.minX) / CELL));
    const r0 = Math.max(0, Math.floor((zz - rr - b.minZ) / CELL));
    const r1 = Math.min(rows - 1, Math.floor((zz + rr - b.minZ) / CELL));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const px = b.minX + (c + 0.5) * CELL, pz = b.minZ + (r + 0.5) * CELL;
      if ((px - x) ** 2 + (pz - zz) ** 2 <= rr * rr) blocked[r * cols + c] = 1;
    }
  };

  if (zoneId === 'town') {
    for (const bd of BUILDINGS) rect(bd.cx - bd.w / 2, bd.cx + bd.w / 2, bd.cz - bd.d / 2, bd.cz + bd.d / 2);
    const t = WALL_THICK / 2;
    for (const w of WALLS) rect(Math.min(w.x1, w.x2) - t, Math.max(w.x1, w.x2) + t, Math.min(w.z1, w.z2) - t, Math.max(w.z1, w.z2) + t);
    for (const tw of TOWERS) circle(tw.x, tw.z, tw.r);
    // water west of the quay (except the pier)
    rect(b.minX, QUAY_X - R - 0.01, b.minZ, PIER.minZ - R * 2 - 0.01);
    rect(b.minX, QUAY_X - R - 0.01, PIER.maxZ + R * 2 + 0.01, b.maxZ);
    rect(b.minX, PIER.minX - R * 2, PIER.minZ, PIER.maxZ);
    // nothing walkable north/south beyond the walls on the town side
    rect(b.minX, 34, b.minZ, -34);
    rect(b.minX, 34, 34, b.maxZ);
  } else if (z.cave) {   // a dungeon: solid rock except its chambers and tunnels
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) blocked[r * cols + c] = z.inside(b.minX + (c + 0.5) * CELL, b.minZ + (r + 0.5) * CELL, R) ? 0 : 1;
  } else {
    const rm = z.room;
    rect(b.minX, rm.minX, b.minZ, b.maxZ); rect(rm.maxX, b.maxX, b.minZ, b.maxZ);
    rect(b.minX, b.maxX, b.minZ, rm.minZ); rect(b.minX, b.maxX, rm.maxZ, b.maxZ);
  }
  for (const p of PROPS) {
    if (p.zone !== zoneId) continue;
    if (p.shape === 'c') circle(p.x, p.z, p.r);
    else rect(p.x - p.w / 2, p.x + p.w / 2, p.z - p.d / 2, p.z + p.d / 2);
  }
  // keep portal cells walkable so the hero can reach the door
  for (const p of PORTALS) if (p.zone === zoneId) {
    const c = Math.floor((p.x - b.minX) / CELL), r = Math.floor((p.z - b.minZ) / CELL);
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && rr < rows && cc >= 0 && cc < cols) blocked[rr * cols + cc] = 0;
    }
  }
  return { zoneId, cols, rows, minX: b.minX, minZ: b.minZ, blocked };
}

// ---------------------------------------------------------------- where a player's quests send them next
// For each quest under way (in story order), the places its current step points at:
//   reach -> the spot; talk -> the person; collect -> each item still lying out; escort -> the destination;
//   kill / loot -> the regions where those creatures live; ready to hand in -> the person who takes it.
// Each target: { q, title, x, z, r, label, kind }. Used by the world map, the minimap and the guide arrow.
const regionsOf = (kinds, lvl) => { const out = []; for (const e of ENEMY_SPAWNS) if (kinds.includes(e.kind)) {
  const r = REGIONS.reduce((b, R) => { const d = Math.hypot(e.x - R.x, e.z - R.z) / R.r; return d < b.d ? { R, d } : b; }, { R: null, d: 1.6 }).R;
  if (r && !out.includes(r)) out.push(r); }
  // where the creatures live in several places, keep the ones whose levels suit the quest
  const off = R => Math.max(0, R.lvl[0] - lvl, lvl - R.lvl[1]), best = Math.min(...out.map(off));
  return out.filter(R => off(R) <= best + 1); };
export function questTargets(p) {
  const out = [];
  for (const id of ACT1_FOR_WORLD) {
    const Q = QUESTS_FOR_WORLD[id], st = questState(p, id); if (st !== 'active' && st !== 'ready') continue;
    const add = (x, z, label, kind, r = 2) => out.push({ q: id, title: Q.title, x, z, r, label, kind });
    if (st === 'ready') { const N = QUEST_NPCS_FOR_WORLD[Q.to]; if (N) add(N.x, N.z, `Return to ${N.name}`, 'turnin'); continue; }
    const s = stepOf(p, id); if (!s) continue;
    if (s.type === 'reach') add(s.x, s.z, s.place || s.text, 'reach', s.r || 2);
    else if (s.type === 'talk') { const N = QUEST_NPCS_FOR_WORLD[s.npc]; add(N.x, N.z, `Talk to ${N.name}`, 'talk'); }
    else if (s.type === 'collect') s.spots.forEach(([x, z], i) => { if (!p.qstate[id]?.got?.includes(i)) add(x, z, s.item, 'collect', 1.5); });
    else if (s.type === 'escort') { const [x, z] = s.path[s.path.length - 1]; add(x, z, s.text, 'escort', 3); }
    else if (s.type === 'dungeon' && s.ev === 'enter') add(GLACIER.mouth.x, GLACIER.mouth.z, 'The ice cave on Frostfang Ridge', 'reach', 3);   // Frostfang Glacier's door
    else if (s.kinds) for (const R of regionsOf(s.kinds, Q.level)) add(R.x, R.z, s.text, 'hunt', R.r);
  }
  return out;
}
