// Kinds without a model of their own: which model stands in for them, how much bigger, and in what colour.

// `tint`: what the model's colours are multiplied by, [red, green, blue] (above 1 lightens), or a colour.
// `look`: see materials.js.
const STAND_INS = {
  captain: { model: 'bandit', size: 1.12, tint: 0x8a7a70 },
  goblin_chief: { model: 'goblin', size: 1.25, tint: [0.78, 0.72, 0.62] },
  // the main story's named elites
  gristle: { model: 'goblin', size: 1.45, tint: [0.95, 0.66, 0.48] }, // rust-brown
  bellringer: { model: 'skeleton_knight', size: 1.2, tint: [0.72, 0.62, 0.5] }, // sooty, scorched mail
  mire_mother: { model: 'cultist', size: 1.22, tint: [0.6, 0.95, 0.55] }, // green from the mire's fire
  grave_herald: { model: 'pale_cultist', size: 1.3, look: 'herald' },
  wolf_black: { model: 'wolf', size: 1.05, tint: [0.42, 0.4, 0.4] },
  dire_wolf: { model: 'wolf', size: 1.38, tint: [0.62, 0.56, 0.5] },
  pack_leader: { model: 'wolf', size: 1.52, tint: [1.75, 1.75, 1.8] },
  bear_black: { model: 'bear', size: 1.0, tint: [0.3, 0.29, 0.3] },
  cave_bear: { model: 'bear', size: 1.32, tint: [1.35, 1.38, 1.3] },
  // the deep wilds: coloured for their element
  blight_wolf: { model: 'wolf', size: 1.15, tint: [0.62, 0.7, 0.36] },
  frost_wolf: { model: 'wolf', size: 1.22, tint: [1.55, 1.7, 1.85] },
  ash_bear: { model: 'bear', size: 1.12, tint: [0.26, 0.23, 0.22] },
  storm_bear: { model: 'bear', size: 1.48, tint: [0.5, 0.56, 0.7] },
  // the Hollow Deep
  cave_wolf: { model: 'wolf', size: 1.12, tint: [0.78, 0.8, 0.9] }, // pale and blind
  hollow_king: { model: 'bear', size: 2.1, tint: [0.78, 0.66, 0.72] },
  // Frostfang Glacier
  ice_golem: { model: 'bandit', size: 1.45, look: 'ice' }, // if its own can't be loaded
  frozen_warrior: { model: 'bandit', size: 1.0, look: 'ice' }, // the shrine's statues
  crystal_matron: { model: 'ice_golem', size: 1.25, tint: [1.25, 1.0, 1.55] }, // violet
  bridge_warden: { model: 'ice_golem', size: 1.4, tint: [0.62, 0.74, 1.0] }, // dark blue
  pale_herald: { model: 'pale_cultist', size: 1.2, look: 'herald' },
  shard_golem: { model: 'ice_golem', size: 0.62, tint: [1.1, 1.2, 1.35] },
  frost_colossus: { model: 'ice_golem', size: 1.9, tint: [1.3, 1.4, 1.5] }, // pale, to stand out on his blue floor
};

// When the golem's model can't be loaded either.
const SECOND_STAND_INS = {
  shard_golem: { model: 'bandit', size: 0.95, look: 'ice' },
  frost_colossus: { model: 'bandit', size: 2.4, look: 'ice' },
};

// `models`: those that have loaded, by id. Returns { model, modelId, size, tint, look }, or null if there is none.
export function findFigureModel(kind, models) {
  if (models[kind]) return { model: models[kind], modelId: kind, size: 1 };
  const standIn = [STAND_INS[kind], SECOND_STAND_INS[kind]].find(entry => entry && models[entry.model]);
  if (!standIn) return null;
  const { model: modelId, size, tint, look } = standIn;
  return { model: models[modelId], modelId, size, tint, look };
}
