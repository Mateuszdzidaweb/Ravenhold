// How big each creature is, in metres: [height of its name, radius, height]. Animals are low and long. Used for what
// you can click, where the name goes, and the size of the ice, blood and other effects on it.
const PERSON = [2.05, 0.55, 2];

const BODIES = {
  candle_wraith: [3.1, 0.75, 2.8],
  rift_stone: [3.0, 1.3, 2.2],
  crystal_matron: [3.6, 1.0, 3.4],
  bridge_warden: [3.9, 1.1, 3.6],
  pale_herald: [2.4, 0.6, 2.3],
  crystal_pillar: [3.0, 0.75, 2.6],
  ice_golem: [3.0, 0.8, 2.8],
  shard_golem: [2.0, 0.55, 1.6],
  frost_colossus: [5.2, 1.7, 4.6],
  cave_wolf: [1.3, 0.6, 1.05],
  cultist: [2.05, 0.55, 2],
  brute: [2.8, 0.75, 2.7],
  hollow_king: [4.4, 1.6, 3.6],
  captain: [2.3, 0.6, 2.2],
  wolf: [1.2, 0.6, 1.0],
  wolf_black: [1.25, 0.6, 1.05],
  dire_wolf: [1.6, 0.75, 1.3],
  pack_leader: [1.8, 0.8, 1.45],
  bear: [1.85, 0.9, 1.5],
  bear_black: [1.85, 0.9, 1.5],
  cave_bear: [2.35, 1.1, 1.9],
  blight_wolf: [1.35, 0.65, 1.1],
  frost_wolf: [1.4, 0.68, 1.15],
  ash_bear: [2.0, 0.95, 1.6],
  storm_bear: [2.6, 1.2, 2.1],
  warlord: [2.6, 0.7, 2.5],
};

export function bodyOf(kind) {
  return BODIES[kind] || PERSON;
}
