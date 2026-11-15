// Frostfang Glacier: the second dungeon (levels 15 and up), an ice world inside the glacier under Frostfang Ridge,
// open to a white sky and falling snow (14 Nov 2026; it replaced a dark crypt that was too gloomy and too like the
// Hollow Deep). Each player gets a private copy ('glacier~<n>' on the server, 'glacier' on the client), like the
// Hollow Deep. Its people are ice golems (a Meshy model at three sizes); kill them all and the Glacial Colossus wakes
// in the Hall of the Colossus.
//
// The way through, west to east:
//   the Ice Gate -> the Snowbound Pass (a wide winding canyon) -> the Frozen Lake (a sheet of ice with open water to
//   go round, frozen boats) -> two ways on, which meet again at the Colossus:
//     north: the Crystal Grotto (glowing ice pillars), the Geode, the Frost Hall
//     east:  the Crevasse, crossed on two narrow ice bridges, to the Frozen Falls
//   and, south of the lake, the Frozen Shrine.
// The walkable space is rooms (circles) + tunnels (capsules) + areas (polygons: the lake), minus holes (open water, the
// crevasse), plus bridges over the holes (shared/dshape.js insideDungeon). Units are metres; it sits far east of
// everything else so its coordinates never meet the town's.
import { insideDungeon } from './dshape.js';

// a wobbly oval as a polygon (the lake's shore), the same every time
const oval = (cx, cz, rx, rz, n, wob, seed) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, k = 1 + wob * Math.sin(a * 3 + seed) * Math.cos(a * 2 - seed * 0.7); return [+(cx + Math.cos(a) * rx * k).toFixed(1), +(cz + Math.sin(a) * rz * k).toFixed(1)]; });

const ROOMS = [
  { id: 'gate', x: 712, z: 0, r: 6.5, name: 'The Ice Gate' },
  { id: 'pass_a', x: 735, z: -6, r: 6, name: 'Snowbound Pass' },
  { id: 'pass_b', x: 753, z: 2, r: 6.5, name: 'Snowbound Pass' },
  { id: 'shrine', x: 800, z: 44, r: 8.5, name: 'The Frozen Shrine' },
  { id: 'grotto', x: 800, z: -40, r: 11, name: 'The Crystal Grotto' },
  { id: 'geode', x: 781, z: -59, r: 6, name: 'The Geode' },
  { id: 'grotto_deep', x: 826, z: -50, r: 8.5, name: 'Deep Grotto' },
  { id: 'frost_hall', x: 858, z: -52, r: 9.5, name: 'The Frost Hall' },
  { id: 'ledge_w', x: 841, z: 7, r: 7, name: 'Crevasse Ledge' },
  { id: 'ledge_e', x: 869, z: 7, r: 6.5, name: 'Far Ledge' },
  { id: 'falls', x: 886, z: 6, r: 13, name: 'The Frozen Falls' },
  { id: 'throne', x: 906, z: -38, r: 15, name: 'Hall of the Colossus', arena: true },
];
const TUNNELS = [
  { x1: 717, z1: 0, x2: 731, z2: -5, w: 8 },        // the pass winds east
  { x1: 739, z1: -5, x2: 749, z2: 0, w: 8.5 },
  { x1: 758, z1: 3, x2: 770, z2: 4, w: 8 },         // onto the lake
  { x1: 800, z1: 27, x2: 800, z2: 37, w: 4.6 },     // lake - shrine
  { x1: 800, z1: -14, x2: 800, z2: -30, w: 6 },     // lake - grotto
  { x1: 791, z1: -47, x2: 785, z2: -54, w: 3.8 },   // grotto - geode
  { x1: 810, z1: -44, x2: 819, z2: -48, w: 4.6 },   // grotto - deep grotto
  { x1: 834, z1: -51, x2: 849, z2: -52, w: 4.6 },   // deep grotto - frost hall
  { x1: 866, z1: -48, x2: 893, z2: -40, w: 5 },     // frost hall - the Colossus
  { x1: 830, z1: 7, x2: 836, z2: 7, w: 6 },         // lake - crevasse ledge
  { x1: 892, z1: -6, x2: 900, z2: -24, w: 6 },      // falls - the Colossus
];
// the frozen lake: a broad sheet of ice
const POLYS = [{ id: 'lake', name: 'The Frozen Lake', x: 800, z: 6, r: 24, pts: oval(800, 6, 34, 21, 22, 0.1, 1.3) }];
// cut out of it: open water on the lake (go round it), and the crevasse between the two ledges
const HOLES = [
  { x: 789, z: -1, r: 4.5 }, { x: 806, z: 14, r: 5 }, { x: 815, z: -7, r: 3.6 }, { x: 795, z: 19, r: 3 }, { x: 822, z: 13, r: 3.8 }, { x: 780, z: 10, r: 3.2 },
  { crevasse: true, pts: [[849, -20], [856, -22], [863, -18], [861, -4], [864, 10], [860, 26], [854, 34], [848, 28], [851, 14], [848, 2], [851, -8]] },
];
// the ice bridges over the crevasse
const BRIDGES = [{ x1: 843, z1: 3, x2: 866, z2: 3, w: 2.6 }, { x1: 843, z1: 14, x2: 866, z2: 14, w: 2.2 }];
// who lives where: [kind, how many]. Ice golems are slow and hit hard; shard golems are small and quick; Rime Casters
// throw ice shards from a distance; Pale Cultists are the Pale King's masked servants.
const LIVES = {
  // milestone 4: two or three kinds a room. Rime Casters (ranged) on the lake and in the open rooms; the Pale King's
  // cultists at his Herald's shrine and on the way to the Colossus.
  // 15 Nov 2026: nearly twice as many (49 -> 93), the user: "significantly more enemies"
  pass_a: [['shard_golem', 5], ['ice_golem', 1]], pass_b: [['shard_golem', 4], ['ice_golem', 1], ['rime_caster', 2]],
  lake: [['ice_golem', 4], ['shard_golem', 9], ['rime_caster', 4]],
  shrine: [['pale_cultist', 5], ['shard_golem', 3]],
  grotto: [['ice_golem', 2], ['shard_golem', 6], ['rime_caster', 2]], geode: [['ice_golem', 1], ['shard_golem', 4]], grotto_deep: [['ice_golem', 2], ['shard_golem', 4], ['rime_caster', 2]],
  frost_hall: [['ice_golem', 2], ['pale_cultist', 5], ['rime_caster', 2]],
  ledge_w: [['shard_golem', 4], ['rime_caster', 2]], ledge_e: [['shard_golem', 3], ['ice_golem', 1]], falls: [['ice_golem', 2], ['shard_golem', 6], ['pale_cultist', 3], ['rime_caster', 2]],
};

// ---- objectives (milestone 1, 14 Nov 2026). The glacier isn't cleared by killing everything: you open it up.
// Three fire braziers on the Frozen Lake (light one by standing beside it and pressing F, or by hitting it with a fire
// skill); when all three burn, the Ice Wall melts. The wall is two barriers of ice: across the tunnel north to the
// Crystal Grotto and across the neck east to the Crevasse. The way south to the Frozen Shrine is always open.
export const BRAZIERS = [{ x: 784, z: 16 }, { x: 818, z: 20 }, { x: 808, z: -11 }];
export const GATES = [
  { id: 'icewall', name: 'The Ice Wall', opens: 'braziers', w: 1.8, segs: [{ x1: 795.5, z1: -21, x2: 804.5, z2: -21 }, { x1: 835.5, z1: 1.5, x2: 835.5, z2: 14.5 }] },
  // milestone 2: the Colossus Seal across both ways into his hall (from the Frost Hall and from the Frozen Falls)
  { id: 'colossus', name: 'The Colossus Seal', opens: 'runes', w: 1.8, segs: [{ x1: 887.0, z1: -45.6, x2: 885.0, z2: -38.6 }, { x1: 900.6, z1: -15.0, x2: 893.0, z2: -18.4 }] },
];
export const GATE_HINT = { braziers: 'Light the three braziers on the Frozen Lake to melt it.', runes: 'It opens for whoever holds three Frost Runes, one from each guardian.' };
// ---- the three guardians (milestone 2), one per area, each holding a Frost Rune. Any order; the shrine's is reachable
// before the Ice Wall melts. `pillars`: where the Crystal Matron's crystal pillars stand (they shield her while any stands)
export const MINIS = [
  { id: 'matron', kind: 'crystal_matron', x: 800, z: -45, place: 'The Crystal Grotto', where: 'north of the lake', pillars: [{ x: 800, z: -34 }, { x: 794.8, z: -43 }, { x: 805.2, z: -43 }] },
  { id: 'warden', kind: 'bridge_warden', x: 868, z: 7, place: 'the Crevasse', where: 'across the ice bridges, east of the lake' },
  { id: 'herald', kind: 'pale_herald', x: 800, z: 48, place: 'The Frozen Shrine', where: 'south of the lake' },
];
// cells of the nav grid a gate covers: a capsule round each segment, grown by `pad` (the walkers' radius)
export function gateCovers(gate, x, z, pad = 0) {
  const r = gate.w / 2 + pad;
  return gate.segs.some(t => { const dx = t.x2 - t.x1, dz = t.z2 - t.z1, L2 = dx * dx + dz * dz || 1, k = Math.max(0, Math.min(1, ((x - t.x1) * dx + (z - t.z1) * dz) / L2));
    return Math.hypot(x - t.x1 - dx * k, z - t.z1 - dz * k) <= r; });
}

// ---- the Colossus's hall (milestone 3): four fire braziers, always burning. His ice armour (from 60% of his life) melts
// when he walks within reach of one: lead him past them
export const HALL_BRAZIERS = [{ x: 912.4, z: -31.6 }, { x: 912.4, z: -44.4 }, { x: 899.6, z: -31.6 }, { x: 899.6, z: -44.4 }];

export const GLACIER = {
  key: 'glacier', zone: 'glacier', name: 'Frostfang Glacier', minLevel: 15, outdoor: true,
  bounds: { minX: 696, maxX: 930, minZ: -76, maxZ: 60 },
  rooms: ROOMS, tunnels: TUNNELS, polys: POLYS, holes: HOLES, bridges: BRIDGES,
  start: { x: 714, z: 0 }, exit: { x: 708, z: 0 },
  mouth: { x: 146, z: 40 },       // the ice cave in the side of Frostfang Ridge, at the east edge of the wilds
  outside: { x: 142, z: 40 },     // where you stand when you come out (or die in it)
  packs: [],                      // filled below from LIVES
  boss: { kind: 'frost_colossus', x: 910, z: -40, up: 1 }, minion: 'shard_golem',
  checkpoint: true,               // dying here wakes you at the Ice Gate of your own copy, with everything you've done still done
  rule: 'gates',                  // progress by objectives (braziers, gates), not a full clear; the boss is there from the start
  braziers: BRAZIERS, gates: GATES, minis: MINIS, hallBraziers: HALL_BRAZIERS,
};
export const inGlacier = (x, z, margin = 0) => insideDungeon(GLACIER, x, z, margin);
// a named place (room or area) by id
export const glacierPlace = id => ROOMS.find(r => r.id === id) || POLYS.find(p => p.id === id) || null;

// each place's creatures, spread through it (seeded: the same spots every time, on the server and in tests)
{ let seed = 7311; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const taken = [], free = (x, z) => inGlacier(x, z, 1.0) && taken.every(([p, q]) => Math.hypot(p - x, q - z) >= 1.8);
  const snap = v => Math.round(v * 2) / 2;
  for (const [id, list] of Object.entries(LIVES)) {
    const r = glacierPlace(id);
    for (const [kind, n] of list) {
      const pts = [];
      for (let tries = 0; tries < 600 && pts.length < n; tries++) {
        const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * r.r * 0.85, x = snap(r.x + Math.cos(a) * d), z = snap(r.z + Math.sin(a) * d);
        if (free(x, z)) { pts.push([x, z]); taken.push([x, z]); }
      }
      GLACIER.packs.push({ kind, pack: id, pts });
    }
  }
}
