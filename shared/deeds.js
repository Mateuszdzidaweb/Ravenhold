// Deeds: Act 1's side quests with nothing but a number to reach. They start by themselves as a character levels up,
// count whatever it does anywhere in the world, and pay out the moment the number is reached: nobody to visit.
// Each kind has rising steps, the next one starting when the one before is done. Every number counts from the moment
// the quest starts. They are part of QUESTS (shared/quests.js), which explains the fields.
import { questGold, questXp } from './quest-pay.js';

const XP_SIZE = 0.25; // small beside a story quest (0.4 to 0.8): the way to the number already pays experience
const ANYWHERE = 'Any creature counts, in the wilds and in dungeons.';
const CHESTS_HINT = 'In the wilds and in dungeons. A closed chest near you shows on the minimap.';
const STONES_HINT = 'In the wilds and in dungeons. A broken stone is replaced somewhere else a few minutes later.';

function deed({ chapter, title, level, after, step, active, gold, items, mats }) {
  return {
    side: true,
    deed: true,
    auto: true,
    chapter,
    title,
    level,
    after,
    steps: [step],
    active,
    reward: {
      xp: questXp(level, XP_SIZE),
      gold: questGold(level, gold),
      items,
      ...(mats && { mats }),
    },
  };
}

export const DEEDS = {
  // ---- monsters
  cull1: deed({
    chapter: 1, title: 'Fewer Teeth', level: 3, after: 'firstskill',
    step: { type: 'kill', goal: 50, text: 'Monsters slain', hint: ANYWHERE },
    active: 'Anything that hunts outside the walls. The town sleeps a little better for every one.',
    gold: 3, items: [{ slot: 'gloves', rarity: 1, lvl: 4 }],
  }),
  cull2: deed({
    chapter: 3, title: 'The Long Cull', level: 8, after: 'cull1',
    step: { type: 'kill', goal: 150, text: 'Monsters slain', hint: ANYWHERE },
    active: 'Fifty was a start. They breed faster than Hale can bury her dead.',
    gold: 4, items: [{ slot: 'ring', rarity: 1, lvl: 9 }, { stone: 'graft', qty: 1 }],
  }),
  cull3: deed({
    chapter: 4, title: 'Nothing Left to Howl', level: 13, after: 'cull2',
    step: { type: 'kill', goal: 300, text: 'Monsters slain', hint: ANYWHERE },
    active: 'Walk until the valley is quiet. Then walk a little further.',
    gold: 6, items: [{ weapon: true, rarity: 2, lvl: 15 }, { stone: 'wyrd', qty: 2 }],
  }),

  // ---- chests
  hoard1: deed({
    chapter: 2, title: 'Finders, Keepers', level: 5, after: 'provisions',
    step: { type: 'chest', goal: 5, text: 'Chests opened', hint: CHESTS_HINT },
    active: 'People buried what they could not carry. Most of them are not coming back for it.',
    gold: 4, items: [{ slot: 'belt', rarity: 1, lvl: 6 }],
  }),
  hoard2: deed({
    chapter: 3, title: 'Dead Men\'s Savings', level: 9, after: 'hoard1',
    step: { type: 'chest', goal: 10, text: 'Chests opened', hint: CHESTS_HINT },
    active: 'Every camp has a strongbox, and every strongbox has a few dead owners.',
    gold: 6, items: [{ slot: 'amulet', rarity: 1, lvl: 10 }, { stone: 'hollow', qty: 2 }],
  }),
  hoard3: deed({
    chapter: 4, title: 'Every Lock in the Valley', level: 14, after: 'hoard2',
    step: { type: 'chest', goal: 15, text: 'Chests opened', hint: CHESTS_HINT },
    active: 'The raiders took it from the carts. Take it from the raiders.',
    gold: 10, items: [{ slot: 'ring', rarity: 2, lvl: 15 }, { stone: 'crown', qty: 1 }],
  }),

  // ---- Rift Stones
  rift1: deed({
    chapter: 3, title: 'Cracks in the Ground', level: 7, after: 'stones',
    step: { type: 'stone', goal: 3, text: 'Rift Stones broken', hint: STONES_HINT },
    active: 'One broken stone proved it can be done. Three will prove it was not luck.',
    gold: 3, items: [{ stone: 'wyrd', qty: 2 }], mats: { scrap: 40 },
  }),
  rift2: deed({
    chapter: 4, title: 'Breaker of Stones', level: 11, after: 'rift1',
    step: { type: 'stone', goal: 6, text: 'Rift Stones broken', hint: STONES_HINT },
    active: 'They grow back. So does the habit of breaking them.',
    gold: 5, items: [{ slot: 'helmet', rarity: 1, lvl: 12 }, { stone: 'graft', qty: 2 }], mats: { scrap: 60, gstone: 2 },
  }),
  rift3: deed({
    chapter: 5, title: 'Silence the Rift', level: 16, after: 'rift2',
    step: { type: 'stone', goal: 10, text: 'Rift Stones broken', hint: STONES_HINT },
    active: 'Break enough of them and, for one night, the ground stops humming.',
    gold: 7, items: [{ slot: 'amulet', rarity: 2, lvl: 17 }, { stone: 'seal', qty: 1 }], mats: { scrap: 100, gstone: 3 },
  }),

  // ---- dungeons
  delver: deed({
    chapter: 4, title: 'Back into the Dark', level: 11, after: 'deep',
    step: {
      type: 'dungeon', ev: 'boss', dk: 'any', goal: 3, text: 'Dungeons cleared',
      hint: 'Kill the boss of the Hollow Deep or Frostfang Glacier. Each time you go in, it fills up again.',
    },
    active: 'Whatever you killed down there, something has already taken its place.',
    gold: 6, items: [{ slot: 'boots', rarity: 2, lvl: 12 }, { stone: 'crown', qty: 1 }],
  }),
};
