// Side missions from Sergeant Pell at the watch post.
import { questGold, questXp } from '../../quest-pay.js';
import { RAIDERS } from '../creature-kinds.js';

export const WATCH_POST = {
  letters: {
    side: true,
    at: 'The Watch Post',
    chapter: 3,
    title: 'Orders in Blood',
    from: 'pell',
    to: 'pell',
    after: 'cargo',
    level: 8,
    offer: [
      'Those raiders knew which carts carried coin and which carried turnips. Someone tells them.',
      'Their captains carry orders. Bring me three of their sealed letters.',
    ],
    steps: [
      { type: 'loot', kinds: RAIDERS, chance: 0.35, item: 'Sealed Letter', goal: 3, text: 'Sealed Letters taken' },
    ],
    active: 'Marauders on the old road carry the letters. Search the bodies.',
    turnIn: [
      'Caravan days. Escort sizes. Toll times. Whoever wrote these works in your harbour. Keep this between us.',
    ],
    reward: {
      xp: questXp(8, 0.3),
      gold: questGold(8, 2),
      items: [
        { slot: 'body', rarity: 1, lvl: 8 },
        { potion: 'mp_potion', qty: 3 },
      ],
    },
  },
  patrol: {
    side: true,
    at: 'The Watch Post',
    chapter: 3,
    title: 'The Missing Patrol',
    from: 'pell',
    to: 'pell',
    after: 'letters',
    level: 10,
    offer: [
      'Three of my men walked the road at dusk four days ago. They have not walked back.',
      'Find them. Whatever is left. And if a raider captain is wearing their boots, take the boots back.',
    ],
    steps: [
      {
        type: 'collect',
        spots: [
          [70, -6],
          [76, 8],
          [86, -14],
        ],
        item: 'Garrison Tag',
        text: 'Find the patrol along the road',
        hint: "Along Marauders' Road, west and east of the post.",
        lore: [
          ['A garrison tag on a broken chain, in the ditch. The name is Hobb.'],
          ['Two tags tied together with a strip of cloak. Someone tried to carry the other.'],
          ["The last tag, nailed to a tree, with a raider's mark scratched under it. A message."],
        ],
      },
      {
        type: 'kill',
        kinds: ['captain'],
        goal: 1,
        text: 'A raider captain slain',
        hint: "The raider captains on Marauders' Road and in the warcamp.",
      },
    ],
    active: 'The road, both ways from the post. The tags, and a captain.',
    turnIn: [
      'Hobb, Dace and Little Wenn. I will write to their mothers tonight.',
      'Thank you for bringing them back. Even like this.',
    ],
    reward: {
      xp: questXp(10, 0.45),
      gold: questGold(10, 3),
      items: [
        { slot: 'gloves', rarity: 1, lvl: 10 },
        { potion: 'hp_potion', qty: 3 },
      ],
    },
  },
};
