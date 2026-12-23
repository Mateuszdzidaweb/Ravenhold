// Side missions from Gerrit the woodcutter.
import { questGold, questXp } from '../../quest-pay.js';

// Felled oaks.
const TIMBER = [
  [56, -36],
  [64, -26],
  [52.8, -27.3],
  [66, -34],
];

export const WOLFWOOD = {
  bracken: {
    side: true,
    at: 'The Wolfwood',
    chapter: 3,
    title: 'Bears in the Bracken',
    from: 'gerrit',
    to: 'gerrit',
    after: 'vmark',
    level: 7,
    offer: [
      'The bears in Bracken Hollow have got bold. One took my mule from her rope, twenty paces from this door.',
      'Four of them. That should teach the rest some manners.',
    ],
    steps: [
      {
        type: 'kill',
        kinds: ['bear', 'bear_black'],
        goal: 4,
        text: 'Bears slain in Bracken Hollow',
        hint: 'Bracken Hollow, north of the town.',
      },
    ],
    active: 'Bracken Hollow, north of the town. Four bears.',
    turnIn: ['Four. The mule is still dead, but I feel better.'],
    reward: { xp: questXp(7, 0.35), gold: questGold(7, 2), items: [{ slot: 'body', rarity: 1, lvl: 7 }] },
  },
  claws: {
    side: true,
    at: 'The Wolfwood',
    chapter: 3,
    title: 'The Clawed Trees',
    from: 'gerrit',
    to: 'gerrit',
    after: 'bracken',
    level: 8,
    offer: [
      'Something is marking the old trees in the Wolfwood. Claw marks higher than my head, fresh every morning.',
      'Wolves do not climb. Find out what does, and kill it.',
    ],
    steps: [
      {
        type: 'reach',
        x: 60,
        z: -30,
        r: 5,
        place: 'The Clawed Trees',
        text: 'Look at the clawed trees in the Wolfwood',
        hint: 'The heart of the Wolfwood, south of the hut.',
        lore: [
          'Deep gouges in the bark, higher than a man can reach. Wolf hair in the cuts: grey, coarse, a lot of it.',
          'Not one wolf. A very large one, standing on its hind legs to sharpen its claws.',
        ],
      },
      {
        type: 'kill',
        kinds: ['dire_wolf'],
        goal: 3,
        text: 'Dire wolves slain',
        hint: 'The big grey wolves of the Wolfwood.',
      },
    ],
    active: 'The heart of the Wolfwood. Whatever stands that tall.',
    turnIn: ['Dire wolves. Of course. Nothing in these woods is ever the size it should be.'],
    reward: {
      xp: questXp(8, 0.35),
      gold: questGold(8, 2),
      items: [
        { slot: 'boots', rarity: 1, lvl: 8 },
        { potion: 'hp_potion', qty: 2 },
      ],
    },
  },
  timber: {
    side: true,
    at: 'The Wolfwood',
    chapter: 3,
    title: 'Timber for the Post',
    from: 'gerrit',
    to: 'pell',
    after: 'claws',
    level: 9,
    offer: [
      'Pell at the watch post wants oak for a new palisade. I felled four, but I am not hauling them past raiders at my age.',
      'Mark the logs for him; his men will drag them. Then tell him the wood is paid for. It is not, but tell him anyway.',
    ],
    steps: [
      {
        type: 'collect',
        spots: TIMBER,
        item: 'Marked Oak',
        text: 'Oak logs marked for the watch post',
        hint: 'Four felled oaks lie in the Wolfwood, round the hut. Click one to mark it.',
      },
    ],
    active: 'Four logs in the Wolfwood. Then Pell, at the watch post.',
    turnIn: [
      'Gerrit says it is paid for? Gerrit has never in his life given anything away.',
      'Tell him thank you. Then tell him I will pay him when the road pays me.',
    ],
    reward: { xp: questXp(9, 0.35), gold: questGold(9, 2), items: [{ slot: 'helmet', rarity: 1, lvl: 9 }], mats: { scrap: 30 } },
  },
};
