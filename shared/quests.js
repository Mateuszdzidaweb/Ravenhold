// Act 1, "Smoke over Ravenhold" (levels 1-19): the story, its people and its quests. Shared by the server (which tracks
// progress and pays rewards; see Sim.qEvent) and the client (dialogue, quest tracker, collectibles, the journal). The
// quest list page is generated from this file (npm run quests:page). Design: docs/design/quests.md.
// Rebuilt (QUEST_VERSION 3); "the quest line, especially at the beginning, should guide the player and show the basic
// mechanics"; "side missions" besides; "use the farm and other parts of the map". So:
// - the MAIN story (`main: true`): one unbroken chain of 25 missions. Each unlocks the next, and most end by sending
// you
// on to someone at a new place (`next`: shown when you hand it in, in the journal, and as a marker on the maps), so the
// story walks you across the map region by region: the town, Haldane Farm, the old road, the hills, Brannoc's warcamp,
//     the ruined shrine and the glacier. Its first six missions teach every basic mechanic, each with a hint.
// - SIDE missions (`side: true`, `at`: where they're given): short arcs, mostly from people out in the regions (the
// farm,
//     the fisherman's hut, the woodcutter's hut, the watch post) and the town's old hands. Optional; never in the way.
//   - DEEDS (`deed: true`, shared/deeds.js): side quests with only a number to reach (monsters, chests, Rift Stones,
//     dungeons). They start and pay out by themselves.
//   - outposts (shared/waystones.js): the farm, the watch post and the shrine light up as the story reaches them.
// A quest is offered by `from` (a quest NPC) once `after` (one quest or a list) is done and you are at least `level`;
// `auto` quests start by themselves instead. Its `steps` are done in order; when the last is done you hand it in to
// `to` (or it completes by itself when there is no `to`).
// Step types:   kill    {kinds?, goal}              kill creatures of these kinds (any monster, without kinds)
//               loot    {kinds, chance, item, goal} creatures of these kinds may drop a quest item
// collect {spots, item, lore, zone?} pick up items lying at these spots (goal = number of spots; lore[i]: what
//                                                   item i reveals; zone 'home': inside your house)
//               reach   {x, z, r, place, lore, zone?}  go to a place (lore: what you find there, shown on arrival)
//               talk    {npc, say}                  speak with someone (say: what they tell you)
//               escort  {npc, path, hp}             walk someone safely along a path; they must not die
// dungeon {ev, dk?, goal?} something done in a dungeon copy: ev 'enter', 'boss', and in Frostfang
// Glacier 'icewall', 'rune' (goal: how many); dk 'glacier' (default), 'cave' or 'any'
// chest {goal, region?, kind?} open chests (in that region of the wilds; of that kind: 'iron' = the raiders' war
// chests)
//               stone   {goal, dk?}                 break Rift Stones (inside that dungeon, if given)
//               way     {id}                        light that waystone (walk up to it; shared/waystones.js)
//               travel                              travel by waystone
// tut {k} a control learned: 'hold' (hold to walk), 'zoom', 'turn' (camera), 'map',
// 'journal' (the client reports these), 'roll', 'portal', 'pickup' (the server sees them)
// buy / sell / salvage / forge / craft {goal} at the vendors and Oswin's forge (craft: use a crafting stone)
//               arms    {goal}                      hand gear over to the town's armoury (shared/armoury.js)
//               home                                 step into your house;  stash {goal}: put things in your stash
//               equip / learn / bind / cast / potion / passive   tutorial actions (goal = how many)
// `text` is the tracker line; `hint` says how to do it.
// `give` on a step (a playtest of all seven builds: two bots were stuck on "Have your weapon fire-forged" with "Forging
// needs 1 Golden Stone (you have 0)", because the mats only came as the end reward): what the step hands over as it
// begins (Sim.onStep, once: qstate.gave), so a forge or craft step can always be done. {forge: n} the Iron Scrap and
// Golden Stones for n forgings of your weapon (stepGift); {items: [{stone, qty}]} crafting stones. The materials handed
// over come off the end reward's mats (questMats); a quest that gives stones lists fewer in its reward by hand, so the
// total stays the same.
// Rewards: xp, gold, items: {slot, rarity, lvl?} (an item for that slot), {weapon: true, ...} (a weapon for your
// class), {potion, qty} or {stone, qty} (crafting stones); and mats {scrap, gstone}; passive (a passive point: the four
// boss quests); stats {msPct: 5} (a bonus for good: lastingStats). Every quest pays gold and at least one item, unless
// it pays in stats. Rarity 0 Normal, 1 Rare, 2 Unique. Never a Legendary (rarity 3):
// those come from the world, not from quests.
import { ARMS_GOAL } from './armoury.js';
import { DEEDS } from './deeds.js';
import { BASES, canForge, forgeMats, genItem, genPotion, genStone, withSeed, seedOf } from './items.js';
import { questGold as G, questXp as X } from './quest-pay.js';

// saves from before a rebuild are caught up when they load (Sim.restore)
export const QUEST_VERSION = 3;

export const QUEST_NPCS = {
  wend: {
    name: 'Harbourmaster Wend',
    look: 'harbour',
    x: -31,
    z: -4.3,
    rot: Math.PI / 4,
    idle: 'Ships still come in. Fewer go out. Mind yourself out there.',
  },
  hale: {
    name: 'Captain Edda Hale',
    look: 'guard',
    x: 28.5,
    z: -4.6,
    rot: -Math.PI / 2,
    idle: 'Forty spears to hold a wall built for four hundred. Speak quickly.',
  },
  aldous: {
    name: 'Brother Aldous',
    look: 'noble',
    x: 5.5,
    z: -12.5,
    rot: 0,
    idle: 'The sick do not stop coming. Neither, it seems, do I.',
  },
  hesk: {
    name: 'Hesk the Tanner',
    look: 'smith',
    x: -12,
    z: 17.5,
    rot: Math.PI,
    idle: 'Hides, leather, glue. Mind the smell; I stopped noticing years ago.',
  },
  fenn: {
    name: 'Old Fenn',
    look: 'sailor',
    x: 36.5,
    z: 2.5,
    rot: -Math.PI / 2,
    idle: 'Forty years on that road. The road never bit me before.',
  },
  tamsin: {
    name: 'Tamsin Reed',
    look: 'woman',
    x: 36.5,
    z: -2.5,
    rot: -Math.PI / 2,
    idle: 'I scout for the garrison. Mostly I count how many of them there are.',
  },
  corin: {
    name: 'Corin Vael',
    look: 'merchant',
    x: -26,
    z: -10,
    rot: Math.PI,
    idle: 'Manifests, tolls, tariffs. Somebody has to keep the numbers.',
  },
  ysolde: {
    name: 'Ysolde Marr',
    look: 'woman',
    x: -6.2,
    z: -16.4,
    rot: 0,
    idle: 'Deeds, debts and burials. The council meets on Thursdays; it decides nothing on Thursdays.',
  },
  bram: {
    name: 'Bram',
    look: 'smith',
    x: 23.8,
    z: -7.8,
    rot: 0.4,
    idle: 'Oswin does the fine work. I do the heavy work. Today it is all heavy work.',
  },
  orla: {
    name: 'Orla Venn',
    look: 'woman',
    x: 2.4,
    z: 2.6,
    rot: -2.39,
    idle: 'The capital sent me to count stones. The stones did not wait to be counted.',
  },
  jory: {
    name: 'Jory',
    look: 'sailor',
    x: 28.6,
    z: 2.2,
    rot: -Math.PI / 2,
    idle: 'Da drove the Ravenhold cart for nine years. I know every rut in that road.',
  },
  // a hooded stranger in black armour by the hall; the last of the shrine's wardens, who gives Chapter V
  sentinel: {
    name: 'The Hooded Sentinel',
    look: 'noble',
    x: -5.5,
    z: -12.5,
    rot: 0,
    idle: 'The sky over the ridge has been the wrong colour for nine nights. I am waiting to see what falls out of it.',
  },
  // out in the world: the people of the outposts and huts, who give the main story's middle and most side missions
  haldane: {
    name: 'Abel Haldane',
    look: 'labourer',
    x: 77,
    z: 66,
    rot: Math.PI,
    idle: 'Forty acres, three hands and a barn full of goblins. Some years the land gives. This one it takes.',
  },
  marta: {
    name: 'Marta Haldane',
    look: 'woman',
    x: 86,
    z: 63,
    rot: -2.4,
    idle: 'Father talks to the land. I talk to the goblins, with a pitchfork. We both get the same answer.',
  },
  pell: {
    name: 'Sergeant Pell',
    look: 'guard',
    x: 85.3,
    z: -4.8,
    rot: -Math.PI / 2,
    idle: 'Eleven men, one tower, a road nobody pays for. I have held worse. Not much worse.',
  },
  gerrit: {
    name: 'Gerrit the Woodcutter',
    look: 'labourer',
    x: 61,
    z: -41,
    rot: Math.PI / 2,
    idle: 'The trees here were old when the town was young. Lately they creak at night, and there is no wind.',
  },
  nan: {
    name: 'Old Nan',
    look: 'woman',
    x: 2,
    z: -70,
    rot: Math.PI,
    idle: 'Fifty years I have fished this mere. It never gave back what it took. It is taking more now.',
  },
};

// where the scattered things lie (all walkable; checked by tools/check-quests.mjs)
const ROAD_CRATES = [
  [78, 4],
  [84, 6],
  [90, -4],
  [94, 2],
  [88, 8],
]; // the raiders' wagons on Marauders' Road

const MOONWORT = [
  [72, 14],
  [92, -12],
  [98, 8],
  [86, 36],
  [70, -32],
  [116, 31],
];

const TIMBER = [
  [56, -36],
  [64, -26],
  [52.8, -27.3],
  [66, -34],
]; // felled oaks in the Wolfwood

const BOAT = [
  [8, -74],
  [-3.8, -75.3],
  [13.8, -87.3],
]; // what the mere gave back

// the world's history, as the story missions reveal it (shown on the quest page)
export const WORLD_LORE = [
  {
    title: 'The Drowning',
    text: "Three hundred years ago the port of Corvanne stood where Ravenhold's harbour is now. One storm tide swallowed it in a night. A raven circled the bell tower crying and flew inland, and the fishermen who followed it lived. They built Ravenhold on the hill above their drowned homes, and the raven has been on every banner since. At the end of the pier you can still hear Corvanne's bell under the water.",
  },
  {
    title: 'The Pale King',
    text: "A hundred years ago a king came south from the ice with an army that did not feel the cold. Captain Aldric Hale, Edda Hale's great-grandfather, held Frostfang Ridge against him for three days and broke his thorned crown. The king vanished into the snow. The old books say the crown held his oath to the North: he would not die while the ice held. Aldric broke the crown, not the king.",
  },
  {
    title: 'The Ninth Banner',
    text: "In the river war twenty years ago, the Ninth Banner burned the hollow north of the old road to starve the river lords. Its sergeant was Aldous, who set the fires himself, among them the one that took the mill of Hesk's family and, that winter, his sister Mara. Aldous took a priest's vows and has spent every year since trying to heal what he burned.",
  },
  {
    title: 'The Vael Counting House',
    text: "Corin Vael keeps the harbour's books. He owed money to men in the capital who do not forgive debts, and Brannoc paid them off. In return Corin wrote down caravan days and escort sizes, and his crowned V marks the crates of rotroot Brannoc's men feed to the hollow's wolves.",
  },
  {
    title: 'Wil Reed',
    text: "Tamsin's brother, a garrison scout, vanished on the old road a year ago. His journal tells how Brannoc took him, how men in pale masks whose breath did not steam came to the warcamp, and how the strong prisoners were sent north to dig in the ice for the Pale King. His last letter asks Tamsin to live, and to watch the north road.",
  },
  {
    title: 'The Rift Stones',
    text: "Since the storm that brought you to Ravenhold, black standing stones have been splitting out of the earth, their cracks glowing, creatures pouring out of them. Orla Venn, a scholar from the capital, found that they are cold the way the Pale King's crown is cold, and that each new one stands a little further north than the last, in a line that ends at the glacier under Frostfang. They are not attacks. They are a door being forced open from the other side.",
  },
  {
    title: "Oren Marsh's House",
    text: 'The timber house on the market square belonged to Oren Marsh, a merchant who drowned in the storm that brought you in. His last letter, left on the table, says he had seen crates with a crowned V carried into the counting house at night and meant to tell the council. The council gave his house to you instead.',
  },
  {
    title: 'Haldane Farm',
    text: "The Haldanes have farmed the southern fields for six generations and fed the town through every siege. This autumn the grain carts stopped. Goblins had taken the barn, and in the burned hamlet beyond the fields the dead had begun to walk, called up by a Rift Stone and the hamlet's old bell-ringer, who never stopped ringing.",
  },
  {
    title: 'The Wardens of the Shrine',
    text: "After Aldric Hale broke the thorned crown, a handful of his soldiers swore to watch the north from the shrine in the hills, and to bury the Pale King's servants where they fell. The old graveyard is theirs. Their order dwindled to one: the Hooded Sentinel, who came down to Ravenhold the night the first Rift Stone opened.",
  },
  {
    title: 'Davin the Carter',
    text: "Jory's father drove the Ravenhold cart for nine years and was killed on the old road the spring Brannoc came. The carters' strongboxes he hid along the road were never found by the raiders; the cart's goods were, and ended up in Brannoc's war chests, along with the tally that named the man who killed him.",
  },
];

export const CHAPTERS = {
  1: 'Landfall',
  2: 'The Southern Fields',
  3: 'The Old Road',
  4: 'Brannoc',
  5: 'The Frozen Host',
};

const KILL_WOLVES = ['wolf', 'wolf_black', 'dire_wolf'];
const RAIDERS = ['bandit', 'captain'];
const RISEN = ['zombie', 'skeleton', 'skeleton_warden'];

export const QUESTS = {
  // ================================================================ MAIN STORY · Chapter I: Landfall (levels 1-4):
  // learning the game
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
      xp: X(1, 0.9),
      gold: G(1, 3),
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
      xp: X(2, 0.35),
      gold: G(2),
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
      xp: X(3, 0.35),
      gold: G(3, 2),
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
      // (a playtest: two salvaged starter items give 2 Iron Scrap and a forging needs 3, so the tutorial could stall)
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
      xp: X(3, 0.4),
      gold: G(3, 2),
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
      xp: X(4, 0.45),
      gold: G(4, 2),
      items: [
        { slot: 'gloves', rarity: 1, lvl: 4 },
        { potion: 'hp_potion', qty: 2 },
      ],
    },
  },

  // ================================================================ MAIN STORY · Chapter II: The Southern Fields
  // (levels 4-7)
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
      xp: X(4, 0.55),
      gold: G(4, 3),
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
      xp: X(5, 0.6),
      gold: G(5, 3),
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
      xp: X(6, 0.5),
      gold: G(6, 2),
      items: [
        { slot: 'boots', rarity: 1, lvl: 6 },
        { stone: 'graft', qty: 1 },
      ],
    },
  },

  // ================================================================ MAIN STORY · Chapter III: The Old Road (levels
  // 7-11)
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
      xp: X(7, 0.55),
      gold: G(7, 3),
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
      xp: X(8, 0.45),
      gold: G(8, 2),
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
      xp: X(8, 0.6),
      gold: G(8, 3),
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
      xp: X(9, 0.75),
      gold: G(9, 4),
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
      xp: X(10, 0.55),
      gold: G(10, 3),
      items: [
        { weapon: true, rarity: 1, lvl: 10 },
        { stone: 'seal', qty: 1 },
      ],
    },
  },

  // ================================================================ MAIN STORY · Chapter IV: Brannoc (levels 11-15)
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
      xp: X(11, 0.6),
      gold: G(11, 3),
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
    reward: { passive: 1, xp: X(12, 0.65), gold: G(12, 3), items: [{ slot: 'amulet', rarity: 2, lvl: 12 }] },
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
      xp: X(13, 0.55),
      gold: G(13, 3),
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
    reward: { xp: X(14, 0.55), gold: G(14, 3), items: [{ weapon: true, rarity: 2, lvl: 14 }] },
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
      xp: X(15, 0.7),
      gold: G(15, 4),
      items: [
        { weapon: true, rarity: 2, lvl: 15 },
        { potion: 'hp_potion', qty: 4 },
      ],
    },
  },

  // ================================================================ MAIN STORY · Chapter V: The Frozen Host (levels
  // 16-19)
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
      xp: X(16, 0.55),
      gold: G(16, 3),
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
      xp: X(17, 0.6),
      gold: G(17, 3),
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
      }, // (a playtest of all seven builds: a Unique weapon and no Golden Stone stopped the main story here)
    ],
    active: "Two stones, eight golems at the glacier's mouth, and Bram's fire in your weapon.",
    turnIn: [
      'Two fewer doors. The ridge is quieter than I have ever measured it.',
      'Captain Hale is waiting for you. So, I think, is the ice.',
    ],
    next: 'Captain Hale is sending you into Frostfang Glacier.',
    reward: {
      xp: X(17, 0.6),
      gold: G(17, 3),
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
      xp: X(18, 0.8),
      gold: G(18, 5),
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
      xp: X(19, 0.6),
      gold: G(19, 6),
      items: [
        { slot: 'body', rarity: 2, lvl: 19 },
        { stone: 'crown', qty: 1 },
        { potion: 'hp_potion', qty: 5 },
      ],
    },
  },

  // ================================================================ SIDE MISSIONS · Ravenhold
  raven: {
    side: true,
    at: 'Ravenhold',
    chapter: 1,
    title: 'The Drowned Raven',
    from: 'wend',
    to: 'wend',
    after: 'roof',
    level: 3,
    story: true,
    offer: [
      'You have seen the raven on our banners. Do you know why it is there? Most do not, these days.',
      'Go and read the old stone by the well in the square. Then ask Brother Aldous; he tells it better than I do.',
    ],
    steps: [
      {
        type: 'reach',
        x: -2.2,
        z: -2.2,
        r: 2,
        place: 'The Well Stone',
        text: 'Read the old stone by the well',
        hint: 'The stone is on the far side of the well in the market square.',
        lore: [
          'Carved into the well stone, worn almost smooth: "Here the water stopped. Here we began again. Follow the raven."',
          'Below it run three hundred notches, one for every year since the Drowning.',
        ],
      },
      {
        type: 'talk',
        npc: 'aldous',
        text: 'Ask Brother Aldous about the raven',
        say: [
          'Before Ravenhold there was Corvanne, a great port down where the harbour is now. Then came the Drowning: one night, one tide, and the sea took the whole city.',
          'A raven circled the bell tower, crying, and flew inland. The fishermen who followed it lived. They built this town on the hill above their drowned homes.',
          'Go to the end of the pier and listen. They say you can still hear the old bell.',
        ],
      },
      {
        type: 'reach',
        x: -44,
        z: 7.5,
        r: 2.5,
        place: 'The End of the Pier',
        text: 'Listen at the end of the pier',
        hint: 'The pier runs out from the quay, west of the harbourmaster.',
        lore: [
          'The water is still. For a long moment there is only the gulls.',
          'Then, far below, so faint you could be imagining it: a bell. Once. Twice.',
          'The sea has kept Corvanne for three hundred years. It has not forgotten it.',
        ],
      },
    ],
    active: 'The stone by the well first, then Brother Aldous, then the end of the pier.',
    turnIn: [
      'You heard it? Most say it is the wind in the moorings. I have heard it every night for forty years.',
      'My father said the raven comes back when the town is in danger. I have been watching the sky.',
    ],
    reward: { xp: X(3, 0.4), gold: G(3, 2), items: [{ slot: 'amulet', rarity: 1, lvl: 4 }] },
  },
  strongbox: {
    side: true,
    at: 'Ravenhold',
    chapter: 1,
    title: "Father's Strongboxes",
    from: 'jory',
    to: 'jory',
    after: 'firstblood',
    level: 4,
    story: true,
    offer: [
      'My da drove the Ravenhold cart for nine years. The raiders killed him on the road in spring.',
      "When the wolves came he hid the carters' strongboxes along the road; he told me so. They are out there still, with what is left of us.",
      "Open some. And his marker is at the carters' camp, past the gate. Nobody has been to it. I cannot go.",
    ],
    steps: [
      {
        type: 'chest',
        goal: 3,
        text: 'Strongboxes opened in the wilds',
        hint: 'Chests stand out in the wilds beyond the gate, often where the wolves den. Click one to open it.',
      },
      {
        type: 'reach',
        x: 47,
        z: 9,
        r: 3,
        place: "Davin's Marker",
        text: "Find his father's marker at the carters' camp",
        hint: "The old carters' camp, just east of the gate, where the first wolves were.",
        lore: [
          'A cart wheel driven into the ground, a name burned into the rim: DAVIN. CARTER. 9 YEARS.',
          'Someone has tied a strip of red cloth to the spokes. It has been out in the rain a long time.',
        ],
      },
    ],
    active: "Open the strongboxes in the wilds, and find my da's marker at the camp.",
    turnIn: [
      'The red cloth. That was my scarf. I tied it there the day we buried him and never went back.',
      'Thank you. Keep what you found in the boxes; he would have wanted them used. Here, this was his.',
    ],
    reward: {
      xp: X(4, 0.4),
      gold: G(4, 2),
      items: [
        { slot: 'boots', rarity: 1, lvl: 5 },
        { stone: 'wyrd', qty: 1 },
      ],
    },
  },
  fenn: {
    side: true,
    at: 'Ravenhold',
    chapter: 1,
    title: "Old Fenn's Last Run",
    from: 'fenn',
    to: 'fenn',
    after: 'firstblood',
    level: 5,
    offer: [
      "My cart is still out at the carters' camp, with everything I own on it. The wolves had my mule.",
      'Walk me there. Keep them off me. I am too old to run and too stubborn to stay.',
    ],
    steps: [
      {
        type: 'escort',
        npc: 'fenn',
        hp: 260,
        path: [
          [36.5, 2.5],
          [42, 1],
          [48, 3],
          [54, 4],
        ],
        text: 'Escort Old Fenn to his cart',
        hint: 'Stay close: Fenn only walks while you are near. If he falls, talk to him at the gate to try again.',
      },
    ],
    active: 'My cart is at the camp, east of the gate.',
    turnIn: [
      "I drove the cart back in behind you, and everything on it is still there! You have an old man's thanks, and his best blade.",
    ],
    reward: {
      xp: X(5, 0.35),
      gold: G(5, 2),
      items: [
        { weapon: true, rarity: 1, lvl: 5 },
        { potion: 'hp_potion', qty: 3 },
      ],
    },
  },
  pelts: {
    side: true,
    at: 'Ravenhold',
    chapter: 2,
    title: 'Pelts for Hesk',
    from: 'hesk',
    to: 'hesk',
    after: 'firstblood',
    level: 5,
    offer: [
      'Winter is coming and the town has no leather. The wolves out there have plenty.',
      'Bring me six good pelts. Not every carcass gives one worth having.',
    ],
    steps: [
      {
        type: 'loot',
        kinds: ['wolf', 'wolf_black', 'dire_wolf', 'pack_leader'],
        chance: 0.5,
        item: 'Wolf Pelt',
        goal: 6,
        text: 'Wolf Pelts gathered',
      },
    ],
    active: 'Six pelts. Clean ones, if you can manage it.',
    turnIn: ['Good hides. These will keep some child warm. Here, I made this from the last lot.'],
    reward: { xp: X(5, 0.3), gold: G(5), items: [{ slot: 'body', rarity: 1, lvl: 5 }] },
  },
  ninth: {
    side: true,
    at: 'Ravenhold',
    chapter: 2,
    title: 'The Ninth Banner',
    from: 'aldous',
    to: 'aldous',
    after: 'barn',
    level: 6,
    story: true,
    offer: [
      'You fight like a soldier. I was one, once: the Ninth Banner, in the river war, twenty years ago.',
      'There are graves in the fields south-east of the gate I have never had the courage to visit. Would you go for me? Read the names, and bring back whatever you find there.',
    ],
    steps: [
      {
        type: 'reach',
        x: 44,
        z: 28,
        r: 3,
        place: 'The Field Graves',
        text: 'Find the graves in the southern fields',
        hint: "South-east of the gate, before the bears' fields.",
        lore: [
          'Seven grave stones lean in the long grass like tired men. The names are plain: farmers, a miller, two children.',
          'On the largest stone, newer than the rest, someone has carved: "Burned by the Ninth Banner, that the river lords might starve."',
          'Fresh flowers lie at its foot. Someone still comes here.',
        ],
      },
      {
        type: 'collect',
        spots: [[42, 26]],
        item: 'Ninth Banner Pin',
        text: 'Pick up what lies by the graves',
        lore: [
          [
            "A brass pin shaped like a nine-pointed star, green with age: the Ninth Banner's mark.",
            'It was not dropped. It was left here, carefully, under the flowers.',
          ],
        ],
      },
      {
        type: 'talk',
        npc: 'hale',
        text: 'Ask Captain Hale about the Ninth Banner',
        say: [
          'Aldous? He leaves flowers there every spring. Everyone knows; nobody says.',
          "He was the Ninth's sergeant. When they ordered the hollow burned, he did it. When it was done, he walked into the chapel and never walked out a soldier again.",
          'If you are taking that pin back to him, be gentle.',
        ],
      },
    ],
    active: 'The graves are south-east of the gate. Then speak with Captain Hale, if you must.',
    turnIn: [
      'My pin. I left it there the year I took my vows.',
      "I set the fires in the hollow. Hesk's family lost their mill to my torch. I have spent twenty years trying to heal what I burned.",
      "Thank you for not looking away. Keep this. I have no use for a soldier's things.",
    ],
    reward: {
      xp: X(6, 0.4),
      gold: G(6, 2),
      items: [
        { slot: 'gloves', rarity: 1, lvl: 6 },
        { potion: 'hp_potion', qty: 2 },
      ],
    },
  },
  leader: {
    side: true,
    at: 'Ravenhold',
    chapter: 2,
    title: 'The White Leader',
    from: 'hale',
    to: 'hale',
    after: 'barn',
    level: 7,
    offer: [
      'The wolves have a leader up in the north-east woods. White, and bigger than any I have seen.',
      'Kill it, and the packs scatter.',
    ],
    steps: [{ type: 'kill', kinds: ['pack_leader'], goal: 1, text: 'Pack Leader slain' }],
    active: 'North-east, deep in the woods. Its pack will not leave it alone.',
    turnIn: ['The packs are already thinner. Good work.'],
    reward: {
      xp: X(7, 0.35),
      gold: G(7, 2),
      items: [
        { slot: 'gloves', rarity: 1, lvl: 7 },
        { potion: 'hp_potion', qty: 3 },
      ],
    },
  },
  armoury: {
    side: true,
    at: 'Ravenhold',
    chapter: 2,
    title: 'An Empty Armoury',
    from: 'hale',
    to: 'hale',
    after: 'provisions',
    level: 5,
    offer: [
      'You want to know what is in my armoury? Racks. Good oak racks, and nothing on them. What we had went down the old road with men who did not come back.',
      'If Brannoc comes tonight, half this town will stand on the wall with boat hooks. I need ten of everything: fifty weapons and fifty pieces of armour.',
      'I do not care who wore it last. Bring it as you find it, a few at a time, and keep the fine pieces for yourself. I need many, not pretty.',
    ],
    steps: [
      {
        type: 'arms',
        goal: ARMS_GOAL,
        text: 'Arms handed over to Captain Hale',
        hint: 'She takes unforged Normal, Rare and Unique pieces. Raiders, goblins, cultists and the risen dead carry what is still missing.',
      },
    ],
    active: 'Ten of every kind. Put down what you have, and I will count it.',
    turnIn: [
      'A hundred. I counted twice, because I did not believe it the first time.',
      "There are bakers on my wall tonight in raiders' mail, and they are standing straighter than my sergeants.",
      'I have no coin for this. I have something better: how the old garrison marched all day and still fought at the end of it. Walk the wall with me. You will never be slow again.',
    ],
    reward: { xp: X(12, 1.5), gold: 0, items: [], stats: { msPct: 5 } },
  },
  blight: {
    side: true,
    at: 'Ravenhold',
    chapter: 3,
    title: 'Sickness in the Hollow',
    from: 'aldous',
    to: 'aldous',
    after: 'cargo',
    level: 9,
    offer: [
      'The sick coming in from the farms have grey tongues and black veins. The same as the wolves in the hollow north of the road.',
      'Bring me samples from four of those wolves. I must know what this is before it reaches the wells.',
    ],
    steps: [
      {
        type: 'loot',
        kinds: ['blight_wolf'],
        chance: 0.5,
        item: 'Blight Sample',
        goal: 4,
        text: 'Blight Samples taken',
      },
    ],
    active: 'The Blighted Hollow, north of the old road. Poison barely touches them.',
    turnIn: ['Rotroot, fed to them on purpose. Someone is poisoning the wild to drive the wolves at us. God help us.'],
    reward: {
      xp: X(9, 0.3),
      gold: G(9, 2),
      items: [
        { slot: 'amulet', rarity: 1, lvl: 9 },
        { potion: 'hp_potion', qty: 3 },
      ],
    },
  },
  moonwort: {
    side: true,
    at: 'Ravenhold',
    chapter: 3,
    title: 'Moonwort for the Sick',
    from: 'aldous',
    to: 'aldous',
    after: 'blight',
    level: 10,
    offer: [
      'There is a cure for rotroot: moonwort. It grows out in the wilds, pale and silver, where nothing else will.',
      'Six stems. Quickly, if you can.',
    ],
    steps: [
      {
        type: 'collect',
        spots: MOONWORT,
        item: 'Moonwort',
        text: 'Moonwort gathered',
        hint: 'The pale herbs grow across the deep wilds east of the woods. Click one to pick it.',
      },
    ],
    active: 'Six stems of moonwort, scattered across the wilds east of the woods.',
    turnIn: ['Enough for the worst of them. You may have saved a dozen lives today. Take these; I will not need them.'],
    reward: {
      xp: X(10, 0.3),
      gold: G(10, 2),
      items: [
        { potion: 'hp_potion', qty: 5 },
        { slot: 'helmet', rarity: 1, lvl: 10 },
      ],
    },
  },
  hollowmem: {
    side: true,
    at: 'Ravenhold',
    chapter: 3,
    title: 'What the Hollow Remembers',
    from: 'hesk',
    to: 'hesk',
    after: ['blight', 'ninth'],
    level: 10,
    story: true,
    offer: [
      'Aldous told me you know about the hollow now. About the fire.',
      'I was nine. Our mill stood at the north end, by the stream. If anything is left of it, I want to know. And I want to know who is poisoning the place I was born.',
    ],
    steps: [
      {
        type: 'reach',
        x: 90,
        z: -30,
        r: 3,
        place: 'The Old Mill',
        text: "Find the ruins of Hesk's family mill",
        hint: 'At the north end of the Blighted Hollow.',
        lore: [
          'A blackened millstone half sunk in the mud, and the stumps of a wheel. Nothing else.',
          'Scratched into the stone in a child\'s hand: "HESK + MARA". Below it, cut much later by a grown man: "I am sorry. A."',
        ],
      },
      {
        type: 'collect',
        spots: [
          [78, -26],
          [88, -20],
          [84, -34],
        ],
        item: 'Rotroot Sack',
        text: 'Find the sacks of rotroot',
        lore: [
          ['A sack of grey roots, stamped with a crowned V. The Vael mark again.'],
          ['A tally is scratched on the side of this sack: one sack for every wolf den, delivered on the new moon.'],
          [
            'A raider\'s cloak lies thrown over the last sack, with a scrap of paper tucked in the hem: "Brannoc pays by the sack. C."',
          ],
        ],
      },
    ],
    active: 'The old mill is at the north end of the hollow. Look for the poison too.',
    turnIn: [
      'Mara was my sister. She died the winter after the fire.',
      'And Aldous carved that... twenty years, and he never told me.',
      'I will not forget this, sellsword.',
    ],
    reward: {
      xp: X(10, 0.45),
      gold: G(10, 2),
      items: [
        { slot: 'boots', rarity: 1, lvl: 10 },
        { potion: 'hp_potion', qty: 3 },
      ],
    },
  },
  wyrd: {
    side: true,
    at: 'Ravenhold',
    chapter: 3,
    title: 'Wyrd Work',
    from: 'bram',
    to: 'bram',
    after: 'provisions',
    level: 8,
    offer: [
      'Those stones you carry. Wyrdstones, Graftstones. Oswin will not touch them; he says they hum.',
      'Use one on something you wear and tell me what it does. Then forge twice more: you are getting soft.',
      'Here: a Wyrdstone, and scrap enough for the anvil. Bring me back an answer.',
    ],
    steps: [
      // (a playtest of all seven builds: the stone and the scrap came only as the end reward) a Wyrdstone works on any
      // gear in one move (a Crownstone not on a Unique, a Sealstone asks which affix to keep); one less in the reward
      {
        type: 'craft',
        text: 'Use a crafting stone on an item',
        hint: 'Bram gave you a Wyrdstone. In your bag (I), click a stone and choose Use on an item, then click the item. Or drag the stone onto it.',
        give: { items: [{ stone: 'wyrd', qty: 1 }], forge: 2 },
      },
      {
        type: 'forge',
        goal: 2,
        text: 'Forge attempts at the anvil',
        hint: "At Oswin's Forge tab. Salvage for more Iron Scrap if you run short.",
      },
    ],
    active: 'A stone on your gear, and two more goes at the anvil.',
    turnIn: [
      'It hummed? Of course it hummed. Oswin is never wrong, and I will never tell him so.',
      'Here: scrap from the raids, and a stone that found its way into my apron.',
    ],
    reward: {
      xp: X(8, 0.3),
      gold: G(8, 2),
      items: [
        { stone: 'wyrd', qty: 2 },
        { stone: 'crown', qty: 1 },
      ],
      mats: { scrap: 60, gstone: 2 },
    },
  }, // (wyrd 3 until one is handed over at the start)
  stoneline: {
    side: true,
    at: 'Ravenhold',
    chapter: 3,
    title: 'Stones Across the Wilds',
    from: 'orla',
    to: 'orla',
    after: 'deep',
    level: 11,
    story: true,
    offer: [
      'I have charted fourteen stones. I need more, and I need them broken: a living stone lies to my instruments.',
      'Break three. Then come to the well and I will show you the line they make.',
    ],
    steps: [
      {
        type: 'stone',
        goal: 3,
        text: 'Rift Stones broken',
        hint: 'Anywhere in the wilds. A broken stone is replaced somewhere else a few minutes later.',
      },
      {
        type: 'reach',
        x: -2.2,
        z: -2.2,
        r: 2.5,
        place: "Orla's Chart",
        text: "Look at Orla's chart by the well",
        hint: 'She has spread it over the well stone in the market square.',
        lore: [
          "Orla's chart is pinned flat with four stones. Every Rift Stone is a black dot, dated.",
          'The dots make a line. It starts at the harbour on the night of the storm, and runs north-east, a little further every week, to Frostfang Ridge.',
          'Where the line ends, someone has drawn a crown of thorns.',
        ],
      },
    ],
    active: 'Break three Rift Stones, then look at the chart by the well.',
    turnIn: [
      'You see it too. Not attacks. A door, being forced open from the other side, and it ends in the ice under Frostfang.',
      'I will write to the capital tonight. Take these; you will need them before I do.',
    ],
    reward: {
      xp: X(11, 0.45),
      gold: G(11, 3),
      items: [
        { slot: 'amulet', rarity: 1, lvl: 11 },
        { stone: 'wyrd', qty: 3 },
        { stone: 'graft', qty: 1 },
      ],
    },
  },
  whitefangs: {
    side: true,
    at: 'Ravenhold',
    chapter: 4,
    title: 'White Fangs',
    from: 'tamsin',
    to: 'tamsin',
    after: 'wil',
    level: 11,
    offer: [
      'A white pack has come down off the ridge to the south-east. The cold does not bite them.',
      'They are between us and the warcamp. Thin them: six.',
    ],
    steps: [{ type: 'kill', kinds: ['frost_wolf'], goal: 6, text: 'Frostfang Wolves slain' }],
    active: 'Frostfang Ridge, far to the south-east. Ice barely slows them; bring fire.',
    turnIn: ['The ridge is clear enough to cross. Thank you.'],
    reward: {
      xp: X(11, 0.3),
      gold: G(11, 2),
      items: [
        { slot: 'boots', rarity: 1, lvl: 11 },
        { potion: 'hp_potion', qty: 3 },
      ],
    },
  },
  ash: {
    side: true,
    at: 'Ravenhold',
    chapter: 4,
    title: 'The Burnt Wood',
    from: 'hale',
    to: 'hale',
    after: 'wil',
    level: 12,
    offer: [
      'The raiders are driving the ash bears out of the burnt glade toward the road. Black as coal, and fire does not take them.',
      'Kill three before they reach the carts.',
    ],
    steps: [{ type: 'kill', kinds: ['ash_bear'], goal: 3, text: 'Ashen Bears slain' }],
    active: 'The Ashen Glade, far to the south-east. Fire will barely warm them.',
    turnIn: ['Three fewer. Brannoc will have to find another dog to set on us.'],
    reward: { xp: X(12, 0.3), gold: G(12, 2), items: [{ slot: 'gloves', rarity: 1, lvl: 12 }] },
  },
  iron: {
    side: true,
    at: 'Ravenhold',
    chapter: 4,
    title: 'Raider Iron',
    from: 'hale',
    to: 'hale',
    after: 'lookout',
    level: 13,
    offer: [
      'Fifty spears in that camp. We cannot match them, but we can arm ourselves with their own iron.',
      'Bring me five bars of their forge iron, and give them to Bram. Oswin will not work raider iron; Bram will work anything.',
    ],
    steps: [
      {
        type: 'loot',
        kinds: RAIDERS,
        chance: 0.4,
        item: 'Warcamp Iron',
        goal: 5,
        text: 'Warcamp Iron taken',
        hint: 'Marauders anywhere can carry it; the ones at the warcamp carry the most.',
      },
      {
        type: 'talk',
        npc: 'bram',
        text: 'Bring the iron to Bram',
        say: [
          'Raider iron. Badly smelted and well hammered, like the men who made it.',
          'Forty spearheads by the end of the week. Tell the captain.',
        ],
      },
    ],
    active: 'The marauders carry forge iron. The warcamp is thick with them. Then Bram.',
    turnIn: ['Forty spearheads. Forty men who can hold the wall. You did that.'],
    reward: {
      xp: X(13, 0.4),
      gold: G(13, 2),
      items: [
        { slot: 'body', rarity: 1, lvl: 13 },
        { potion: 'hp_potion', qty: 4 },
      ],
      mats: { scrap: 60 },
    },
  },
  stormhide: {
    side: true,
    at: 'Ravenhold',
    chapter: 4,
    title: 'The Stormhide',
    from: 'tamsin',
    to: 'tamsin',
    after: 'lookout',
    level: 14,
    offer: [
      'There is an old bear in the den past the warcamp. Lightning struck it once and it lived. The raiders leave it alone.',
      'If you want to prove something before Brannoc, there it is.',
    ],
    steps: [{ type: 'kill', kinds: ['storm_bear'], goal: 1, text: 'Stormhide Bear slain' }],
    active: 'The Old Den, far to the east. Lightning will barely sting it.',
    turnIn: ['You killed the Stormhide. The raiders will be telling that one by their fires tonight.'],
    reward: { xp: X(14, 0.35), gold: G(14, 2), items: [{ slot: 'helmet', rarity: 2, lvl: 14 }] },
  },
  carts: {
    side: true,
    at: 'Ravenhold',
    chapter: 4,
    title: 'The Stolen Carts',
    from: 'jory',
    to: 'jory',
    after: ['strongbox', 'lookout'],
    level: 15,
    story: true,
    offer: [
      "Tamsin says the raiders keep their loot in iron-bound chests in their camps. Our loot. The carters' goods.",
      'Da kept a tally of every load. If it is in one of those chests, it says who stopped his cart.',
      'Open them. Please. I just want the name.',
    ],
    steps: [
      {
        type: 'chest',
        goal: 2,
        kind: 'iron',
        text: 'Iron-bound war chests opened',
        hint: 'The raiders keep iron-bound chests in their camps: along the old road and in the warcamp. They are well guarded.',
      },
      {
        type: 'reach',
        x: 47,
        z: 9,
        r: 3,
        place: "Davin's Marker",
        text: "Bring the tally to Davin's marker",
        hint: "The carters' camp east of the gate.",
        lore: [
          'You lay Davin\'s tally on the wheel. The last line is in another hand: "Cart stopped, carter dead. Paid to Corran, captain, 4 silver."',
          'Corran. The name means nothing to you. It will mean something to Jory.',
        ],
      },
    ],
    active: "Open the raiders' iron-bound chests; bring Da's tally to his marker.",
    turnIn: [
      "Corran. One of Brannoc's captains. Four silver for my da.",
      'I wanted to feel something when I heard the name. I only feel tired.',
      'Keep this. It was in the box with his tally. I do not want anything from that camp.',
    ],
    reward: {
      xp: X(15, 0.5),
      gold: G(15, 3),
      items: [
        { slot: 'belt', rarity: 2, lvl: 15 },
        { potion: 'hp_potion', qty: 3 },
      ],
    },
  },

  // ================================================================ SIDE MISSIONS · Haldane Farm (Marta Haldane)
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
    reward: { passive: 1, xp: X(5, 0.4), gold: G(5, 2), items: [{ slot: 'helmet', rarity: 1, lvl: 6 }] },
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
      xp: X(6, 0.35),
      gold: G(6, 2),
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
    reward: { xp: X(7, 0.35), gold: G(7, 2), items: [{ weapon: true, rarity: 1, lvl: 7 }], mats: { scrap: 20 } },
  },

  // ================================================================ SIDE MISSIONS · Stillmere (Old Nan, the
  // fisherman's hut)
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
      xp: X(4, 0.35),
      gold: G(4, 2),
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
    reward: { xp: X(6, 0.4), gold: G(6, 2), items: [{ slot: 'amulet', rarity: 1, lvl: 6 }] },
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
      xp: X(7, 0.45),
      gold: G(7, 2),
      items: [
        { weapon: true, rarity: 1, lvl: 7 },
        { potion: 'hp_potion', qty: 2 },
      ],
    },
  },

  // ================================================================ SIDE MISSIONS · The Wolfwood (Gerrit the
  // woodcutter)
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
    reward: { xp: X(7, 0.35), gold: G(7, 2), items: [{ slot: 'body', rarity: 1, lvl: 7 }] },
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
      xp: X(8, 0.35),
      gold: G(8, 2),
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
    reward: { xp: X(9, 0.35), gold: G(9, 2), items: [{ slot: 'helmet', rarity: 1, lvl: 9 }], mats: { scrap: 30 } },
  },

  // ================================================================ SIDE MISSIONS · The Watch Post (Sergeant Pell)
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
      xp: X(8, 0.3),
      gold: G(8, 2),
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
      xp: X(10, 0.45),
      gold: G(10, 3),
      items: [
        { slot: 'gloves', rarity: 1, lvl: 10 },
        { potion: 'hp_potion', qty: 3 },
      ],
    },
  },

  ...DEEDS,
};

export const ACT1 = Object.keys(QUESTS);
// the main story in order, and the side missions
export const MAIN = ACT1.filter(id => QUESTS[id].main);
export const SIDE = ACT1.filter(id => QUESTS[id].side);
// the main story's next mission for this player: the first not done (null once the act is over)
export const nextMain = p => MAIN.find(id => !p.quests?.[id]) || null;

// ---------------------------------------------------------------- availability (shared by server and client)
// state of a quest for a player: 'done', 'ready' (all steps done, hand in), 'active', 'offer' (can be taken), or
// 'locked'
export function questState(p, id) {
  const quest = QUESTS[id];
  const st = p.qstate?.[id];
  if (p.quests?.[id]) return 'done';
  if (st) return st.s >= quest.steps.length ? 'ready' : 'active';
  if ([].concat(quest.after || []).some(q => !p.quests?.[q]) || (p.level || 1) < quest.level) {
    return 'locked';
  }
  return 'offer';
}

export const stepOf = (p, id) => QUESTS[id].steps[p.qstate?.[id]?.s ?? 0];
export const stepGoal = step => (step.type === 'collect' ? step.spots.length : step.goal || 1);
// your house: yours once "A Roof Over Your Head" is under way (Ysolde gives you the key), or for characters from before
// the rebuild (flags.home, set when their save is caught up)
export const hasHome = p => !!(p.flags?.home || p.quests?.roof || p.qstate?.roof);
// what the quests a character has finished give it for good: { msPct: 5 }
const QUESTS_WITH_STATS = ACT1.filter(id => QUESTS[id].reward.stats);

export function lastingStats(p) {
  const total = {};
  for (const id of QUESTS_WITH_STATS) {
    if (!p.quests?.[id]) continue;
    for (const [stat, amount] of Object.entries(QUESTS[id].reward.stats)) {
      total[stat] = (total[stat] || 0) + amount;
    }
  }
  return total;
}

// what a quest NPC has for you right now, most important first
export function npcQuests(p, npc) {
  const out = [];
  for (const id of ACT1) {
    const quest = QUESTS[id];
    const s = questState(p, id);
    if (s === 'ready' && quest.to === npc) {
      out.push({ id, kind: 'turnin' });
    } else if (s === 'active' && stepOf(p, id).type === 'talk' && stepOf(p, id).npc === npc) {
      out.push({ id, kind: 'talk' });
    } else if (s === 'offer' && !quest.auto && quest.from === npc) {
      out.push({ id, kind: 'offer' });
    } else if (s === 'active' && stepOf(p, id).type === 'arms' && quest.to === npc) {
      out.push({ id, kind: 'arms' });
    } else if (s === 'active' && quest.from === npc) out.push({ id, kind: 'active' });
  }
  const order = { turnin: 0, talk: 1, offer: 2, arms: 3, active: 4 };
  return out.sort((a, b) => order[a.kind] - order[b.kind]);
}

// a quest's item reward for this player, rolled from a seed (player, quest, reward, item level, base) so the
// reward shown in the dialogue and journal is exactly the item the server hands over (completeQuest, shared/sim/quests.js)
export function questRewardItem(p, questId, index) {
  const item = QUESTS[questId].reward.items[index];
  if (item.potion) return genPotion(item.potion, item.qty);
  if (item.stone) return genStone(item.stone, item.qty || 1);
  // armour comes in the player's class's own kind (since armour was split by class, an archer was handed the warrior's
  // Iron Cap for "Put on the Leather Cap", which they can't wear, and Act 1 stopped there)
  const own = p.equip?.weapon?.base;
  let base;
  if (item.weapon) {
    if (BASES[own]?.cls === p.cls) {
      base = own;
    } else if (p.cls === 'archer') {
      base = 'bow';
    } else {
      base = 'sword1';
    }
  } else if (p.cls === 'archer' && BASES['a_' + item.slot]) {
    base = 'a_' + item.slot;
  } else {
    base = item.slot;
  }
  // never above the quest's level (or yours, if you are higher), so you can wear what you are given; never Legendary
  const lvl = Math.min(item.lvl ?? p.level ?? 1, Math.max(QUESTS[questId].level, p.level ?? 1));
  return withSeed(seedOf(`${p.name}|${questId}|${index}|${lvl}|${base}`), () =>
    genItem(lvl, { rarity: Math.min(2, item.rarity | 0), base }),
  );
}

// what a step's `give` hands over (a playtest of all seven builds): { scrap, gstone, items }. forge: n is worked out
// from the weapon you wear (or, if it is fully forged, the first other piece that can be), as if each forging
// succeeded, which costs the most; without forgeable gear, a Normal item of your level
export function stepGift(p, step) {
  const give = step?.give;
  if (!give) return null;
  const out = { scrap: 0, gstone: 0, items: give.items || [] };
  if (give.forge) {
    const equip = p.equip || {};
    const item = [equip.weapon, ...Object.values(equip)].find(canForge) || { lvl: p.level || 1, rarity: 0 };
    for (let index = 0; index < give.forge; index++) {
      const m = forgeMats({ ...item, up: (item.up | 0) + index });
      out.scrap += m.scrap;
      out.gstone += m.gstone;
    }
  }
  return out;
}

// a quest's end-reward materials for this player: the reward's mats less what its steps handed over (qstate.gave)
export function questMats(p, id) {
  const mats = QUESTS[id].reward.mats;
  const gave = p.qstate?.[id]?.gave;
  if (!mats) return null;
  return {
    scrap: Math.max(0, (mats.scrap || 0) - (gave?.scrap || 0)),
    gstone: Math.max(0, (mats.gstone || 0) - (gave?.gstone || 0)),
  };
}

// passive points from boss quests (the v4 tree): one for each done whose reward has `passive`
export const questPassivePts = done =>
  Object.entries(QUESTS).reduce((n, [id, Q]) => n + (done?.[id] && Q.reward?.passive ? Q.reward.passive : 0), 0);
