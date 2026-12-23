// The main story, chapter V (levels 16-19): the shrine, the glacier and the Pale King's servants.
import { questGold, questXp } from '../../quest-pay.js';

export const FROZEN_HOST = {
  sentinel: {
    main: true,
    chapter: 5,
    title: 'The Last Warden',
    from: 'sentinel',
    to: 'sentinel',
    after: 'brannoc',
    level: 16,
    offer: [
      'You killed the warlord. Good. He was a dog on a long leash; the hand that holds it is in the ice.',
      'After Aldric Hale broke the crown, some of his soldiers swore to watch the north from the shrine in the hills. I am what is left of them.',
      'Go to the shrine. Light its stone, so we can come and go. And read what my order left on the altar; I will not tell it better.',
    ],
    steps: [
      {
        type: 'reach',
        x: 111.3,
        z: -83.8,
        r: 5,
        place: 'The Ruined Shrine',
        text: 'Go to the ruined shrine in the Northern Hills',
        hint: 'Far to the north-east, at the end of the hill track: broken walls and four pillars. The Candlewarden haunts its altar.',
        lore: [
          "The shrine's walls have fallen, but the altar stands. Someone has swept it, recently, and laid a sword across it.",
        ],
      },
      {
        type: 'collect',
        spots: [[111.3, -83.8]],
        item: "The Wardens' Oath",
        text: 'Read the oath on the shrine wall',
        lore: [
          [
            'Carved into the shrine\'s west wall, under a sword hung from two nails: "We who held the ridge with Aldric swear to watch the north, and to bury his servants where they fall."',
            '"While one of us lives, the King does not pass unwatched." Below it, names. The last is not yet carved.',
          ],
        ],
      },
      {
        type: 'way',
        id: 'shrine',
        text: "Light the shrine's waystone",
        hint: 'The standing stone on the track below the shrine, to the west. Walk up to it.',
      },
    ],
    active: 'The ruined shrine in the Northern Hills. The oath, the stone, then back to me.',
    turnIn: [
      'You read it. Then you know what I am, and why I came down.',
      'The graveyard behind the shrine is ours: we buried his servants there. Now they are digging themselves out.',
    ],
    next: "The Sentinel needs the wardens' graveyard cleared, by the shrine.",
    reward: {
      xp: questXp(16, 0.55),
      gold: questGold(16, 3),
      items: [
        { slot: 'body', rarity: 2, lvl: 16 },
        { potion: 'hp_potion', qty: 4 },
      ],
    },
  },
  graves: {
    main: true,
    chapter: 5,
    title: 'Graves That Breathe',
    from: 'sentinel',
    to: 'sentinel',
    after: 'sentinel',
    level: 16,
    offer: [
      "Pale masks walk among my order's graves. They are not mourning.",
      'Their herald calls the buried up out of the frost, one grave at a time. Kill the masks; then kill the herald.',
      'And bring me the banner from the mausoleum, if they have not burned it.',
    ],
    steps: [
      {
        type: 'kill',
        kinds: ['pale_cultist', 'rime_caster'],
        goal: 8,
        text: 'Pale Cultists slain in the old graveyard',
        hint: 'The old graveyard, east of the ruined shrine. Rime Casters throw ice from a distance: close in fast.',
      },
      {
        type: 'kill',
        kinds: ['grave_herald'],
        goal: 1,
        text: 'The Grave Herald slain',
        hint: 'He stands at the mausoleum, calling the dead. Kill him before they gather.',
      },
      {
        type: 'collect',
        spots: [[139, -86]],
        item: "The Wardens' Banner",
        text: 'Take the banner from the mausoleum',
        lore: [
          ['A banner of grey wool, a raven over a broken crown. Frost has crept into the weave, but it has not torn.'],
        ],
      },
    ],
    active: "The graveyard by the shrine. The masks, their herald, and my order's banner.",
    turnIn: [
      'The banner. I carried it down the hill the night the first stone opened, and left it when I ran. Thank you.',
      'The scholar is right: the last stone is in the glacier. We go in strong, or not at all.',
    ],
    next: 'Orla Venn and Bram are preparing you for the ice.',
    reward: {
      xp: questXp(17, 0.6),
      gold: questGold(17, 3),
      items: [
        { slot: 'gloves', rarity: 2, lvl: 17 },
        { stone: 'seal', qty: 1 },
      ],
    },
  },
  fireice: {
    main: true,
    chapter: 5,
    title: 'Fire Against the Ice',
    from: 'orla',
    to: 'orla',
    after: 'graves',
    level: 17,
    offer: [
      'If we are going into the ice, we go in ready. The stones round Frostfang feed whatever is inside: break two.',
      "Golems of ice guard the glacier's mouth now. Thin them.",
      'And have Bram put fire in your weapon. He says he can. He says a lot of things.',
    ],
    steps: [
      {
        type: 'stone',
        goal: 2,
        text: 'Rift Stones broken',
        hint: 'Anywhere in the wilds; the ones nearest the ridge matter most, but any will weaken it.',
      },
      {
        type: 'kill',
        kinds: ['shard_golem', 'ice_golem'],
        goal: 8,
        text: "Golems slain at the glacier's mouth",
        hint: 'At the ice cave in the side of Frostfang Ridge, at the east edge of the wilds.',
      },
      {
        type: 'forge',
        text: 'Have your weapon fire-forged at the anvil',
        hint: "Bram has sent the Iron Scrap and Golden Stones it needs, and works Oswin's anvil for this: open Oswin's Forge tab and forge your weapon.",
        give: { forge: 1 },
      }, // a Unique weapon can't be forged without a Golden Stone
    ],
    active: "Two stones, eight golems at the glacier's mouth, and Bram's fire in your weapon.",
    turnIn: [
      'Two fewer doors. The ridge is quieter than I have ever measured it.',
      'Captain Hale is waiting for you. So, I think, is the ice.',
    ],
    next: 'Captain Hale is sending you into Frostfang Glacier.',
    reward: {
      xp: questXp(17, 0.6),
      gold: questGold(17, 3),
      items: [
        { slot: 'boots', rarity: 2, lvl: 17 },
        { stone: 'wyrd', qty: 2 },
      ],
      mats: { scrap: 100, gstone: 3 },
    },
  },
  glacier: {
    main: true,
    chapter: 5,
    title: 'The Frozen Host',
    from: 'hale',
    to: 'hale',
    after: 'fireice',
    level: 18,
    offer: [
      'The scouts on the ridge saw pale lights inside the glacier under Frostfang, and men in pale masks going in, and not coming out.',
      'Wil wrote that they took the prisoners north to dig in the ice. Orla says the last stone is there. I think we know now what they were digging.',
      'Something is gathering in there for the Pale King. My great-grandfather broke his crown on that ridge. Go in and break whatever they are making.',
    ],
    steps: [
      {
        type: 'dungeon',
        ev: 'enter',
        text: 'Enter Frostfang Glacier',
        hint: 'The ice cave in the side of Frostfang Ridge, at the east edge of the wilds.',
      },
      {
        type: 'dungeon',
        ev: 'icewall',
        text: 'Melt the Ice Wall',
        hint: 'Light the three braziers on the Frozen Lake: press F beside one, or hit it with a fire skill.',
      },
      {
        type: 'dungeon',
        ev: 'rune',
        goal: 3,
        text: 'Frost Runes taken',
        hint: 'One from each guardian: the Crystal Matron (north), the Bridge Warden (east, over the crevasse), the Pale Herald (the shrine, south).',
      },
      {
        type: 'dungeon',
        ev: 'boss',
        text: 'Defeat the Glacial Colossus',
        hint: 'Three Frost Runes break the Colossus Seal. Lead him past his burning braziers to melt his ice armour.',
      },
    ],
    active:
      "Frostfang Glacier, in the ice cave on the ridge. Melt the wall, take the guardians' runes, break the Colossus.",
    turnIn: [
      'A colossus of ice, raised for the Pale King. And you broke it, as Aldric broke his crown.',
      'If he is building an army in the ice, he is closer than any of us wanted. The capital will have to listen now. Take this; you have earned more than I can pay.',
    ],
    next: 'Wend wants you at the end of the pier.',
    reward: {
      passive: 1,
      xp: questXp(18, 0.8),
      gold: questGold(18, 5),
      items: [
        { weapon: true, rarity: 2, lvl: 18 },
        { slot: 'amulet', rarity: 2, lvl: 18 },
        { potion: 'hp_potion', qty: 5 },
      ],
    },
  },
  epilogue: {
    main: true,
    chapter: 5,
    title: 'The Raven Returns',
    from: 'wend',
    to: 'wend',
    after: 'glacier',
    level: 19,
    offer: [
      'They say you came out of the ice with frost in your hair. Tell the people who sent you in. They have earned that much.',
      'Then come to the end of the pier with me. I want to show you something.',
    ],
    steps: [
      {
        type: 'talk',
        npc: 'aldous',
        text: 'Tell Brother Aldous',
        say: [
          'Broken. The colossus is broken.',
          'Twenty years I have prayed to undo one fire. Perhaps this is what it looks like when it is undone: someone else walking into the cold so the town does not have to.',
        ],
      },
      {
        type: 'talk',
        npc: 'haldane',
        text: 'Tell Abel Haldane at the farm',
        say: [
          'The carts went out full this morning. First time since the goblins.',
          'The stone in the yard hums at night now. Marta says it is singing. I say it is a stone. We are both pleased.',
        ],
      },
      {
        type: 'talk',
        npc: 'tamsin',
        text: 'Tell Tamsin',
        say: [
          'No sign of Wil in the ice? Then he is further north still. Alive, maybe.',
          'I leave at the thaw. Watch the north road for me, the way he asked me to.',
        ],
      },
      {
        type: 'reach',
        x: -44,
        z: 7.5,
        r: 2.5,
        place: 'The End of the Pier',
        text: 'Meet Wend at the end of the pier',
        hint: 'West of the harbourmaster, out over the water.',
        lore: [
          'The bell under the water rings once, clear as it has ever been.',
          'Above the harbour a raven circles the old bell tower, crying, then turns inland and flies over the town.',
          'Wend does not say anything. He does not need to.',
        ],
      },
    ],
    active: 'Aldous, Haldane at the farm and Tamsin, then the end of the pier.',
    turnIn: [
      'My father said the raven comes back when the town is in danger. He never said what it means when it flies over us and lands.',
      'I think it means we are still here. Thank you, sellsword. Ravenhold is your home now.',
    ],
    reward: {
      xp: questXp(19, 0.6),
      gold: questGold(19, 6),
      items: [
        { slot: 'body', rarity: 2, lvl: 19 },
        { stone: 'crown', qty: 1 },
        { potion: 'hp_potion', qty: 5 },
      ],
    },
  },
};
