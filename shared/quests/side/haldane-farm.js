// Side missions from Marta Haldane at the farm.
import { questGold, questXp } from '../../quest-pay.js';

export const HALDANE_FARM = {
  barley: {
    side: true,
    at: 'Haldane Farm',
    chapter: 2,
    title: 'The Bear in the Barley',
    from: 'marta',
    to: 'marta',
    after: 'barn',
    level: 5,
    offer: [
      'Something big has come down from the hills into the southern fields. A cave bear, white at the muzzle.',
      'Father says leave it be. Father says that about everything bigger than a goat. Kill it before it learns where the hives are.',
    ],
    steps: [
      {
        type: 'kill',
        kinds: ['cave_bear'],
        goal: 1,
        text: 'Cave Bear slain',
        hint: 'In the Southern Fields, west of the farm. Alone, and very large.',
      },
    ],
    active: 'The fields west of the farm. The big one, alone.',
    turnIn: ['Dead? Then the barley gets harvested this year. I will tell Father you asked nicely.'],
    reward: { passive: 1, xp: questXp(5, 0.4), gold: questGold(5, 2), items: [{ slot: 'helmet', rarity: 1, lvl: 6 }] },
  },
  calf: {
    side: true,
    at: 'Haldane Farm',
    chapter: 2,
    title: 'The Drowned Calf',
    from: 'marta',
    to: 'marta',
    after: 'barley',
    level: 6,
    offer: [
      'Our best calf went down to the pond and did not come back. Goblins, I think; the ones Gristle did not take with him.',
      "Find what is left of her. And her bell: it was my mother's.",
    ],
    steps: [
      {
        type: 'kill',
        kinds: ['goblin', 'goblin_chief'],
        goal: 6,
        text: 'Goblins slain by Haldane Pond',
        hint: 'Round Haldane Pond, south-east of the farmhouse.',
      },
      {
        type: 'collect',
        spots: [[100, 76]],
        item: 'Calf Bell',
        text: "Find the calf's bell by the pond",
        lore: [
          ["A brass bell on a red strap, half in the reeds. The calf is nowhere. The goblins' fire is still warm."],
        ],
      },
    ],
    active: "Haldane Pond, south-east of the house. Goblins, and Mother's bell.",
    turnIn: ["Mother's bell. I will hang it in the kitchen.", 'The calf we will not talk about.'],
    reward: {
      xp: questXp(6, 0.35),
      gold: questGold(6, 2),
      items: [
        { slot: 'belt', rarity: 1, lvl: 6 },
        { potion: 'hp_potion', qty: 2 },
      ],
    },
  },
  millstone: {
    side: true,
    at: 'Haldane Farm',
    chapter: 2,
    title: 'The Stolen Millstone',
    from: 'marta',
    to: 'haldane',
    after: 'calf',
    level: 7,
    offer: [
      "The goblins took the pins out of the windmill's stone and ran off with them. No pins, no flour.",
      'They carry their loot on them like magpies. Get the pins back, and give them to Father. He will pretend he fixed the mill himself.',
    ],
    steps: [
      {
        type: 'loot',
        kinds: ['goblin', 'goblin_chief'],
        chance: 0.45,
        item: 'Millstone Pin',
        goal: 4,
        text: 'Millstone Pins taken back',
        hint: 'Goblins anywhere round the farm, or in Rookwood, may carry one.',
      },
    ],
    active: 'Four iron pins, from goblin pockets. Then Father.',
    turnIn: [
      'Pins. Good iron, too. I will have the mill turning by morning.',
      'Marta? No, I do not need help with it. Thank you for asking.',
    ],
    reward: { xp: questXp(7, 0.35), gold: questGold(7, 2), items: [{ weapon: true, rarity: 1, lvl: 7 }], mats: { scrap: 20 } },
  },
};
