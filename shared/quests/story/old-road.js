// The main story, chapter III (levels 7-11): raiders, the marked crates and the Hollow Deep.
import { questGold, questXp } from '../../quest-pay.js';
import { RAIDERS } from '../creature-kinds.js';

// The raiders' wagons on Marauders' Road.
const ROAD_CRATES = [
  [78, 4],
  [84, 6],
  [90, -4],
  [94, 2],
  [88, 8],
];

export const OLD_ROAD = {
  cargo: {
    main: true,
    chapter: 3,
    title: 'The Drowned Cargo',
    from: 'pell',
    to: 'pell',
    after: 'stones',
    level: 7,
    offer: [
      'The raiders on this road stop every cart, take what they like and burn the rest. Except the crates.',
      'They keep some crates, and they guard them better than their own captain. Crowned V on the lids. Same mark the storm washed up in the harbour.',
      'Kill enough of them to get at the wagons. Bring me five of those crates. And light the stone by the post while you are about it: I would like a way home that does not walk past them.',
    ],
    steps: [
      {
        type: 'kill',
        kinds: RAIDERS,
        goal: 8,
        text: 'Marauders slain on the old road',
        hint: "Along Marauders' Road, east of the watch post.",
      },
      {
        type: 'collect',
        spots: ROAD_CRATES,
        item: 'Crowned-V Crate',
        text: "Crates taken from the raiders' wagons",
        hint: "They lie by the raiders' wagons along the road. Click one to take it.",
      },
      {
        type: 'way',
        id: 'post',
        text: "Light the watch post's waystone",
        hint: 'The standing stone beside the watch post. Walk up to it.',
      },
    ],
    active: 'Eight raiders, five crates, one stone. The road east of my post.',
    turnIn: [
      'Rotroot. Sacks of it, packed in straw like it was wine.',
      'You do not grow rotroot. You feed it to things you want to go mad.',
      'Somebody in your harbour is marking these crates. Find out who.',
    ],
    next: "Ask in town whose mark the crowned V is: the clerk, Ysolde Marr, keeps the harbour's marks.",
    reward: {
      xp: questXp(7, 0.55),
      gold: questGold(7, 3),
      items: [
        { slot: 'body', rarity: 1, lvl: 7 },
        { potion: 'hp_potion', qty: 3 },
      ],
    },
  },
  vmark: {
    main: true,
    chapter: 3,
    title: 'Whose Mark?',
    from: 'pell',
    to: 'gerrit',
    after: 'cargo',
    level: 8,
    offer: [
      'Take one of these lids to town. Somebody at the harbour knows that mark.',
      'And one of the raiders had this on him: "Collect at the woodcutter\'s, new moon." Gerrit the woodcutter is no raider. If they are meeting near his hut, he will have seen it.',
    ],
    steps: [
      {
        type: 'talk',
        npc: 'ysolde',
        text: 'Ask Ysolde Marr whose mark it is',
        say: [
          "A crowned V. That is the Vael counting house: Corin Vael keeps the harbour's books.",
          'Every crate that lands is meant to carry a customs seal. These carry none.',
          'Ask him about it. Politely. Men who keep books keep grudges too.',
        ],
      },
      {
        type: 'talk',
        npc: 'corin',
        text: 'Ask Corin Vael about the crates',
        say: [
          'Mine? No. No, half the harbour uses a crown on its marks.',
          'Rotroot? I have never heard the word. I deal in cloth and salt.',
          '...You are still standing there. Was there something else?',
        ],
      },
      {
        type: 'talk',
        npc: 'gerrit',
        text: 'Find Gerrit the woodcutter in the Wolfwood',
        hint: 'North-east of the town, in the Wolfwood: a small hut with log piles and an axe in a stump.',
        say: [
          'Raiders at my hut? No. But I have seen carts go up the hollow road at night, past the Black Mire, with lanterns hooded.',
          'And men in black robes who walk into the bog as if it were a road.',
        ],
      },
    ],
    active: "Ysolde Marr, then Corin Vael. Then Gerrit's hut in the Wolfwood.",
    turnIn: ['I chop wood. I do not chase robed men into bogs.', 'But you do, it seems.'],
    next: 'Gerrit the woodcutter knows where the robed men go: the Black Mire.',
    reward: {
      xp: questXp(8, 0.45),
      gold: questGold(8, 2),
      items: [
        { slot: 'gloves', rarity: 1, lvl: 8 },
        { potion: 'mp_potion', qty: 3 },
      ],
    },
  },
  woodcutter: {
    main: true,
    chapter: 3,
    title: "The Woodcutter's Warning",
    from: 'gerrit',
    to: 'gerrit',
    after: 'vmark',
    level: 8,
    offer: [
      'They meet at the Black Mire, in the hollow north of the road. Black robes, a fire that burns green, and an old woman they call Mother.',
      'The wolves round the mire have gone grey in the tongue. They bite like they hate you personally.',
      'Go and look. Come back and tell me I am wrong.',
    ],
    steps: [
      {
        type: 'kill',
        kinds: ['cultist'],
        goal: 8,
        text: 'Hollow Cultists slain at the Black Mire',
        hint: 'The Black Mire, in the Blighted Hollow north-east of the Wolfwood.',
      },
      {
        type: 'kill',
        kinds: ['mire_mother'],
        goal: 1,
        text: 'Mother Mire slain',
        hint: 'The old woman by the green fire. Her flames burn; keep moving.',
      },
      {
        type: 'reach',
        x: 92,
        z: -31,
        r: 3,
        place: 'The Mire Altar',
        text: "Search the cultists' altar",
        hint: 'Beside the bog where they gathered.',
        lore: [
          'A table of planks over the bog, crusted with green wax. Sacks of rotroot under it, crowned-V stamps on every one.',
          'A map is nailed to the table: the northern hills, a cave mouth circled three times, and one word: "deeper".',
        ],
      },
    ],
    active: 'The Black Mire. The robes, their Mother, and whatever they were planning.',
    turnIn: [
      'A cave in the northern hills. The trappers call it the Hollow Deep. They stopped going in years ago.',
      'That scholar of yours will want to hear about this. And I will want to hear that you came back out.',
    ],
    next: "The cultists' map leads to the Hollow Deep. Gerrit knows the way in.",
    reward: {
      xp: questXp(8, 0.6),
      gold: questGold(8, 3),
      items: [
        { slot: 'helmet', rarity: 1, lvl: 8 },
        { potion: 'hp_potion', qty: 3 },
      ],
    },
  },
  deep: {
    main: true,
    chapter: 3,
    title: 'Into the Hollow Deep',
    from: 'gerrit',
    to: 'orla',
    after: 'woodcutter',
    level: 9,
    offer: [
      'The cave is north, past the hills: a den the size of a hall, with torches either side. Somebody keeps them lit.',
      'The trappers say something old sleeps at the bottom. If those robes have woken it, you will know.',
      'Go down. And come home by the short road: a portal home is cheaper than a funeral.',
    ],
    steps: [
      {
        type: 'reach',
        x: 44,
        z: -85,
        r: 4,
        place: 'The Hollow Deep',
        text: 'Find the cave in the northern hills',
        hint: 'Far to the north, past the woods: a den the size of a hall, with torches either side.',
      },
      {
        type: 'dungeon',
        ev: 'enter',
        dk: 'cave',
        text: 'Enter the Hollow Deep',
        hint: "Click the cave mouth. The cave is yours (and your party's) until you leave.",
      },
      {
        type: 'stone',
        dk: 'cave',
        goal: 1,
        text: 'Break the Rift Stone in the deep',
        hint: "One stone stands somewhere in the cave's chambers. The minimap shows it once you are close.",
      },
      {
        type: 'dungeon',
        ev: 'boss',
        dk: 'cave',
        text: 'Defeat the Hollow King',
        hint: 'He wakes when the last creature in the cave is dead. Keep moving: he hits like a falling roof.',
      },
      {
        type: 'tut',
        k: 'portal',
        text: 'Open a town portal home',
        hint: 'Press T (or the Town button on the bar) and stand still while it opens. Walk back through it to return where you were.',
      },
    ],
    active: 'The Hollow Deep, in the northern hills. Break the stone, kill the king, portal home, then tell Orla Venn.',
    turnIn: [
      'A king of the cave, woken by a stone. And the stone was cold.',
      'Every one of them is cold. Every one of them a little further north. As if something were knocking from the other side.',
      'You have earned this. I took it off a dead trapper at the cave mouth; he will not miss it.',
    ],
    next: 'Captain Hale has a name for whoever sells rotroot to cultists.',
    reward: {
      passive: 1,
      xp: questXp(9, 0.75),
      gold: questGold(9, 4),
      items: [
        { weapon: true, rarity: 2, lvl: 9 },
        { stone: 'hollow', qty: 1 },
        { potion: 'hp_potion', qty: 3 },
      ],
    },
  },
  ledger: {
    main: true,
    chapter: 3,
    title: "The Clerk's Ledger",
    from: 'hale',
    to: 'ysolde',
    after: 'deep',
    level: 10,
    offer: [
      'The crates carried the Vael mark. So did the poison at the mire. Corin says he deals in cloth and salt.',
      'He keeps a second ledger hidden behind his warehouse. Everyone knows; nobody has looked. Find it.',
      'Then put it in front of him, and then in front of Ysolde Marr: the council will want it in writing.',
    ],
    steps: [
      {
        type: 'collect',
        spots: [[-22.8, -19.5]],
        item: 'Hidden Ledger',
        text: 'Find the hidden ledger',
        hint: 'Behind the warehouse by the harbour. Click it to pick it up.',
        lore: [
          [
            'A slim ledger wrapped in oilcloth. Caravan days, escort sizes, toll times, each line with a sum beside it.',
            'The last page: "B. — rotroot, 12 sacks, new moon. Paid."',
          ],
        ],
      },
      {
        type: 'talk',
        npc: 'corin',
        text: 'Confront Corin Vael',
        say: [
          'Where did you... give me that. Please.',
          'I owed money to men who do not forgive debts. Brannoc paid them off. All I had to do was write down caravan days.',
          'I did not know about the poison. I swear I did not. Tell Hale... tell her I will stand before the council.',
        ],
      },
      {
        type: 'talk',
        npc: 'wend',
        text: 'Tell Wend before the hearing',
        say: [
          'Corin. Thirty years I have known him. He used to bring my children sweets off the boats.',
          'Say it plainly at the hearing. He owes the town that much, and so do we.',
        ],
      },
    ],
    active: 'The ledger is behind the warehouse. Then Corin, then Wend. Bring it all to Ysolde Marr.',
    turnIn: [
      'The council heard it. Corin will lose the counting house and spend a year in the gaol, and he thanked us for that. I think he meant it.',
      'Oren Marsh tried to tell us. You finished his letter for him.',
      'B. is Brannoc. Tamsin Reed has been waiting a year to hear that name.',
    ],
    next: 'Tamsin Reed, at the east gate, has been tracking Brannoc for a year.',
    reward: {
      xp: questXp(10, 0.55),
      gold: questGold(10, 3),
      items: [
        { weapon: true, rarity: 1, lvl: 10 },
        { stone: 'seal', qty: 1 },
      ],
    },
  },
};
