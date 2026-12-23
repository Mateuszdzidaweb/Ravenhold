// The main story, chapter II (levels 4-7): the farm, the burned hamlet and the first Rift Stones.
import { questGold, questXp } from '../../quest-pay.js';
import { RISEN } from '../creature-kinds.js';

export const SOUTHERN_FIELDS = {
  barn: {
    main: true,
    chapter: 2,
    title: 'Goblins in the Barn',
    from: 'haldane',
    to: 'haldane',
    after: 'silentfarm',
    level: 4,
    offer: [
      'They came a week ago, out of the copse. Twenty of them, maybe more. They know where the hens are, and the cellar.',
      'Their boss calls himself Gristle. Kill him and the rest will scatter.',
      'And light the old waystone in the yard when you are done. My grandfather said it once carried a man to the town and back in a breath. Nobody has lit it since.',
    ],
    steps: [
      {
        type: 'kill',
        kinds: ['goblin'],
        goal: 8,
        text: 'Goblins slain round the farm',
        hint: 'In the barn and the fields round Haldane Farm.',
      },
      {
        type: 'kill',
        kinds: ['gristle'],
        goal: 1,
        text: 'Gristle slain',
        hint: "The goblins' boss holds the barn, in a pot helmet. Pull the others away from him first.",
      },
      {
        type: 'way',
        id: 'farm',
        text: "Light the farm's waystone",
        hint: 'The standing stone in the farmyard, west of the farmhouse. Walk up to it.',
      },
    ],
    active: 'The barn and the fields. Gristle first, if you can find him. Then the old stone.',
    turnIn: [
      'The stone is glowing. Grandfather was not lying, then. About that, at least.',
      'Marta will want to talk to you; she wants to talk to everyone who can hold a sword.',
      'But there is worse than goblins. Look east, at the smoke over the old hamlet.',
    ],
    next: 'Abel Haldane has news from the burned hamlet, east of the farm.',
    reward: {
      xp: questXp(4, 0.55),
      gold: questGold(4, 3),
      items: [
        { weapon: true, rarity: 1, lvl: 5 },
        { potion: 'hp_potion', qty: 2 },
      ],
    },
  },
  hamlet: {
    main: true,
    chapter: 2,
    title: 'Ash and Bells',
    from: 'haldane',
    to: 'orla',
    after: 'barn',
    level: 5,
    offer: [
      'East of the fields there was a hamlet, before the river war burned it. Nobody has lived there for twenty years.',
      'Three nights now its bell has rung. And my farmhands have seen the dead walking between the cottages.',
      'Put them down. And then take whatever is behind it to the scholar in town; the one who counts the black stones.',
    ],
    steps: [
      {
        type: 'kill',
        kinds: RISEN,
        goal: 6,
        text: 'The risen dead put down',
        hint: 'Among the burned cottages, east of the farm. Fire and blunt blows work best on them.',
      },
      {
        type: 'kill',
        kinds: ['bellringer'],
        goal: 1,
        text: 'The Bell-ringer silenced',
        hint: 'A knight in rusted mail by the fallen bell, among the cottages. He hits hard and slowly: roll away from the big swings.',
      },
      {
        type: 'collect',
        spots: [[86, 31]],
        item: "The Bell-ringer's Book",
        text: "Search the bell-ringer's ruin",
        hint: 'The cottage with the chimney still standing.',
        lore: [
          [
            'A parish book, its last pages written long after the fire, in a hand that shakes: "The stone came up in the night, in the green. It is cold. The dead in the churchyard are listening to it."',
            '"I ring the bell to keep them down. It does not keep them down. I ring it anyway."',
          ],
        ],
      },
      {
        type: 'stone',
        goal: 1,
        text: 'Break a Rift Stone',
        hint: 'They stand out in the wilds, glowing, with a diamond on the minimap. Hit one: creatures pour out as it cracks. Break it for its treasure.',
      },
      {
        type: 'travel',
        text: 'Travel to Ravenhold by waystone',
        hint: "Walk to a lit waystone (the farm's, west of the farmhouse) and click it, then choose Ravenhold. You arrive at the town's stone, inside the east gate.",
      },
    ],
    active: 'The burned hamlet, east of the farm. Then the stone, then Orla Venn in town.',
    turnIn: [
      'A stone that raises the dead? No. A stone that wakes things. The dead were only nearest.',
      'Every stone I have charted is cold. Not chill: cold, like a thing that remembers ice.',
    ],
    next: 'Orla Venn has more stones to break, and questions for Brother Aldous.',
    reward: {
      xp: questXp(5, 0.6),
      gold: questGold(5, 3),
      items: [
        { slot: 'helmet', rarity: 1, lvl: 5 },
        { stone: 'wyrd', qty: 2 },
      ],
    },
  },
  stones: {
    main: true,
    chapter: 2,
    title: 'Stones That Bleed',
    from: 'orla',
    to: 'pell',
    after: 'hamlet',
    level: 6,
    offer: [
      'I came from the capital to count standing stones. The stones did not wait to be counted.',
      'Ask Brother Aldous about that cold. He knows old things; I only know new ones.',
      'Then go east: the stones are thickest along the old road, and Sergeant Pell holds the watch post there. He will need you more than I do.',
    ],
    steps: [
      {
        type: 'talk',
        npc: 'aldous',
        text: 'Ask Brother Aldous about the cold',
        say: [
          'Cold, you say? Not chill. Cold that does not leave your hand by the fire?',
          "I have felt that once. A shard of the Pale King's crown, in a book-room in the capital, behind glass.",
          'Tell your scholar to be careful what she counts.',
        ],
      },
      {
        type: 'stone',
        goal: 1,
        text: 'Break another Rift Stone',
        hint: 'Any in the wilds. A broken stone is replaced somewhere else a few minutes later.',
      },
      {
        type: 'reach',
        x: 82,
        z: -2,
        r: 5,
        place: 'The Watch Post',
        text: 'Go to the watch post on the old road',
        hint: "East of the town, along Marauders' Road: a wooden tower over the road.",
        lore: [
          'A tower of black timber over the old road, its ladder pulled up. Arrows bristle from the palisade, most of them pointing in.',
          'A voice from the top: "If you are a raider, you are a stupid one. If you are not, come up."',
        ],
      },
    ],
    active: 'Brother Aldous, another stone, then east to the watch post.',
    turnIn: [
      "The scholar sent you? Good. I asked the captain for twenty men. She sent me one, and a scholar's letter.",
      'Still. You look like you can count to five.',
    ],
    next: 'Sergeant Pell has raiders on his road and crates nobody can explain.',
    reward: {
      xp: questXp(6, 0.5),
      gold: questGold(6, 2),
      items: [
        { slot: 'boots', rarity: 1, lvl: 6 },
        { stone: 'graft', qty: 1 },
      ],
    },
  },
};
