// Side missions from Old Nan at the fisherman's hut.
import { questGold, questXp } from '../../quest-pay.js';

// What the mere gave back.
const BOAT = [
  [8, -74],
  [-3.8, -75.3],
  [13.8, -87.3],
];

export const STILLMERE = {
  nets: {
    side: true,
    at: 'Stillmere',
    chapter: 2,
    title: "Old Nan's Nets",
    from: 'nan',
    to: 'nan',
    after: 'firstblood',
    level: 4,
    offer: [
      'The goblins from Rookwood cut my nets off the drying poles. They use them to catch each other, the fools.',
      'Bring me back four good lengths of net. Or what passes for good, after a goblin.',
    ],
    steps: [
      {
        type: 'loot',
        kinds: ['goblin', 'goblin_chief'],
        chance: 0.5,
        item: 'Length of Net',
        goal: 4,
        text: 'Lengths of net taken back',
        hint: 'The goblins of Rookwood, west of the mere.',
      },
    ],
    active: 'The goblins in Rookwood, west of here. Four lengths of net.',
    turnIn: ['Torn, chewed, and one of them has a goblin still in it. They will mend.'],
    reward: {
      xp: questXp(4, 0.35),
      gold: questGold(4, 2),
      items: [
        { slot: 'gloves', rarity: 1, lvl: 4 },
        { potion: 'hp_potion', qty: 2 },
      ],
    },
  },
  lake: {
    side: true,
    at: 'Stillmere',
    chapter: 2,
    title: 'Something in the Mere',
    from: 'nan',
    to: 'nan',
    after: 'nets',
    level: 6,
    offer: [
      'There are lights on the water at night. Pale ones, under the surface, moving against the wind.',
      'My grandmother said the drowned walk out of Stillmere when the north is restless. I laughed at her. I am not laughing now.',
    ],
    steps: [
      {
        type: 'kill',
        kinds: ['wraith'],
        goal: 5,
        text: 'Wraiths of the mere put to rest',
        hint: 'On the shore of Stillmere, round the hut.',
      },
    ],
    active: 'The shore of the mere. Whatever is walking out of it.',
    turnIn: [
      'The lights are gone. For tonight.',
      'My grandmother was right about everything. I wish she had been wrong about one thing.',
    ],
    reward: { xp: questXp(6, 0.4), gold: questGold(6, 2), items: [{ slot: 'amulet', rarity: 1, lvl: 6 }] },
  },
  boat: {
    side: true,
    at: 'Stillmere',
    chapter: 2,
    title: 'What the Mere Gave Back',
    from: 'nan',
    to: 'nan',
    after: 'lake',
    level: 7,
    story: true,
    offer: [
      'My son Tobin took the boat out the night the first black stone came up. The boat came back. Tobin did not.',
      'Since the lights went, the mere has been giving things up along the shore. His things. Will you look? I cannot bear to.',
    ],
    steps: [
      {
        type: 'collect',
        spots: BOAT,
        item: "Tobin's Keepsake",
        text: 'Search the shore of Stillmere',
        hint: "Along the mere's edges: the north shore, the west reeds and the south-east bank.",
        lore: [
          ["A boy's carving knife, the handle wrapped in fishing line."],
          ['A cap, sodden, with "T" stitched inside in his mother\'s hand.'],
          ['A note in a bottle, the ink run: "Lights under the water, going north. Following. Back by dawn. T."'],
        ],
      },
    ],
    active: 'The shore of the mere. Whatever it gave back.',
    turnIn: [
      '"Going north." Everyone is going north, these days. Nobody is coming back from it.',
      "Take this. It was his father's. It should be used.",
    ],
    reward: {
      xp: questXp(7, 0.45),
      gold: questGold(7, 2),
      items: [
        { weapon: true, rarity: 1, lvl: 7 },
        { potion: 'hp_potion', qty: 2 },
      ],
    },
  },
};
