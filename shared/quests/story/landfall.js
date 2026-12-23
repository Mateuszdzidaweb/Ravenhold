// The main story, chapter I (levels 1-4): learning the game. Each mission teaches a few of its basics, with hints.
import { questGold, questXp } from '../../quest-pay.js';
import { KILL_WOLVES } from '../creature-kinds.js';

export const LANDFALL = {
  landfall: {
    main: true,
    chapter: 1,
    title: 'Landfall',
    auto: true,
    level: 1,
    steps: [
      {
        type: 'reach',
        x: -29,
        z: -3,
        r: 3.5,
        text: 'Walk to the harbourmaster on the quay',
        hint: 'Left-click the ground to walk there. The gold beam marks him.',
      },
      {
        type: 'tut',
        k: 'hold',
        text: 'Hold the button to keep walking',
        hint: 'Hold the left mouse button down: you keep walking towards the pointer until you let go.',
      },
      { type: 'tut', k: 'zoom', text: 'Zoom in and out', hint: 'Roll the mouse wheel.' },
      {
        type: 'tut',
        k: 'turn',
        text: 'Turn the camera',
        hint: 'Hold the mouse wheel down and drag: sideways turns the view, up and down tilts it. Double-click the wheel to put it back.',
      },
      {
        type: 'talk',
        npc: 'wend',
        text: 'Speak with Harbourmaster Wend',
        hint: 'Left-click a person to talk to them.',
        say: [
          'Another sword off the last ship. Good. We are short of those.',
          'Ravenhold is cut off: wolves at the gate, raiders on the old road, and the farms gone quiet. The garrison is too thin to leave the walls.',
          'You will want armour before you want work. Take this cap, and put it on.',
        ],
      },
    ],
    next: 'Put on the cap, then speak with Harbourmaster Wend again.',
    reward: {
      xp: 30,
      gold: 10,
      items: [
        { slot: 'helmet', rarity: 0, lvl: 1 },
        { potion: 'hp_potion', qty: 2 },
      ],
    },
  },
  kit: {
    main: true,
    chapter: 1,
    title: 'Dressed for the Road',
    from: 'wend',
    to: 'hale',
    after: 'landfall',
    level: 1,
    offer: [
      'A cap is a start. Wear it, then go and see Captain Hale at the east gate. She has work, and fewer people every week to do it.',
    ],
    steps: [
      {
        type: 'equip',
        text: 'Put on the cap',
        hint: 'Press I to open your bag. Right-click the cap, or drag it onto the Hood (Helmet) slot.',
      },
      {
        type: 'tut',
        k: 'map',
        text: 'Open the map',
        hint: 'Press M, or click the minimap at the top right. Gold markers show where the main story leads; silver ones, side missions.',
      },
      {
        type: 'reach',
        x: 31,
        z: -3.5,
        r: 4,
        text: 'Go to the east gate',
        hint: 'The gate is at the far end of the main street.',
      },
    ],
    turnIn: ['Wend sent you? Then you can walk and you can listen. That is more than most.'],
    active: 'The east gate. Captain Hale. Do not keep her waiting.',
    next: 'Captain Hale has your first fight, past the gate.',
    reward: {
      xp: 40,
      gold: 15,
      items: [
        { slot: 'gloves', rarity: 0, lvl: 1 },
        { potion: 'hp_potion', qty: 1 },
      ],
    },
  },
  firstblood: {
    main: true,
    chapter: 1,
    title: 'Howls at the Gate',
    from: 'hale',
    to: 'hale',
    after: 'kit',
    level: 1,
    offer: [
      'A wolf pack has taken the meadow just past this gate. They have killed two drovers this month.',
      'Kill six of them. Learn to get out of the way of a bite, and pick up what they leave: the dead do not need it.',
    ],
    steps: [
      {
        type: 'kill',
        kinds: KILL_WOLVES,
        goal: 6,
        text: 'Wolves slain in Gate Meadow',
        hint: 'Left-click a wolf to attack. Right-click uses your first skill.',
      },
      {
        type: 'potion',
        text: 'Drink a healing potion',
        hint: 'Press the key shown under the red bottle on your bar. Your belt holds a few; the bar shows how many.',
      },
      {
        type: 'tut',
        k: 'roll',
        text: 'Roll out of the way',
        hint: 'Press Space to roll towards the pointer. Rolling spends stamina (the green bar).',
      },
      {
        type: 'tut',
        k: 'pickup',
        text: 'Pick up what the wolves dropped',
        hint: 'Things that fall glow on the ground, with their name over them. Click one to walk over and pick it up.',
      },
    ],
    active: 'Out of the gate and east, into the meadow. You will hear them before you see them.',
    turnIn: ['Six, and still standing. The drovers will drink to you tonight, and so will I.'],
    next: 'Captain Hale wants you to learn a skill before you go further.',
    reward: {
      xp: questXp(1, 0.9),
      gold: questGold(1, 3),
      items: [
        { weapon: true, rarity: 0, lvl: 2 },
        { potion: 'hp_potion', qty: 3 },
      ],
    },
  },
  firstskill: {
    main: true,
    chapter: 1,
    title: 'A Point to Spend',
    from: 'hale',
    to: 'hale',
    after: 'firstblood',
    level: 2,
    offer: [
      'You swing like someone who has never been taught. Every fight teaches something, if you let it.',
      'Learn a skill. Put it where your hand can find it. Then use it on something with teeth.',
    ],
    steps: [
      {
        type: 'learn',
        text: 'Learn or improve a skill',
        hint: 'Every level gives a skill point. Press K. Archers: open the Skill Tree tab and pick a level-2 skill. Warriors: press Upgrade on a skill.',
      },
      {
        type: 'bind',
        text: 'Put a skill on your hotbar',
        hint: 'In the Skills window (K), drag a skill onto a hotbar slot at the bottom of the screen.',
      },
      {
        type: 'cast',
        goal: 3,
        text: 'Use your skills in a fight',
        hint: "Point at an enemy and press the skill's key (1-5), or right-click for the RMB slot.",
      },
    ],
    active: 'A skill, on your bar, used three times. The meadow has plenty to practise on.',
    turnIn: [
      'Better. Not good. Better.',
      'Ysolde Marr at the town hall has been asking for you. Something about a house.',
    ],
    next: 'Ysolde Marr, the town clerk, is waiting at the town hall steps.',
    reward: {
      xp: questXp(2, 0.35),
      gold: questGold(2),
      items: [
        { slot: 'boots', rarity: 0, lvl: 2 },
        { potion: 'mp_potion', qty: 3 },
      ],
    },
  },
  roof: {
    main: true,
    chapter: 1,
    title: 'A Roof Over Your Head',
    from: 'ysolde',
    to: 'ysolde',
    after: 'firstskill',
    level: 2,
    offer: [
      'You came in on the ship that drowned Oren Marsh. He was a merchant; his house on the square has stood empty since.',
      'The council wants swords that stay. The house is yours if you will be one. Here is the key: the timber house on the north side of the square.',
      'Go in, see what he left, and put your things away. A sellsword who carries everything dies under it.',
    ],
    steps: [
      {
        type: 'home',
        text: 'Open your house',
        hint: 'The timber house on the north side of the market square: click its door. The minimap marks it with a house.',
      },
      {
        type: 'collect',
        zone: 'home',
        spots: [[225.1, -0.3]],
        item: "Marsh's Letter",
        text: 'Read the letter on the table',
        hint: 'On the table by the hearth. Click it.',
        lore: [
          [
            'A letter in a careful merchant\'s hand, never sent: "To the council. Three nights now I have watched crates come off the night boats into the Vael counting house. They carry a crowned V. They do not carry customs seals."',
            '"I mean to bring this before you after the storm passes. O. Marsh."',
          ],
        ],
      },
      {
        type: 'stash',
        text: 'Put an item in your stash',
        hint: 'Click the chest against the back wall to open your stash. Right-click an item in your bag (or drag it) to store it. What you store here waits for you, on every character of yours.',
      },
      {
        type: 'passive',
        text: 'Spend a passive point',
        hint: 'Press P to open the passive tree. Click a glowing node next to the centre. Every level gives one point.',
      },
    ],
    active: 'The house on the north side of the square. It is yours now.',
    turnIn: [
      'He wrote that? Oren never sent it. He had a ship to catch.',
      'Leave the crates to me. Leave the house to you. Captain Hale wants you again; she always does.',
    ],
    next: 'Captain Hale is fitting you out for the road south.',
    reward: {
      xp: questXp(3, 0.35),
      gold: questGold(3, 2),
      items: [
        { slot: 'body', rarity: 0, lvl: 3 },
        { slot: 'amulet', rarity: 0, lvl: 3 },
      ],
    },
  },
  provisions: {
    main: true,
    chapter: 1,
    title: 'Provisions',
    from: 'hale',
    to: 'hale',
    after: 'roof',
    level: 3,
    offer: [
      'Nobody walks out of my gate with a rusted blade and an empty belt. Not twice, anyway.',
      'Sell Mira your rubbish and buy something that keeps you alive. Then have Oswin break down what is left, and put the scrap to work on his anvil.',
      'And keep a journal. When you are lying in a ditch, it helps to know why you went there.',
    ],
    steps: [
      {
        type: 'sell',
        text: 'Sell an item you do not need',
        hint: 'Click Mira the Herbalist in the market square (or Oswin the Smith by the gate). With a shop open, right-click an item in your bag, or drag it onto the shop.',
      },
      {
        type: 'buy',
        text: 'Buy something from a vendor',
        hint: "Click an item in Mira's or Oswin's shop to buy it. If your potion belt is full, drink one first.",
      },
      {
        type: 'salvage',
        goal: 2,
        text: "Items salvaged at Oswin's",
        hint: 'Click Oswin the Smith, open the Salvage tab and break down two items you do not need. You get Iron Scrap.',
      },
      // two salvaged starter items give 2 Iron Scrap, and a forging needs 3
      {
        type: 'forge',
        text: 'Forge an item at the anvil',
        give: { forge: 1 },
        hint: "Oswin adds the Iron Scrap it needs. In Oswin's Forge tab, put an item on the anvil (drag it, or right-click it) and press Upgrade. It can fail: forging is a gamble.",
      },
      {
        type: 'tut',
        k: 'journal',
        text: 'Open your journal',
        hint: 'Press J (or click the quest list under the minimap). The main story is at the top; side missions below it.',
      },
    ],
    active: 'Mira for potions, Oswin for the anvil. Then back to me.',
    turnIn: [
      'Now you look like someone I might see again.',
      'Haldane Farm has not sent a grain cart in nine days. Nine. Go south and find out why.',
    ],
    next: 'Go south to Haldane Farm. Open what the road gives you on the way.',
    reward: {
      xp: questXp(3, 0.4),
      gold: questGold(3, 2),
      items: [
        { slot: 'belt', rarity: 0, lvl: 3 },
        { potion: 'hp_potion', qty: 2 },
      ],
      mats: { scrap: 10 },
    },
  },
  silentfarm: {
    main: true,
    chapter: 1,
    title: 'The Silent Farm',
    from: 'hale',
    to: 'haldane',
    after: 'provisions',
    level: 4,
    offer: [
      'The Haldanes have fed this town through every siege for a hundred years. If their carts have stopped, something has stopped them.',
      'The road goes south from the gate, past the copse, into the fields. Carters hid strongboxes along it when the wolves came; open any you find.',
      'Find Abel Haldane. Bring me back a reason, or grain.',
    ],
    steps: [
      {
        type: 'chest',
        goal: 2,
        text: 'Chests opened in the wilds',
        hint: 'Chests stand out in the wilds, often where creatures den, and show on the minimap. Click one to open it.',
      },
      {
        type: 'reach',
        x: 68.3,
        z: 57.8,
        r: 5,
        place: 'Haldane Farm',
        text: 'Reach Haldane Farm',
        hint: 'South-east of the town, past the Southern Copse: a farmhouse, a barn and a windmill round a yard.',
        lore: [
          'The farmyard is too quiet. No dogs. A cart stands loaded with sacks, its traces cut.',
          'From the barn comes a sound like children laughing, which is worse than any growl.',
        ],
      },
    ],
    active: 'South, past the copse, to Haldane Farm. Open the strongboxes on the way.',
    turnIn: [
      'The garrison sent you? Then the garrison finally noticed.',
      "Goblins. A whole tribe of them, in my barn, eating the seed corn. And their boss wears my wife's best pot on his head.",
    ],
    next: 'Abel Haldane wants his barn back.',
    reward: {
      xp: questXp(4, 0.45),
      gold: questGold(4, 2),
      items: [
        { slot: 'gloves', rarity: 1, lvl: 4 },
        { potion: 'hp_potion', qty: 2 },
      ],
    },
  },
};
