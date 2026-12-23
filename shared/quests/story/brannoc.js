// The main story, chapter IV (levels 11-15): Wil's trail, and the raiders' leader.
import { questGold, questXp } from '../../quest-pay.js';

export const BRANNOC = {
  wil: {
    main: true,
    chapter: 4,
    title: "Tamsin's Brother",
    from: 'tamsin',
    to: 'tamsin',
    after: 'ledger',
    level: 11,
    offer: [
      'My brother Wil scouted for the garrison. A year ago he went east and did not come back. The garrison says the wolves took him.',
      "Wil kept a journal. If he fell out there, the pages will be out there too: the Ashen Glade, the Old Den. Places Brannoc's men use.",
      'Please. I need to know.',
    ],
    steps: [
      {
        type: 'collect',
        spots: [
          [106, 72],
          [115.8, 79.3],
          [136, 12],
          [144, 6],
        ],
        item: 'Journal Page',
        text: "Find Wil's journal pages",
        hint: 'Two in the Ashen Glade (far south-east) and two in the Old Den (far east). Each page tells part of his story.',
        lore: [
          [
            '"Day 3. Raiders on the old road, more than Hale thinks. Their captain wears the old army\'s colours. A deserter, then."',
          ],
          [
            '"Day 5. They caught me at the ford. Their leader, Brannoc, wants to know how many spears hold the gate. I told him nothing. I will keep telling him nothing."',
          ],
          [
            '"Day 9. Men in pale masks came to the camp tonight. Brannoc bowed to them. They stood in the rain and did not get wet. Their breath did not steam in the cold."',
          ],
          [
            '"Day 12. They are taking the strong ones north tomorrow, to dig. I will hide this page where Tamsin might find it. Tam, if you read this: do not come after me. W."',
          ],
        ],
      },
      {
        type: 'kill',
        kinds: ['cave_wolf'],
        goal: 6,
        text: 'Cave wolves slain at the Old Den',
        hint: "They came up out of the Old Den's tunnels, blind and starving.",
      },
    ],
    active: "Wil's pages: the Ashen Glade and the Old Den, both far to the east.",
    turnIn: [
      'He was alive. On day twelve, he was alive.',
      "Pale masks. Men whose breath does not steam. Hale's grandmother used to frighten us with stories like that.",
      'Brother Aldous knows those stories better than anyone. Ask him.',
    ],
    next: 'Brother Aldous knows what the pale masks are.',
    reward: {
      xp: questXp(11, 0.6),
      gold: questGold(11, 3),
      items: [
        { slot: 'helmet', rarity: 1, lvl: 11 },
        { potion: 'hp_potion', qty: 3 },
      ],
    },
  },
  ridgebattle: {
    main: true,
    chapter: 4,
    title: 'The Battle of the Ridge',
    from: 'aldous',
    to: 'aldous',
    after: 'wil',
    level: 12,
    offer: [
      'Pale masks. I prayed I would die before I heard of them again.',
      "A hundred years ago the Pale King's host came down from the ice. They were met on the old battlefield south of where Brannoc camps, and again on Frostfang Ridge, where Aldric Hale broke the king's crown.",
      "The dead of that battle do not lie quiet. Go to the field, then to Aldric's cairn on the ridge. Bring me what the cairn keeps.",
    ],
    steps: [
      {
        type: 'reach',
        x: 118,
        z: 10,
        r: 4,
        place: 'The Old Battlefield',
        text: 'Walk the old battlefield',
        hint: 'Far to the east, south of the Warcamp: cairns, broken pikes and banners.',
        lore: [
          'Pikes still stand where they were planted a hundred years ago. The banners on them are not rotted; they are frozen stiff, in summer.',
          'Something in rusted mail walks between the cairns, as if still on watch.',
        ],
      },
      {
        type: 'kill',
        kinds: ['skeleton_knight'],
        goal: 1,
        text: 'A Grave Knight laid to rest',
        hint: 'The dead knights walk among the cairns on the battlefield.',
      },
      {
        type: 'reach',
        x: 112,
        z: 33,
        r: 3,
        place: "Aldric Hale's Cairn",
        text: 'Find the cairn on Frostfang Ridge',
        hint: 'South of the battlefield, at the top of the ridge.',
        lore: [
          'A cairn of grey stones taller than a man, frost on its northern face even in summer.',
          'A bronze plate, green with age: "Here Aldric Hale and three hundred held the ridge. Here the Pale King\'s crown was broken. He did not fall. He will not forget."',
        ],
      },
      {
        type: 'collect',
        spots: [[108, 35]],
        item: 'Thorned Crown Shard',
        text: 'Search the foot of the cairn',
        lore: [
          [
            'Half buried at the foot of the cairn: a shard of pale metal shaped like a thorn.',
            'It is cold. Not cool: cold as ice, and it does not warm in your hand. The same cold as the Rift Stones.',
          ],
        ],
      },
    ],
    active: "The old battlefield, then Aldric Hale's cairn on Frostfang Ridge. Then back to me.",
    turnIn: [
      "Put it down. Gently. That is from the Pale King's crown.",
      'The old books say the crown held his oath to the North: that he would not die while the ice held. Aldric broke the crown. Not the king.',
      'If his servants walk again, Brannoc is not the war. He is its first step. Tamsin wants to see that camp; go with her.',
    ],
    next: "Tamsin Reed wants to see Brannoc's camp for herself. She will meet you at the watch post.",
    reward: { passive: 1, xp: questXp(12, 0.65), gold: questGold(12, 3), items: [{ slot: 'amulet', rarity: 2, lvl: 12 }] },
  },
  lookout: {
    main: true,
    chapter: 4,
    title: 'Eyes on the Warcamp',
    from: 'tamsin',
    to: 'tamsin',
    after: 'ridgebattle',
    level: 13,
    offer: [
      "Brannoc's camp lies east of the watch post. I need to count his spears before Hale can plan anything.",
      'Meet me at the post and get me to the rise above the camp alive. They shoot scouts on sight.',
      'And if you can open one of their war chests, I want to know what they are paid in.',
    ],
    steps: [
      {
        type: 'escort',
        npc: 'tamsin',
        hp: 1100,
        path: [
          [85.3, -6.5],
          [94, -4],
          [100, -5],
          [104, -10],
        ],
        text: 'Escort Tamsin from the watch post to the lookout',
        hint: 'She waits for you at the watch post. Stay close: Tamsin only moves while you are near.',
      },
      {
        type: 'chest',
        goal: 1,
        kind: 'iron',
        text: "A raiders' war chest opened",
        hint: "Iron-bound chests stand in the raiders' camps: along the old road and in the Warcamp. They are well guarded.",
      },
    ],
    active: 'Get me to the lookout above the warcamp. Then one of their war chests.',
    turnIn: [
      'Forty, maybe fifty, two captains, and Brannoc himself in the big tent. And a cage at the far end.',
      'And this: pale coins, cold to the touch. Brannoc is not paid in silver.',
    ],
    next: 'Tamsin saw a cage at the far end of the warcamp.',
    reward: {
      xp: questXp(13, 0.55),
      gold: questGold(13, 3),
      items: [
        { weapon: true, rarity: 1, lvl: 13 },
        { potion: 'mp_potion', qty: 3 },
      ],
    },
  },
  wilfate: {
    main: true,
    chapter: 4,
    title: "Wil's Last Letter",
    from: 'tamsin',
    to: 'tamsin',
    after: 'lookout',
    level: 14,
    offer: [
      "From the rise I saw the cage. Wil's cage, I think.",
      'If he left anything there, I want it. Please. I cannot get past the captains alone.',
    ],
    steps: [
      {
        type: 'kill',
        kinds: ['captain'],
        goal: 2,
        text: "Brannoc's captains slain",
        hint: 'They guard the warcamp, far to the east.',
      },
      {
        type: 'collect',
        spots: [[122, -28]],
        item: "Wil's Letter",
        text: 'Search the cage at the warcamp',
        hint: 'At the far end of the warcamp, in the north-east.',
        lore: [
          [
            'Pushed between the bars of an empty cage, folded small:',
            '"Tam. They take us north at dawn, to dig in the ice for the Pale King. There are hundreds of us. Do not come. Live. Watch the north road for me. W."',
          ],
        ],
      },
    ],
    active: 'Two of his captains, then the cage at the far end of the warcamp.',
    turnIn: [
      '"Watch the north road." He always gave orders, even as a boy.',
      'Hundreds of them, digging in the ice. For what? For whom?',
      'Captain Hale is ready. It ends with Brannoc.',
    ],
    next: 'Captain Hale is ready to end Brannoc.',
    reward: { xp: questXp(14, 0.55), gold: questGold(14, 3), items: [{ weapon: true, rarity: 2, lvl: 14 }] },
  },
  brannoc: {
    main: true,
    chapter: 4,
    title: "Brannoc's End",
    from: 'hale',
    to: 'wend',
    after: 'wilfate',
    level: 15,
    offer: [
      'It ends with Brannoc. Every raider on the road answers to him, and he answers to someone in pale wax.',
      'The garrison cannot go. You can. Kill the warlord, search his tent, and show what you find to the two who will understand it: Brother Aldous and Orla Venn.',
      'Then bring the news to Wend. He hired you; he should hear it first.',
    ],
    steps: [
      {
        type: 'kill',
        kinds: ['warlord'],
        goal: 1,
        text: 'Warlord Brannoc slain',
        hint: 'In the warcamp, where the smoke rises. He has captains, and the cold does not touch him.',
      },
      {
        type: 'collect',
        spots: [[126, -16]],
        item: 'Pale-Sealed Letter',
        text: "Search Brannoc's tent",
        hint: 'Beside where the warlord stood.',
        lore: [
          [
            "A letter under Brannoc's bedroll, sealed in pale wax: a crown of thorns.",
            '"The road is yours to keep, warlord, while the stones open. When the last stone opens, the ice will not need roads."',
          ],
        ],
      },
      {
        type: 'talk',
        npc: 'aldous',
        text: 'Show the letter to Brother Aldous',
        say: [
          "The thorned crown... the Pale King's seal. I had hoped never to see it outside a book.",
          'Whoever sent Brannoc is still in the north.',
        ],
      },
      {
        type: 'talk',
        npc: 'orla',
        text: 'Show the letter to Orla Venn',
        say: [
          '"When the last stone opens." Then the stones are his. Every one.',
          'My chart ends in the glacier under Frostfang. That is where the last stone is. That is where the door is.',
        ],
      },
    ],
    active: 'The warcamp. Kill Brannoc, search his tent, show Aldous and Orla. Then Wend.',
    turnIn: [
      'It is done, then. They are already singing about it at the Raven. Take this, and drink something.',
      'There is a stranger in town asking for whoever killed Brannoc. Hooded, in black armour, by the hall. Says she has been waiting nine nights.',
    ],
    next: 'The Hooded Sentinel, by the town hall, has been waiting for you.',
    reward: {
      xp: questXp(15, 0.7),
      gold: questGold(15, 4),
      items: [
        { weapon: true, rarity: 2, lvl: 15 },
        { potion: 'hp_potion', qty: 4 },
      ],
    },
  },
};
