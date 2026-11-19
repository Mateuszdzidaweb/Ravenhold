// Rift Stones (14 Nov 2026): cursed standing stones that turn up at random places. Break one and creatures pour out of
// it, a wave each time its life falls past a threshold; when it shatters it leaves items and potions. Every map has its
// own colour of rift (the client's src/render/rift.js). Shared by the server (Sim: placing, waves, loot) and the client.
export const RIFT = {
  wild: 4,                      // stones in the wilds at a time
  respawn: [180, 300],          // seconds before a broken one is replaced, somewhere else
  apart: 18,                    // metres from each other, from chests and from the dungeon doors
  dungeon: { cave: 1, glacier: 2 },   // stones in each run of a dungeon, in rooms other than the first and the boss's
  // 19 Nov 2026 (the user: stones should take longer to break and bring more creatures): four waves, not three, and 14
  // creatures, not 8; the stone's own life 60% more (rift_stone in shared/sim/common.js)
  waves: [0.8, 0.6, 0.4, 0.2],  // a wave each time its life falls below these
  waveSize: [3, 3, 4, 4],       // creatures in each wave: quick ones (life up to `light`); the last wave brings one big one with it
  light: 100,                   // a creature with more base life than this is a big one (bears, brutes, ice golems)
  waveR: [2.5, 4.5],            // how far from the stone they come out
  fade: 30,                     // wave creatures left alone this long go back into the rift
  // who comes out where no creatures live nearby
  kinds: { town: ['wolf'], cave: ['cave_wolf', 'cultist'], glacier: ['shard_golem', 'rime_caster', 'pale_cultist']  },
};
