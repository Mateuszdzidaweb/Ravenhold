// Frostfang Glacier: the second dungeon (levels 15 and up), an ice world inside the glacier under Frostfang Ridge, open
// to a white sky and falling snow (it replaced a dark crypt that was too gloomy and too like the Hollow Deep). Each
// player gets a private copy ('glacier~<n>' on the server, 'glacier' on the client), like the Hollow Deep. Its people
// are ice golems (a Meshy model at three sizes); kill them all and the Glacial Colossus wakes in the Hall of the
// Colossus.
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
import DATA from './maps/dungeons.json' with { type: 'json' };

// Its shape, creatures and where the objectives stand are in shared/maps/dungeons.json (edited in /editor): rooms
// (circles), tunnels (capsules), the Frozen Lake (a polygon), holes (open water, the crevasse), the two ice bridges,
// the packs, and the positions below. How the objectives work stays here and in shared/sim.js.
export const GLACIER = DATA.dungeons.find(dungeon => dungeon.key === 'glacier');

// ---- objectives (milestone 1). The glacier isn't cleared by killing everything: you open it up.
// Three fire braziers on the Frozen Lake (light one by standing beside it and pressing F, or by hitting it with a fire
// skill); when all three burn, the Ice Wall melts. The wall is two barriers of ice: across the tunnel north to the
// Crystal Grotto and across the neck east to the Crevasse. The way south to the Frozen Shrine is always open.
// The Colossus Seal (milestone 2) closes both ways into his hall until you hold the three guardians' Frost Runes.
export const BRAZIERS = GLACIER.braziers;
export const GATES = GLACIER.gates;

export const GATE_HINT = {
  braziers: 'Light the three braziers on the Frozen Lake to melt it.',
  runes: 'It opens for whoever holds three Frost Runes, one from each guardian.',
};

// ---- the three guardians (milestone 2), one per area, each holding a Frost Rune. Any order; the shrine's is reachable
// before the Ice Wall melts. `pillars`: where the Crystal Matron's crystal pillars stand (they shield her while any
// stands)
export const MINIS = GLACIER.minis;

// cells of the nav grid a gate covers: a capsule round each segment, grown by `pad` (the walkers' radius)
export function gateCovers(gate, x, z, pad = 0) {
  const r = gate.w / 2 + pad;
  return gate.segs.some(segment => {
    const dx = segment.x2 - segment.x1;
    const dz = segment.z2 - segment.z1;
    const L2 = dx * dx + dz * dz || 1;
    const k = Math.max(0, Math.min(1, ((x - segment.x1) * dx + (z - segment.z1) * dz) / L2));
    return Math.hypot(x - segment.x1 - dx * k, z - segment.z1 - dz * k) <= r;
  });
}

// ---- the Colossus's hall (milestone 3): four fire braziers, always burning. His ice armour (from 60% of his life)
// melts
// when he walks within reach of one: lead him past them
export const HALL_BRAZIERS = GLACIER.hallBraziers;

export const inGlacier = (x, z, margin = 0) => insideDungeon(GLACIER, x, z, margin);
// a named place (room or area) by id
export const glacierPlace = id =>
  GLACIER.rooms.find(r => r.id === id) || GLACIER.polys.find(polygon => polygon.id === id) || null;
