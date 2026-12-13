// Act 1, "Smoke over Ravenhold" (levels 1-19): the story, its people and its quests. Rebuilt on 18 Nov 2026 (QUEST_VERSION 2):
// forty quests, about two opening per level, the early ones teaching the game, several long multi-step ones, and two new
// threads, the Rift Stones and your house. Design: docs/design/quests.md.
// Shared by the server (which tracks progress and pays rewards; see Sim.qEvent) and the client (dialogue, quest
// tracker, collectibles, the journal). The quest list page is generated from this file (npm run quests:page).
//
// A quest is offered by `from` (a quest NPC) once `after` (one quest or a list) is done and you are at least `level`;
// `auto` quests start by themselves instead. Its `steps` are done in order; when the last is done you hand it in to `to`
// (or it completes by itself when there is no `to`).
//
// Step types:   kill    {kinds, goal}               kill creatures of these kinds
//               loot    {kinds, chance, item, goal} creatures of these kinds may drop a quest item
//               collect {spots, item, lore, zone?}  pick up items lying at these spots (goal = number of spots; lore[i]: what
//                                                   item i reveals; zone 'home': inside your house)
//               reach   {x, z, r, place, lore, zone?}  go to a place (lore: what you find there, shown on arrival)
//               talk    {npc, say}                  speak with someone (say: what they tell you)
//               escort  {npc, path, hp}             walk someone safely along a path; they must not die
//               dungeon {ev, dk?, goal?}            something done in a dungeon copy: ev 'enter', 'boss', and in Frostfang
//                                                   Glacier 'icewall', 'rune' (goal: how many); dk 'glacier' (default) or 'cave'
//               chest   {goal, region?, kind?}      open chests (in that region of the wilds; of that kind: 'iron' = the raiders' war chests)
//               stone   {goal, dk?}                 break Rift Stones (inside that dungeon, if given)
//               tut     {k}                         a control learned: 'hold' (hold to walk), 'zoom', 'turn' (camera), 'map',
//                                                   'journal' (the client reports these), 'roll', 'portal' (the server sees them)
//               buy / sell / salvage / forge / craft {goal}   at the vendors and Oswin's forge (craft: use a crafting stone)
//               home                                 step into your house;  stash {goal}: put things in your stash
//               equip / learn / bind / cast / potion / passive   tutorial actions (goal = how many)
// `text` is the tracker line; `hint` says how to do it.
//
// Rewards: xp, gold, items: {slot, rarity, lvl?} (an item for that slot), {weapon: true, ...} (a weapon for your class),
// {potion, qty} or {stone, qty} (crafting stones); and mats {scrap, gstone}. Every quest pays gold and at least one item.
// Rarity 0 Normal, 1 Rare, 2 Unique. Never a Legendary (rarity 3): those come from the world, not from quests.
import { BASES, genItem, genPotion, genStone, withSeed, seedOf } from './items.js';

export const QUEST_VERSION = 2;   // saves made before the rebuild are caught up when they load (Sim.restore)

export const QUEST_NPCS = {
  wend: { name: 'Harbourmaster Wend', look: 'harbour', x: -31, z: -4.3, rot: Math.PI / 4, idle: 'Ships still come in. Fewer go out. Mind yourself out there.' },
  hale: { name: 'Captain Edda Hale', look: 'guard', x: 28.5, z: -4.6, rot: -Math.PI / 2, idle: 'Forty spears to hold a wall built for four hundred. Speak quickly.' },
  aldous: { name: 'Brother Aldous', look: 'noble', x: 5.5, z: -12.5, rot: 0, idle: 'The sick do not stop coming. Neither, it seems, do I.' },
  hesk: { name: 'Hesk the Tanner', look: 'smith', x: -12, z: 17.5, rot: Math.PI, idle: 'Hides, leather, glue. Mind the smell; I stopped noticing years ago.' },
  fenn: { name: 'Old Fenn', look: 'sailor', x: 36.5, z: 2.5, rot: -Math.PI / 2, idle: 'Forty years on that road. The road never bit me before.' },
  tamsin: { name: 'Tamsin Reed', look: 'woman', x: 36.5, z: -2.5, rot: -Math.PI / 2, idle: 'I scout for the garrison. Mostly I count how many of them there are.' },
  corin: { name: 'Corin Vael', look: 'merchant', x: -26, z: -10, rot: Math.PI, idle: 'Manifests, tolls, tariffs. Somebody has to keep the numbers.' },
  // the rebuilt questline's new people (18 Nov 2026)
  ysolde: { name: 'Ysolde Marr', look: 'woman', x: -6.2, z: -16.4, rot: 0, idle: 'Deeds, debts and burials. The council meets on Thursdays; it decides nothing on Thursdays.' },
  bram: { name: 'Bram', look: 'smith', x: 23.8, z: -7.8, rot: 0.4, idle: 'Oswin does the fine work. I do the heavy work. Today it is all heavy work.' },
  orla: { name: 'Orla Venn', look: 'woman', x: 2.4, z: 2.6, rot: -2.39, idle: 'The capital sent me to count stones. The stones did not wait to be counted.' },
  jory: { name: 'Jory', look: 'sailor', x: 28.6, z: 2.2, rot: -Math.PI / 2, idle: 'Da drove the Ravenhold cart for nine years. I know every rut in that road.' },
  // (9 Dec 2026, the user: the Meshy community's "Voidstorm Sentinel" as a townsperson; no quest yet) a hooded stranger in black armour by the hall
  sentinel: { name: 'The Hooded Sentinel', look: 'noble', x: -5.5, z: -12.5, rot: 0, idle: 'The sky over the ridge has been the wrong colour for nine nights. I am waiting to see what falls out of it.' },
};

// where the scattered things lie (all walkable; checked by tools/check-quests.mjs)
const CRATES = [[-34, -12], [-30, 14], [-12, -3], [12, 18], [24, 6.5]];
const MOONWORT = [[72, 14], [92, -12], [98, 8], [86, 36], [70, -32], [116, 31]];

// the world's history, as the story quests reveal it (shown on the quest page)
export const WORLD_LORE = [
  { title: 'The Drowning', text: 'Three hundred years ago the port of Corvanne stood where Ravenhold\'s harbour is now. One storm tide swallowed it in a night. A raven circled the bell tower crying and flew inland, and the fishermen who followed it lived. They built Ravenhold on the hill above their drowned homes, and the raven has been on every banner since. At the end of the pier you can still hear Corvanne\'s bell under the water.' },
  { title: 'The Pale King', text: 'A hundred years ago a king came south from the ice with an army that did not feel the cold. Captain Aldric Hale, Edda Hale\'s great-grandfather, held Frostfang Ridge against him for three days and broke his thorned crown. The king vanished into the snow. The old books say the crown held his oath to the North: he would not die while the ice held. Aldric broke the crown, not the king.' },
  { title: 'The Ninth Banner', text: 'In the river war twenty years ago, the Ninth Banner burned the hollow north of the old road to starve the river lords. Its sergeant was Aldous, who set the fires himself, among them the one that took the mill of Hesk\'s family and, that winter, his sister Mara. Aldous took a priest\'s vows and has spent every year since trying to heal what he burned.' },
  { title: 'The Vael Counting House', text: 'Corin Vael keeps the harbour\'s books. He owed money to men in the capital who do not forgive debts, and Brannoc paid them off. In return Corin wrote down caravan days and escort sizes, and his crowned V marks the crates of rotroot Brannoc\'s men feed to the hollow\'s wolves.' },
  { title: 'Wil Reed', text: 'Tamsin\'s brother, a garrison scout, vanished on the old road a year ago. His journal tells how Brannoc took him, how men in pale masks whose breath did not steam came to the warcamp, and how the strong prisoners were sent north to dig in the ice for the Pale King. His last letter asks Tamsin to live, and to watch the north road.' },
  { title: 'The Rift Stones', text: 'Since the storm that brought you to Ravenhold, black standing stones have been splitting out of the earth, their cracks glowing, creatures pouring out of them. Orla Venn, a scholar from the capital, found that they are cold the way the Pale King\'s crown is cold, and that each new one stands a little further north than the last, in a line that ends at the glacier under Frostfang. They are not attacks. They are a door being forced open from the other side.' },
  { title: 'Oren Marsh\'s House', text: 'The timber house on the market square belonged to Oren Marsh, a merchant who drowned in the storm that brought you in. His last letter, left on the table, says he had seen crates with a crowned V carried into the counting house at night and meant to tell the council. The council gave his house to you instead.' },
  { title: 'Davin the Carter', text: 'Jory\'s father drove the Ravenhold cart for nine years and was killed on the old road the spring Brannoc came. The carters\' strongboxes he hid along the road were never found by the raiders; the cart\'s goods were, and ended up in Brannoc\'s war chests, along with the tally that named the man who killed him.' },
];

export const CHAPTERS = { 1: 'Landfall', 2: 'The Carters\' Road', 3: 'The Deep Wilds', 4: 'Brannoc', 5: 'The Frozen Host' };

// quest experience and gold, by level and size (f: how big a quest it is; the same curve as xpNeed in shared/sim/common.js):
// all of Act 1's quests together give about 40% of the experience from level 1 to 19, so most of it comes from fighting
const XPN = l => Math.round(100 * Math.pow(l, 1.25) * (1 + Math.pow((l - 1) / 18, 1.7)));
export const X = (l, f = 0.3) => Math.round(XPN(l) * f * 0.4 / 5) * 5;   // × 0.4: quests are about 40% of the levelling (88% before, too fast)
export const G = (l, f = 1) => Math.max(10, Math.round(l * 14 * f / 5) * 5);

export const QUESTS = {
  // ================================================================ Chapter I: Landfall (levels 1-4): learning the game
  landfall: { chapter: 1, title: 'Landfall', auto: true, level: 1,
    steps: [
      { type: 'reach', x: -29, z: -3, r: 3.5, text: 'Walk to the harbourmaster on the quay', hint: 'Left-click the ground to walk there. The gold beam marks him.' },
      { type: 'tut', k: 'hold', text: 'Hold the button to keep walking', hint: 'Hold the left mouse button down: you keep walking towards the pointer until you let go.' },
      { type: 'tut', k: 'zoom', text: 'Zoom in and out', hint: 'Roll the mouse wheel.' },
      { type: 'tut', k: 'turn', text: 'Turn the camera', hint: 'Hold the mouse wheel down and drag: sideways turns the view, up and down tilts it. Double-click the wheel to put it back.' },
      { type: 'talk', npc: 'wend', text: 'Speak with Harbourmaster Wend', hint: 'Left-click a person to talk to them.',
        say: ['Another sword off the last ship. Good. We are short of those.', 'Ravenhold is cut off: wolves at the gate, raiders on the old road, and a garrison too thin to leave the walls.', 'You will want armour before you want work. Take this cap, and put it on.'] },
    ],
    reward: { xp: 30, gold: 10, items: [{ slot: 'helmet', rarity: 0, lvl: 1 }, { potion: 'hp_potion', qty: 2 }] } },
  kit: { chapter: 1, title: 'Dressed for the Road', from: 'wend', to: 'hale', after: 'landfall', level: 1,
    offer: ['A cap is a start. Wear it, then go and see Captain Hale at the east gate. She has work, and fewer people every week to do it.'],
    steps: [
      { type: 'equip', text: 'Put on the cap', hint: 'Press I to open your bag. Right-click the cap, or drag it onto the Hood (Helmet) slot.' },
      { type: 'tut', k: 'map', text: 'Open the map', hint: 'Press M, or click the minimap at the top right. Gold markers show where your quests lead.' },
      { type: 'reach', x: 31, z: -3.5, r: 4, text: 'Go to the east gate', hint: 'The gate is at the far end of the main street.' },
    ],
    turnIn: ['Wend sent you? Then you can walk and you can listen. That is more than most.'], active: 'The east gate. Captain Hale. Do not keep her waiting.',
    reward: { xp: 40, gold: 15, items: [{ slot: 'gloves', rarity: 0, lvl: 1 }, { potion: 'hp_potion', qty: 1 }] } },
  firstblood: { chapter: 1, title: 'Howls Beyond the Gate', from: 'hale', to: 'hale', after: 'kit', level: 1,
    offer: ['A wolf pack has taken the old carters\' camp just past this gate. They have killed two drovers this month.', 'Kill six of them. And learn to get out of the way of a bite; the dead do not learn anything.'],
    steps: [
      { type: 'kill', kinds: ['wolf', 'wolf_black', 'dire_wolf'], goal: 6, text: 'Wolves slain', hint: 'Left-click a wolf to attack. Right-click uses your first skill.' },
      { type: 'potion', text: 'Drink a healing potion', hint: 'Press Q to drink one (E for mana). Your belt holds a few; the bar shows how many.' },
      { type: 'tut', k: 'roll', text: 'Roll out of the way', hint: 'Press Space to roll towards the pointer. Rolling spends stamina (the green bar).' },
    ],
    active: 'Out of the gate and east. You will hear them before you see them.', turnIn: ['Six, and still standing. The drovers will drink to you tonight, and so will I.'],
    reward: { xp: X(1, 0.9), gold: G(1, 3), items: [{ weapon: true, rarity: 0, lvl: 2 }, { potion: 'hp_potion', qty: 3 }] } },
  firstskill: { chapter: 1, title: 'A Point to Spend', auto: true, after: 'landfall', level: 2,
    steps: [
      { type: 'learn', text: 'Learn or improve a skill', hint: 'Every level gives a skill point. Press K. Archers: open the Skill Tree tab and pick a level-2 skill. Warriors: press Upgrade on a skill.' },
      { type: 'bind', text: 'Put a skill on your hotbar', hint: 'In the Skills window (K), drag a skill onto a hotbar slot at the bottom of the screen.' },
      { type: 'cast', goal: 3, text: 'Use your skills in a fight', hint: 'Point at an enemy and press the skill\'s key (1-5), or right-click for the RMB slot.' },
    ],
    reward: { xp: X(2, 0.25), gold: G(2), items: [{ slot: 'boots', rarity: 0, lvl: 2 }, { potion: 'mp_potion', qty: 3 }] } },
  shelf: { chapter: 1, title: 'The Infirmary Shelf', from: 'aldous', to: 'aldous', after: 'firstblood', level: 2,
    offer: ['You will bleed out there. Everyone does. Learn where the potions come from before you need one.', 'Mira the herbalist sells them in the square. Buy one. And sell her or Oswin something you will never use; coin is a potion too.'],
    steps: [
      { type: 'buy', text: 'Buy something from a vendor', hint: 'Click Mira the Herbalist in the market square (if your belt is full, drink a potion first), or Oswin the Smith by the east gate. Click an item to buy it.' },
      { type: 'sell', text: 'Sell an item you do not need', hint: 'With a shop open, right-click an item in your bag, or drag it onto the shop.' },
    ],
    active: 'Mira is in the square. Buy, and sell.', turnIn: ['Good. Now you know the way to the herbalist, you will find it faster when it matters.', 'Take this belt. A belt holds more bottles than a pocket.'],
    reward: { xp: X(2, 0.3), gold: G(2), items: [{ slot: 'belt', rarity: 0, lvl: 2 }, { potion: 'hp_potion', qty: 2 }] } },
  roof: { chapter: 1, title: 'A Roof Over Your Head', from: 'ysolde', to: 'ysolde', after: 'firstblood', level: 3,
    offer: ['You came in on the ship that drowned Oren Marsh. He was a merchant; his house on the square has stood empty since.', 'The council wants swords that stay. The house is yours if you will be one. Here is the key: the timber house on the north side of the square.', 'Go in, see what he left, and put your things away. A sellsword who carries everything dies under it.'],
    steps: [
      { type: 'home', text: 'Open your house', hint: 'The timber house on the north side of the market square: click its door. The minimap marks it with a house.' },
      { type: 'collect', zone: 'home', spots: [[225.1, -0.3]], item: 'Marsh\'s Letter', text: 'Read the letter on the table', hint: 'On the table by the hearth. Click it.',
        lore: [['A letter in a careful merchant\'s hand, never sent: "To the council. Three nights now I have watched crates come off the night boats into the Vael counting house. They carry a crowned V. They do not carry customs seals."', '"I mean to bring this before you after the storm passes. O. Marsh."']] },
      { type: 'stash', text: 'Put an item in your stash', hint: 'Click the chest against the back wall to open your stash. Right-click an item in your bag (or drag it) to store it. What you store here waits for you, on every character of yours.' },
    ],
    active: 'The house on the north side of the square. It is yours now.', turnIn: ['He wrote that? Oren never sent it. He had a ship to catch.', 'Leave the crates to me. Leave the house to you. And keep the door locked; this town is not what it was.'],
    reward: { xp: X(3, 0.35), gold: G(3, 2), items: [{ slot: 'body', rarity: 0, lvl: 3 }, { potion: 'hp_potion', qty: 2 }] } },
  passive: { chapter: 1, title: 'Lessons of the Road', auto: true, after: 'firstskill', level: 3,
    steps: [{ type: 'passive', text: 'Spend a passive point', hint: 'Press P to open the passive tree. Click a glowing node next to the centre. Every level gives one point.' }],
    reward: { xp: X(3, 0.2), gold: G(3), items: [{ slot: 'amulet', rarity: 0, lvl: 3 }] } },
  raven: { chapter: 1, title: 'The Drowned Raven', from: 'wend', to: 'wend', after: 'roof', level: 3, story: true,
    offer: ['You have seen the raven on our banners. Do you know why it is there? Most do not, these days.', 'Go and read the old stone by the well in the square. Then ask Brother Aldous; he tells it better than I do.'],
    steps: [
      { type: 'reach', x: -2.2, z: -2.2, r: 2, place: 'The Well Stone', text: 'Read the old stone by the well', hint: 'The stone is on the far side of the well in the market square.',
        lore: ['Carved into the well stone, worn almost smooth: "Here the water stopped. Here we began again. Follow the raven."', 'Below it run three hundred notches, one for every year since the Drowning.'] },
      { type: 'talk', npc: 'aldous', text: 'Ask Brother Aldous about the raven',
        say: ['Before Ravenhold there was Corvanne, a great port down where the harbour is now. Then came the Drowning: one night, one tide, and the sea took the whole city.', 'A raven circled the bell tower, crying, and flew inland. The fishermen who followed it lived. They built this town on the hill above their drowned homes.', 'Go to the end of the pier and listen. They say you can still hear the old bell.'] },
      { type: 'reach', x: -44, z: 7.5, r: 2.5, place: 'The End of the Pier', text: 'Listen at the end of the pier', hint: 'The pier runs out from the quay, west of the harbourmaster.',
        lore: ['The water is still. For a long moment there is only the gulls.', 'Then, far below, so faint you could be imagining it: a bell. Once. Twice.', 'The sea has kept Corvanne for three hundred years. It has not forgotten it.'] },
      { type: 'tut', k: 'journal', text: 'Look it up in your journal', hint: 'Press J (or click the quest list under the minimap). Every quest you hold is there, with its story so far.' },
    ],
    active: 'The stone by the well first, then Brother Aldous, then the end of the pier.', turnIn: ['You heard it? Most say it is the wind in the moorings. I have heard it every night for forty years.', 'My father said the raven comes back when the town is in danger. I have been watching the sky.'],
    reward: { xp: X(3, 0.4), gold: G(3, 2), items: [{ slot: 'amulet', rarity: 1, lvl: 4 }] } },

  // ================================================================ Chapter II: The Carters' Road (levels 4-8)
  cargo: { chapter: 2, title: 'The Drowned Cargo', from: 'wend', to: 'wend', after: 'raven', level: 4,
    offer: ['The storm that brought you in took half your ship\'s cargo with it. Crates have been washing up all over town.', 'Find five before the "salvagers" do. Oren Marsh wrote about a crowned V, did he not? Look for it.'],
    steps: [
      { type: 'collect', spots: CRATES, item: 'Salvaged Crate', text: 'Crates recovered', hint: 'The crates glow faintly: the quay, the back streets and the square. Click one to pick it up.' },
      { type: 'talk', npc: 'ysolde', text: 'Ask Ysolde Marr whose mark it is',
        say: ['A crowned V. That is the Vael counting house: Corin Vael keeps the harbour\'s books.', 'Every crate that lands is meant to carry a customs seal. These carry none.', 'Ask him about it. Politely. Men who keep books keep grudges too.'] },
      { type: 'talk', npc: 'corin', text: 'Ask Corin Vael about the crates',
        say: ['Mine? No. No, half the harbour uses a crown on its marks.', 'Leave them with the harbourmaster and I will look into it. Truly.', '...You are still standing there. Was there something else?'] },
    ],
    active: 'Five crates with the crowned V: the quay, the back streets, the square. Then the clerk, then Corin.', turnIn: ['"Not mine," he said? Corin has never in his life said anything was not his.', 'Keep your eyes open. Take this for your trouble.'],
    reward: { xp: X(4, 0.35), gold: G(4, 2), items: [{ slot: 'gloves', rarity: 1, lvl: 4 }, { potion: 'hp_potion', qty: 2 }] } },
  strongbox: { chapter: 2, title: 'Father\'s Strongboxes', from: 'jory', to: 'jory', after: 'firstblood', level: 4, story: true,
    offer: ['My da drove the Ravenhold cart for nine years. The raiders killed him on the road in spring.', 'When the wolves came he hid the carters\' strongboxes along the road; he told me so. They are out there still, with what is left of us.', 'Open some. And his marker is at the carters\' camp, past the gate. Nobody has been to it. I cannot go.'],
    steps: [
      { type: 'chest', goal: 3, text: 'Strongboxes opened in the wilds', hint: 'Chests stand out in the wilds beyond the gate, often where the wolves den. Click one to open it.' },
      { type: 'reach', x: 47, z: 9, r: 3, place: 'Davin\'s Marker', text: 'Find his father\'s marker at the carters\' camp', hint: 'The old carters\' camp, just east of the gate, where the first wolves were.',
        lore: ['A cart wheel driven into the ground, a name burned into the rim: DAVIN. CARTER. 9 YEARS.', 'Someone has tied a strip of red cloth to the spokes. It has been out in the rain a long time.'] },
    ],
    active: 'Open the strongboxes in the wilds, and find my da\'s marker at the camp.', turnIn: ['The red cloth. That was my scarf. I tied it there the day we buried him and never went back.', 'Thank you. Keep what you found in the boxes; he would have wanted them used. Here, this was his.'],
    reward: { xp: X(4, 0.4), gold: G(4, 2), items: [{ slot: 'boots', rarity: 1, lvl: 5 }, { stone: 'wyrd', qty: 1 }] } },
  fenn: { chapter: 2, title: 'Old Fenn\'s Last Run', from: 'fenn', to: 'fenn', after: 'strongbox', level: 5,
    offer: ['My cart is still out at the carters\' camp, with everything I own on it. The wolves had my mule.', 'Walk me there. Keep them off me. I am too old to run and too stubborn to stay.'],
    steps: [{ type: 'escort', npc: 'fenn', hp: 260, path: [[36.5, 2.5], [42, 1], [48, 3], [54, 4]], text: 'Escort Old Fenn to his cart', hint: 'Stay close: Fenn only walks while you are near. If he falls, talk to him at the gate to try again.' }],
    active: 'My cart is at the camp, east of the gate.', turnIn: ['I drove the cart back in behind you, and everything on it is still there! You have an old man\'s thanks, and his best blade.'],
    reward: { xp: X(5, 0.35), gold: G(5, 2), items: [{ weapon: true, rarity: 1, lvl: 5 }, { potion: 'hp_potion', qty: 3 }] } },
  forge: { chapter: 2, title: 'Scrap and Sparks', from: 'bram', to: 'bram', after: 'firstblood', level: 5,
    offer: ['You bring back the same rubbish everyone brings back: rusted blades, split boots. Oswin can use it.', 'Have him break two pieces down for scrap. Then put the scrap on the anvil and make something of your own better.', 'He hates it when I send people. Go anyway.'],
    steps: [
      { type: 'salvage', goal: 2, text: 'Items salvaged at Oswin\'s', hint: 'Click Oswin the Smith, open the Salvage tab and break down two items you do not need. You get Iron Scrap.' },
      { type: 'forge', text: 'Forge an item at the anvil', hint: 'In Oswin\'s Forge tab, put an item on the anvil (drag it, or right-click it) and press Upgrade. It can fail: forging is a gamble.' },
    ],
    active: 'Two items for scrap, then the anvil. Oswin will grumble; ignore him.', turnIn: ['Sparks and a better blade. Or sparks and a worse one; it happens.', 'Oswin says you have the hands for it. He has never said that about me. Take these: stones from the deep places, they change what an item is.'],
    reward: { xp: X(5, 0.3), gold: G(5), items: [{ stone: 'wyrd', qty: 2 }, { potion: 'mp_potion', qty: 2 }], mats: { scrap: 40, gstone: 1 } } },
  pelts: { chapter: 2, title: 'Pelts for Hesk', from: 'hesk', to: 'hesk', after: 'firstblood', level: 5,
    offer: ['Winter is coming and the town has no leather. The wolves out there have plenty.', 'Bring me six good pelts. Not every carcass gives one worth having.'],
    steps: [{ type: 'loot', kinds: ['wolf', 'wolf_black', 'dire_wolf', 'pack_leader'], chance: 0.5, item: 'Wolf Pelt', goal: 6, text: 'Wolf Pelts gathered' }],
    active: 'Six pelts. Clean ones, if you can manage it.', turnIn: ['Good hides. These will keep some child warm. Here, I made this from the last lot.'],
    reward: { xp: X(5, 0.3), gold: G(5), items: [{ slot: 'body', rarity: 1, lvl: 5 }] } },
  stones: { chapter: 2, title: 'Stones That Bleed', from: 'orla', to: 'orla', after: 'raven', level: 6, story: true,
    offer: ['I came from the capital to count standing stones. Black ones, split open, glowing, things crawling out of them. You have seen them.', 'The garrison will not go near one. I need one broken, and I need to know what it feels like when it breaks.', 'Then take what you find to Brother Aldous. He knows old things; I only know new ones.'],
    steps: [
      { type: 'stone', goal: 1, text: 'Break a Rift Stone', hint: 'They stand out in the wilds, glowing, with a diamond on the minimap. Hit one: creatures pour out as it cracks. Break it for its treasure.' },
      { type: 'talk', npc: 'aldous', text: 'Ask Brother Aldous about the cold',
        say: ['Cold, you say? Not chill. Cold that does not leave your hand by the fire?', 'I have felt that once. A shard of the Pale King\'s crown, in a book-room in the capital, behind glass.', 'Tell your scholar to be careful what she counts.'] },
    ],
    active: 'Break a Rift Stone in the wilds, then ask Brother Aldous.', turnIn: ['The Pale King. That is a name from a nursery rhyme.', 'And yet every new stone I chart stands a little further north than the last. As if something were knocking from the other side.', 'Take these. I found them in the first stone I studied; they are wasted on a scholar.'],
    reward: { xp: X(6, 0.4), gold: G(6, 2), items: [{ slot: 'helmet', rarity: 1, lvl: 6 }, { stone: 'graft', qty: 1 }, { stone: 'wyrd', qty: 2 }] } },
  bear: { chapter: 2, title: 'The Bear in the Barley', from: 'hale', to: 'hale', after: 'fenn', level: 6,
    offer: ['Something big has come down from the hills into the southern fields. A cave bear, the farmers say, white at the muzzle.', 'Kill it before it learns where the farms are.'],
    steps: [{ type: 'kill', kinds: ['cave_bear'], goal: 1, text: 'Cave Bear slain' }],
    active: 'The southern fields, past the gate and south. The big one, alone.', turnIn: ['Dead? Then the barley gets harvested this year. Take this; you earned it.'],
    reward: { passive: 1, xp: X(6, 0.35), gold: G(6, 2), items: [{ slot: 'helmet', rarity: 1, lvl: 6 }] } },
  ninth: { chapter: 2, title: 'The Ninth Banner', from: 'aldous', to: 'aldous', after: 'stones', level: 6, story: true,
    offer: ['You fight like a soldier. I was one, once: the Ninth Banner, in the river war, twenty years ago.', 'There are graves in the southern fields I have never had the courage to visit. Would you go for me? Read the names, and bring back whatever you find there.'],
    steps: [
      { type: 'reach', x: 44, z: 28, r: 3, place: 'The Field Graves', text: 'Find the graves in the southern fields', hint: 'South-east of the gate, before the bears\' fields.',
        lore: ['Seven grave stones lean in the long grass like tired men. The names are plain: farmers, a miller, two children.', 'On the largest stone, newer than the rest, someone has carved: "Burned by the Ninth Banner, that the river lords might starve."', 'Fresh flowers lie at its foot. Someone still comes here.'] },
      { type: 'collect', spots: [[42, 26]], item: 'Ninth Banner Pin', text: 'Pick up what lies by the graves',
        lore: [['A brass pin shaped like a nine-pointed star, green with age: the Ninth Banner\'s mark.', 'It was not dropped. It was left here, carefully, under the flowers.']] },
      { type: 'talk', npc: 'hale', text: 'Ask Captain Hale about the Ninth Banner',
        say: ['Aldous? He leaves flowers there every spring. Everyone knows; nobody says.', 'He was the Ninth\'s sergeant. When they ordered the hollow burned, he did it. When it was done, he walked into the chapel and never walked out a soldier again.', 'If you are taking that pin back to him, be gentle.'] },
    ],
    active: 'The graves are in the southern fields. Then speak with Captain Hale, if you must.', turnIn: ['My pin. I left it there the year I took my vows.', 'I set the fires in the hollow. Hesk\'s family lost their mill to my torch. I have spent twenty years trying to heal what I burned.', 'Thank you for not looking away. Keep this. I have no use for a soldier\'s things.'],
    reward: { xp: X(6, 0.4), gold: G(6, 2), items: [{ slot: 'gloves', rarity: 1, lvl: 6 }, { potion: 'hp_potion', qty: 2 }] } },
  leader: { chapter: 2, title: 'The White Leader', from: 'hale', to: 'hale', after: 'bear', level: 7,
    offer: ['The wolves have a leader up in the north-east woods. White, and bigger than any I have seen.', 'Kill it, and the packs scatter.'],
    steps: [{ type: 'kill', kinds: ['pack_leader'], goal: 1, text: 'Pack Leader slain' }],
    active: 'North-east, deep in the woods. Its pack will not leave it alone.', turnIn: ['The packs are already thinner. Good work. The road beyond, though... that is another matter.'],
    reward: { xp: X(7, 0.35), gold: G(7, 2), items: [{ slot: 'gloves', rarity: 1, lvl: 7 }, { potion: 'hp_potion', qty: 3 }] } },
  deep: { chapter: 2, title: 'Into the Hollow Deep', from: 'orla', to: 'orla', after: 'stones', level: 7, story: true,
    offer: ['The strongest pulse I have measured is not in the wilds. It is under them: the cave in the northern hills the wolves come out of.', 'The trappers call it the Hollow Deep. Something old sleeps at the bottom, they say, and the stone down there has woken it.', 'Go down. Break the stone. Kill what wakes. And come home by the short road: a portal home is cheaper than a funeral.'],
    steps: [
      { type: 'reach', x: 44, z: -85, r: 4, place: 'The Hollow Deep', text: 'Find the cave in the northern hills', hint: 'Far to the north, past the woods: a den the size of a hall, with torches either side.' },
      { type: 'dungeon', ev: 'enter', dk: 'cave', text: 'Enter the Hollow Deep', hint: 'Click the cave mouth. You go in alone: the cave is yours until you leave.' },
      { type: 'stone', dk: 'cave', goal: 1, text: 'Break the Rift Stone in the deep', hint: 'One stone stands somewhere in the cave\'s chambers. The minimap shows it once you are close.' },
      { type: 'dungeon', ev: 'boss', dk: 'cave', text: 'Defeat the Hollow King', hint: 'He wakes when the last creature in the cave is dead. Keep moving: he hits like a falling roof.' },
      { type: 'tut', k: 'portal', text: 'Open a town portal home', hint: 'Press T (or the Town button on the bar) and stand still while it opens. Walk back through it to return where you were.' },
    ],
    active: 'The Hollow Deep, in the northern hills. Break the stone, kill the king, portal home.', turnIn: ['A king of the cave, woken by a stone. And the stone was cold.', 'Every one of them is cold. Every one of them is a little further north.', 'You have earned this. I took it off a dead trapper at the cave mouth; he will not miss it.'],
    reward: { passive: 1, xp: X(8, 0.6), gold: G(8, 4), items: [{ weapon: true, rarity: 2, lvl: 8 }, { stone: 'hollow', qty: 1 }, { potion: 'hp_potion', qty: 3 }] } },

  // ================================================================ Chapter III: The Deep Wilds (levels 8-13)
  road: { chapter: 3, title: 'Raiders on the Old Road', from: 'wend', to: 'wend', after: 'leader', level: 8,
    offer: ['The wolves were the easy part. Now the carts stop coming at all.', 'Raiders have dug in on the old road past the woods. Their captain takes a toll in blood. Clear eight of them.'],
    steps: [{ type: 'kill', kinds: ['bandit', 'captain'], goal: 8, text: 'Marauders slain on the old road' }],
    active: 'East past the woods, where the old road runs into the trees.', turnIn: ['Carts on the road by morning. Take this. It was meant for someone who did not come back.'],
    reward: { xp: X(8, 0.35), gold: G(8, 2), items: [{ slot: 'boots', rarity: 1, lvl: 8 }] } },
  letters: { chapter: 3, title: 'Orders in Blood', from: 'hale', to: 'hale', after: 'road', level: 9,
    offer: ['Those raiders knew which carts carried coin and which carried turnips. Someone tells them.', 'Their captains carry orders. Bring me three of their sealed letters.'],
    steps: [{ type: 'loot', kinds: ['bandit', 'captain'], chance: 0.35, item: 'Sealed Letter', goal: 3, text: 'Sealed Letters taken' }],
    active: 'Marauders on the old road carry the letters. Search the bodies.', turnIn: ['Caravan days. Escort sizes. Toll times. Whoever wrote these works in our harbour. Keep this between us.'],
    reward: { xp: X(9, 0.3), gold: G(9, 2), items: [{ slot: 'body', rarity: 1, lvl: 9 }, { potion: 'mp_potion', qty: 3 }] } },
  wil: { chapter: 3, title: 'Tamsin\'s Brother', from: 'tamsin', to: 'tamsin', after: 'road', level: 9, story: true,
    offer: ['My brother Wil scouted the old road a year ago. He never came back. The garrison says the wolves took him.', 'Wil kept a journal. Every scout does. If he fell out there, the pages will be out there too. Please. I need to know.'],
    steps: [
      { type: 'collect', spots: [[70, -6], [76, 8], [86, -14], [92, 4]], item: 'Journal Page', text: 'Find Wil\'s journal pages', hint: 'Along the old road past the woods, where the marauders camp. Each page tells part of his story.',
        lore: [
          ['"Day 3. Raiders on the old road, more than Hale thinks. Their captain wears the old army\'s colours. A deserter, then."'],
          ['"Day 5. They caught me at the ford. They did not kill me. Their leader, Brannoc, wants to know how many spears hold the gate. I told him nothing. I will keep telling him nothing."'],
          ['"Day 9. Men in pale masks came to the camp tonight. Brannoc bowed to them. They stood in the rain and did not get wet. Their breath did not steam in the cold."'],
          ['"Day 12. They are taking the strong ones north tomorrow, to dig. I will hide this page where Tamsin might find it. Tam, if you read this: do not come after me. W."'],
        ] },
    ],
    active: 'Wil\'s pages will be along the old road, past the woods.', turnIn: ['He was alive. On day twelve, he was alive.', 'Pale masks. Men whose breath does not steam. Hale\'s grandmother used to frighten us with stories like that.', 'North. He went north. Thank you. You have given me something I did not have this morning: hope.'],
    reward: { xp: X(9, 0.45), gold: G(9, 2), items: [{ slot: 'helmet', rarity: 1, lvl: 9 }] } },
  blight: { chapter: 3, title: 'Sickness in the Hollow', from: 'aldous', to: 'aldous', after: 'road', level: 9,
    offer: ['The sick coming in from the farms have grey tongues and black veins. The same as the wolves in the hollow north of the road.', 'Bring me samples from four of those wolves. I must know what this is before it reaches the wells.'],
    steps: [{ type: 'loot', kinds: ['blight_wolf'], chance: 0.5, item: 'Blight Sample', goal: 4, text: 'Blight Samples taken' }],
    active: 'The Blighted Hollow, north of the old road. Poison barely touches them.', turnIn: ['Rotroot, fed to them on purpose. Someone is poisoning the wild to drive the wolves at us. God help us.'],
    reward: { xp: X(9, 0.3), gold: G(9, 2), items: [{ slot: 'amulet', rarity: 1, lvl: 9 }, { potion: 'hp_potion', qty: 3 }] } },
  moonwort: { chapter: 3, title: 'Moonwort for the Sick', from: 'aldous', to: 'aldous', after: 'blight', level: 10,
    offer: ['There is a cure for rotroot: moonwort. It grows out in the wilds, pale and silver, where nothing else will.', 'Six stems. Quickly, if you can.'],
    steps: [{ type: 'collect', spots: MOONWORT, item: 'Moonwort', text: 'Moonwort gathered', hint: 'The pale herbs grow across the deep wilds east of the woods. Click one to pick it.' }],
    active: 'Six stems of moonwort, scattered across the wilds east of the woods.', turnIn: ['Enough for the worst of them. You may have saved a dozen lives today. Take these; I will not need them.'],
    reward: { xp: X(10, 0.3), gold: G(10, 2), items: [{ potion: 'hp_potion', qty: 5 }, { slot: 'helmet', rarity: 1, lvl: 10 }] } },
  hollowmem: { chapter: 3, title: 'What the Hollow Remembers', from: 'hesk', to: 'hesk', after: ['blight', 'ninth'], level: 10, story: true,
    offer: ['Aldous told me you know about the hollow now. About the fire.', 'I was nine. Our mill stood at the north end, by the stream. If anything is left of it, I want to know. And I want to know who is poisoning the place I was born.'],
    steps: [
      { type: 'reach', x: 90, z: -30, r: 3, place: 'The Old Mill', text: 'Find the ruins of Hesk\'s family mill', hint: 'At the north end of the Blighted Hollow.',
        lore: ['A blackened millstone half sunk in the mud, and the stumps of a wheel. Nothing else.', 'Scratched into the stone in a child\'s hand: "HESK + MARA". Below it, cut much later by a grown man: "I am sorry. A."'] },
      { type: 'collect', spots: [[78, -26], [88, -20], [84, -34]], item: 'Rotroot Sack', text: 'Find the sacks of rotroot',
        lore: [['A sack of grey roots, stamped with a crowned V. The Vael mark again.'], ['A tally is scratched on the side of this sack: one sack for every wolf den, delivered on the new moon.'], ['A raider\'s cloak lies thrown over the last sack, with a scrap of paper tucked in the hem: "Brannoc pays by the sack. C."']] },
    ],
    active: 'The old mill is at the north end of the hollow. Look for the poison too.', turnIn: ['Mara was my sister. She died the winter after the fire.', 'And Aldous carved that... twenty years, and he never told me.', 'The Vael mark on the poison sacks. Corin, then. Hale will want to know. I will not forget this, sellsword.'],
    reward: { xp: X(10, 0.45), gold: G(10, 2), items: [{ slot: 'boots', rarity: 1, lvl: 10 }, { potion: 'hp_potion', qty: 3 }] } },
  ledger: { chapter: 3, title: 'The Clerk\'s Ledger', from: 'hale', to: 'ysolde', after: ['letters', 'hollowmem', 'cargo'], level: 11, story: true,
    offer: ['The letters are in a clerk\'s hand. The crates carried the Vael mark. So did the poison.', 'Corin hides a second ledger behind the warehouse. Find it. Then put it in front of him, and then in front of Ysolde Marr: the council will want it in writing.'],
    steps: [
      { type: 'collect', spots: [[-22.8, -19.5]], item: 'Hidden Ledger', text: 'Find the hidden ledger', hint: 'Behind the warehouse by the harbour. Click it to pick it up.',
        lore: [['A slim ledger wrapped in oilcloth. Caravan days, escort sizes, toll times, each line with a sum beside it.', 'The last page: "B. — rotroot, 12 sacks, new moon. Paid."']] },
      { type: 'talk', npc: 'corin', text: 'Confront Corin Vael', say: ['Where did you... give me that. Please.', 'I owed money to men who do not forgive debts. Brannoc paid them off. All I had to do was write down caravan days.', 'I did not know about the poison. I swear I did not. Tell Hale... tell her I will stand before the council.'] },
      { type: 'talk', npc: 'wend', text: 'Tell Wend before the hearing', say: ['Corin. Thirty years I have known him. He used to bring my children sweets off the boats.', 'Say it plainly at the hearing. He owes the town that much, and so do we.'] },
    ],
    active: 'The ledger is behind the warehouse. Then Corin, then Wend. Bring it all to Ysolde Marr.', turnIn: ['The council heard it. Corin will lose the counting house and spend a year in the gaol, and he thanked us for that. I think he meant it.', 'Oren Marsh tried to tell us. You finished his letter for him.'],
    reward: { xp: X(11, 0.5), gold: G(11, 3), items: [{ weapon: true, rarity: 1, lvl: 11 }, { stone: 'seal', qty: 1 }] } },
  ridge: { chapter: 3, title: 'White Fangs', from: 'tamsin', to: 'tamsin', after: 'wil', level: 11,
    offer: ['A white pack has come down off the ridge to the south-east. The cold does not bite them.', 'They are between us and the warcamp. Thin them: six.'],
    steps: [{ type: 'kill', kinds: ['frost_wolf'], goal: 6, text: 'Frostfang Wolves slain' }],
    active: 'Frostfang Ridge, far to the south-east. Ice barely slows them; bring fire.', turnIn: ['The ridge is clear enough to cross. Thank you. Now I can do my real work.'],
    reward: { xp: X(11, 0.3), gold: G(11, 2), items: [{ slot: 'boots', rarity: 1, lvl: 11 }, { potion: 'hp_potion', qty: 3 }] } },
  stoneline: { chapter: 3, title: 'Stones Across the Wilds', from: 'orla', to: 'orla', after: ['deep', 'wil'], level: 11, story: true,
    offer: ['I have charted fourteen stones. I need more, and I need them broken: a living stone lies to my instruments.', 'Break three. Then come to the well and I will show you the line they make.'],
    steps: [
      { type: 'stone', goal: 3, text: 'Rift Stones broken', hint: 'Anywhere in the wilds. A broken stone is replaced somewhere else a few minutes later.' },
      { type: 'reach', x: -2.2, z: -2.2, r: 2.5, place: 'Orla\'s Chart', text: 'Look at Orla\'s chart by the well', hint: 'She has spread it over the well stone in the market square.',
        lore: ['Orla\'s chart is pinned flat with four stones. Every Rift Stone is a black dot, dated.', 'The dots make a line. It starts at the harbour on the night of the storm, and runs north-east, a little further every week, to Frostfang Ridge.', 'Where the line ends, someone has drawn a crown of thorns.'] },
    ],
    active: 'Break three Rift Stones, then look at the chart by the well.', turnIn: ['You see it too. Not attacks. A door, being forced open from the other side, and it ends in the ice under Frostfang.', 'I will write to the capital tonight. Take these; you will need them before I do.'],
    reward: { xp: X(11, 0.5), gold: G(11, 3), items: [{ slot: 'amulet', rarity: 1, lvl: 11 }, { stone: 'wyrd', qty: 3 }, { stone: 'graft', qty: 1 }] } },
  ridgebattle: { chapter: 3, title: 'The Battle of the Ridge', from: 'hale', to: 'hale', after: ['ridge', 'stoneline'], level: 12, story: true,
    offer: ['Tamsin told me about the pale masks. Orla Venn told me about the stones. My great-grandfather fought men like that.', 'Captain Aldric Hale held Frostfang Ridge for three days against the Pale King, a hundred years ago. There is a cairn on the ridge where he buried his dead. Go there. I want to know if the old stories are true.'],
    steps: [
      { type: 'reach', x: 112, z: 33, r: 3, place: 'Aldric Hale\'s Cairn', text: 'Find the cairn on Frostfang Ridge', hint: 'Far to the south-east, at the top of the ridge.',
        lore: ['A cairn of grey stones taller than a man, frost on its northern face even in summer.', 'A bronze plate, green with age: "Here Aldric Hale and three hundred held the ridge. Here the Pale King\'s crown was broken. He did not fall. He will not forget."'] },
      { type: 'collect', spots: [[108, 35]], item: 'Thorned Crown Shard', text: 'Search the foot of the cairn',
        lore: [['Half buried at the foot of the cairn: a shard of pale metal shaped like a thorn.', 'It is cold. Not cool: cold as ice, and it does not warm in your hand. The same cold as the Rift Stones.']] },
      { type: 'talk', npc: 'aldous', text: 'Show the shard to Brother Aldous',
        say: ['Put it down. Gently. That is from the Pale King\'s crown.', 'The old books say the crown held his oath to the North: that he would not die while the ice held. Aldric broke the crown. Not the king.', 'If his servants walk again, then the stories Hale\'s grandmother told were not stories.'] },
    ],
    active: 'The cairn is at the top of Frostfang Ridge, far to the south-east.', turnIn: ['So it was all true. The cairn, the crown, the king who would not die.', 'I will send this shard to the capital with a letter. They will laugh. I will send it anyway.'],
    reward: { passive: 1, xp: X(12, 0.5), gold: G(12, 3), items: [{ slot: 'amulet', rarity: 2, lvl: 12 }] } },
  tamsin: { chapter: 3, title: 'Eyes on the Warcamp', from: 'tamsin', to: 'tamsin', after: 'ridgebattle', level: 12,
    offer: ['Brannoc\'s camp lies far to the north-east, past the old road. I need to count his spears before Hale can plan anything.', 'Get me to the ridge above the camp alive. They shoot scouts on sight.'],
    steps: [{ type: 'escort', npc: 'tamsin', hp: 1100, path: [[36.5, -2.5], [50, -1], [62, -2], [80, -1], [92, -4], [100, -5]], text: 'Escort Tamsin to the warcamp lookout', hint: 'Stay close: Tamsin only moves while you are near. The old road is full of marauders.' }],
    active: 'Get me to the lookout above the warcamp.', turnIn: ['I counted them while you watched my back, and came home the long way. Forty, maybe fifty, two captains, and Brannoc himself in the big tent. Hale needs to hear this.'],
    reward: { xp: X(12, 0.4), gold: G(12, 2), items: [{ weapon: true, rarity: 1, lvl: 12 }, { potion: 'mp_potion', qty: 3 }] } },
  wyrd: { chapter: 3, title: 'Wyrd Work', from: 'bram', to: 'bram', after: 'forge', level: 12,
    offer: ['Those stones you carry. Wyrdstones, Graftstones. Oswin will not touch them; he says they hum.', 'Use one on something you wear and tell me what it does. Then forge twice more: you are getting soft.'],
    steps: [
      { type: 'craft', text: 'Use a crafting stone on an item', hint: 'In your bag (I), click a stone and choose Use on an item, then click the item. Or drag the stone onto it.' },
      { type: 'forge', goal: 2, text: 'Forge attempts at the anvil', hint: 'At Oswin\'s Forge tab. Salvage for more Iron Scrap if you run short.' },
    ],
    active: 'A stone on your gear, and two more goes at the anvil.', turnIn: ['It hummed? Of course it hummed. Oswin is never wrong, and I will never tell him so.', 'Here: scrap from the warcamp raids, and a stone that found its way into my apron.'],
    reward: { xp: X(12, 0.3), gold: G(12, 2), items: [{ stone: 'wyrd', qty: 3 }, { stone: 'crown', qty: 1 }], mats: { scrap: 80, gstone: 2 } } },

  // ================================================================ Chapter IV: Brannoc (levels 13-16)
  ash: { chapter: 4, title: 'The Burnt Wood', from: 'hale', to: 'hale', after: 'tamsin', level: 13,
    offer: ['The raiders are driving the ash bears out of the burnt glade toward the road. Black as coal, and fire does not take them.', 'Kill three before they reach the carts.'],
    steps: [{ type: 'kill', kinds: ['ash_bear'], goal: 3, text: 'Ashen Bears slain' }],
    active: 'The Ashen Glade, south of the old road. Fire will barely warm them.', turnIn: ['Three fewer. Brannoc will have to find another dog to set on us.'],
    reward: { xp: X(13, 0.3), gold: G(13, 2), items: [{ slot: 'gloves', rarity: 1, lvl: 13 }] } },
  iron: { chapter: 4, title: 'Raider Iron', from: 'hale', to: 'hale', after: 'tamsin', level: 13,
    offer: ['Fifty spears in that camp. We cannot match them, but we can arm ourselves with their own iron.', 'Bring me five bars of their forge iron, and give them to Bram. Oswin will not work raider iron; Bram will work anything.'],
    steps: [
      { type: 'loot', kinds: ['bandit', 'captain'], chance: 0.4, item: 'Warcamp Iron', goal: 5, text: 'Warcamp Iron taken', hint: 'Marauders anywhere can carry it; the ones at the warcamp carry the most.' },
      { type: 'talk', npc: 'bram', text: 'Bring the iron to Bram', say: ['Raider iron. Badly smelted and well hammered, like the men who made it.', 'Forty spearheads by the end of the week. Tell the captain.'] },
    ],
    active: 'The marauders carry forge iron. The warcamp is thick with them. Then Bram.', turnIn: ['Forty spearheads. Forty men who can hold the wall. You did that.'],
    reward: { xp: X(13, 0.4), gold: G(13, 2), items: [{ slot: 'body', rarity: 1, lvl: 13 }, { potion: 'hp_potion', qty: 4 }], mats: { scrap: 60 } } },
  stormhide: { chapter: 4, title: 'The Stormhide', from: 'tamsin', to: 'tamsin', after: 'tamsin', level: 14,
    offer: ['There is an old bear in the den past the warcamp. Lightning struck it once and it lived. The raiders leave it alone.', 'If you want to prove something before Brannoc, there it is.'],
    steps: [{ type: 'kill', kinds: ['storm_bear'], goal: 1, text: 'Stormhide Bear slain' }],
    active: 'The Old Den, far to the east. Lightning will barely sting it.', turnIn: ['You killed the Stormhide. The raiders will be telling that one by their fires tonight.'],
    reward: { xp: X(14, 0.35), gold: G(14, 2), items: [{ slot: 'helmet', rarity: 2, lvl: 14 }] } },
  wilfate: { chapter: 4, title: 'Wil\'s Last Letter', from: 'tamsin', to: 'tamsin', after: ['tamsin', 'wil'], level: 14, story: true,
    offer: ['From the lookout I saw a cage at the far end of the warcamp. Wil\'s cage, I think.', 'If he left anything there, I want it. Please. I cannot get past the captains alone.'],
    steps: [
      { type: 'collect', spots: [[122, -28]], item: 'Wil\'s Letter', text: 'Search the cage at the warcamp', hint: 'At the far end of the warcamp, in the north-east. Brannoc\'s captains guard it.',
        lore: [['Pushed between the bars of an empty cage, folded small:', '"Tam. They take us north at dawn, to dig in the ice for the Pale King. There are hundreds of us. Do not come. Live. Watch the north road for me. W."']] },
    ],
    active: 'The cage is at the far end of the warcamp.', turnIn: ['"Watch the north road." He always gave orders, even as a boy.', 'Hundreds of them, digging in the ice. For what? For whom?', 'When this is over, I am going north. Not today. But I am going.'],
    reward: { xp: X(14, 0.45), gold: G(14, 2), items: [{ weapon: true, rarity: 2, lvl: 14 }] } },
  carts: { chapter: 4, title: 'The Stolen Carts', from: 'jory', to: 'jory', after: ['strongbox', 'tamsin'], level: 15, story: true,
    offer: ['Tamsin says the raiders keep their loot in iron-bound chests in their camps. Our loot. The carters\' goods.', 'Da kept a tally of every load. If it is in one of those chests, it says who stopped his cart.', 'Open them. Please. I just want the name.'],
    steps: [
      { type: 'chest', goal: 2, kind: 'iron', text: 'Iron-bound war chests opened', hint: 'The raiders keep iron-bound chests in their camps: along the old road and in the warcamp, far to the north-east. They are well guarded.' },
      { type: 'reach', x: 47, z: 9, r: 3, place: 'Davin\'s Marker', text: 'Bring the tally to Davin\'s marker', hint: 'The carters\' camp east of the gate.',
        lore: ['You lay Davin\'s tally on the wheel. The last line is in another hand: "Cart stopped, carter dead. Paid to Corran, captain, 4 silver."', 'Corran. The name means nothing to you. It will mean something to Jory.'] },
    ],
    active: 'Open the raiders\' iron-bound chests; bring Da\'s tally to his marker.', turnIn: ['Corran. One of Brannoc\'s captains. Four silver for my da.', 'I wanted to feel something when I heard the name. I only feel tired.', 'Keep this. It was in the box with his tally. I do not want anything from that camp.'],
    reward: { xp: X(15, 0.5), gold: G(15, 3), items: [{ slot: 'belt', rarity: 2, lvl: 15 }, { potion: 'hp_potion', qty: 3 }] } },
  brannoc: { chapter: 4, title: 'Brannoc\'s End', from: 'hale', to: 'wend', after: ['iron', 'ash', 'wilfate'], level: 16, story: true,
    offer: ['It ends with Brannoc. He holds the warcamp in the far north-east, and every raider on the road answers to him.', 'The garrison cannot go. You can. Kill the warlord, search his tent, then bring the news to Wend; he hired you, he should hear it first.'],
    steps: [
      { type: 'kill', kinds: ['warlord'], goal: 1, text: 'Warlord Brannoc slain', hint: 'In the warcamp, far to the north-east, where the smoke rises. He has captains, and the cold does not touch him.' },
      { type: 'collect', spots: [[126, -16]], item: 'Pale-Sealed Letter', text: 'Search Brannoc\'s tent', hint: 'Beside where the warlord stood.',
        lore: [['A letter under Brannoc\'s bedroll, sealed in pale wax: a crown of thorns.', '"The road is yours to keep, warlord, while the stones open. When the last stone opens, the ice will not need roads."']] },
    ],
    active: 'The warcamp, far to the north-east. Kill Brannoc, search his tent, then Wend.', turnIn: ['It is done, then. They are already singing about it at the Raven. Take this, and drink something.', 'And that letter... that is not a warlord\'s seal.'],
    reward: { xp: X(16, 0.6), gold: G(16, 4), items: [{ weapon: true, rarity: 2, lvl: 16 }, { potion: 'hp_potion', qty: 4 }] } },
  smoke: { chapter: 4, title: 'Smoke Clears', from: 'wend', to: 'wend', after: 'brannoc', level: 16, story: true,
    offer: ['The seal is pale wax, a crown of thorns. Not his.', 'Show it to Brother Aldous; he knows old seals. Then Orla Venn, and Captain Hale. Then come back to me.'],
    steps: [
      { type: 'talk', npc: 'aldous', text: 'Show the letter to Brother Aldous', say: ['The thorned crown... the Pale King\'s seal. I had hoped never to see it outside a book.', 'Brannoc was not the war. He was its first step. Whoever sent him is still in the north.'] },
      { type: 'talk', npc: 'orla', text: 'Show the letter to Orla Venn', say: ['"When the last stone opens." Then the stones are his. Every one.', 'My chart ends in the glacier under Frostfang. That is where the last stone is. That is where the door is.'] },
      { type: 'talk', npc: 'hale', text: 'Report to Captain Hale', say: ['The Pale King. Then we have bought ourselves a season, not a peace.', 'I will write to the capital. They will not believe me. They never do.'] },
    ],
    active: 'Brother Aldous, Orla Venn, then Captain Hale. Then come back to me.', turnIn: ['A season, then. We will use it. Ravenhold is yours as much as anyone\'s now.', 'This is the end of one story, not the last.'],
    reward: { xp: X(16, 0.4), gold: G(16, 4), items: [{ slot: 'amulet', rarity: 2, lvl: 16 }, { potion: 'hp_potion', qty: 5 }] } },

  // ================================================================ Chapter V: The Frozen Host (levels 17-19)
  fireice: { chapter: 5, title: 'Fire Against the Ice', from: 'orla', to: 'orla', after: 'smoke', level: 17, story: true,
    offer: ['If we are going into the ice, we go in ready. The stones around Frostfang feed whatever is inside: break two.', 'Thin the white wolves on the ridge, too; they are its sentries.', 'And have Bram put fire in your weapon. He says he can. He says a lot of things.'],
    steps: [
      { type: 'stone', goal: 2, text: 'Rift Stones broken', hint: 'Anywhere in the wilds; the ones nearest the ridge are the ones that matter, but any will weaken it.' },
      { type: 'kill', kinds: ['frost_wolf'], goal: 8, text: 'Frostfang Wolves slain' },
      { type: 'forge', text: 'Have your weapon fire-forged at the anvil', hint: 'Bram works Oswin\'s anvil for this: open Oswin\'s Forge tab and forge your weapon.' },
    ],
    active: 'Two stones, eight white wolves, and Bram\'s fire in your weapon.', turnIn: ['Two fewer doors. The ridge is quieter than I have ever measured it.', 'Captain Hale is waiting for you. So, I think, is the ice.'],
    reward: { xp: X(17, 0.5), gold: G(17, 3), items: [{ slot: 'gloves', rarity: 2, lvl: 17 }, { stone: 'seal', qty: 1 }], mats: { scrap: 100, gstone: 3 } } },
  glacier: { chapter: 5, title: 'The Frozen Host', from: 'hale', to: 'hale', after: 'fireice', level: 18, story: true,
    offer: ['The scouts on the ridge saw lights inside the glacier under Frostfang. Pale lights, and men in pale masks going in, and not coming out.',
      'Wil wrote that they took the prisoners north to dig in the ice. Orla says the last stone is there. I think we know now what they were digging.',
      'Something is gathering in there for the Pale King. My great-grandfather broke his crown on that ridge. Go in and break whatever they are making.'],
    steps: [
      { type: 'dungeon', ev: 'enter', text: 'Enter Frostfang Glacier', hint: 'The ice cave in the side of Frostfang Ridge, at the east edge of the wilds.' },
      { type: 'dungeon', ev: 'icewall', text: 'Melt the Ice Wall', hint: 'Light the three braziers on the Frozen Lake: press F beside one, or hit it with a fire skill.' },
      { type: 'dungeon', ev: 'rune', goal: 3, text: 'Frost Runes taken', hint: 'One from each guardian: the Crystal Matron (north), the Bridge Warden (east, over the crevasse), the Pale Herald (the shrine, south).' },
      { type: 'dungeon', ev: 'boss', text: 'Defeat the Glacial Colossus', hint: 'Three Frost Runes break the Colossus Seal. Lead him past his burning braziers to melt his ice armour.' },
    ],
    active: 'Frostfang Glacier, in the ice cave on the ridge. Melt the wall, take the guardians\' runes, break the Colossus.', turnIn: ['A colossus of ice, raised for the Pale King. And you broke it, as Aldric broke his crown.',
      'If he is building an army in the ice, he is closer than any of us wanted. The capital will have to listen now. Take this; you have earned more than I can pay.'],
    reward: { passive: 1, xp: X(18, 0.7), gold: G(18, 5), items: [{ weapon: true, rarity: 2, lvl: 18 }, { slot: 'amulet', rarity: 2, lvl: 18 }, { potion: 'hp_potion', qty: 5 }] } },
  epilogue: { chapter: 5, title: 'The Raven Returns', from: 'wend', to: 'wend', after: 'glacier', level: 19, story: true,
    offer: ['They say you came out of the ice with frost in your hair. Tell the people who sent you in. They have earned that much.', 'Then come to the end of the pier with me. I want to show you something.'],
    steps: [
      { type: 'talk', npc: 'aldous', text: 'Tell Brother Aldous', say: ['Broken. The colossus is broken.', 'Twenty years I have prayed to undo one fire. Perhaps this is what it looks like when it is undone: someone else walking into the cold so the town does not have to.'] },
      { type: 'talk', npc: 'hesk', text: 'Tell Hesk', say: ['Mara would have liked you. She liked anyone who did the hard thing and did not talk about it.', 'There is a pelt in the back with your name on it. Do not argue.'] },
      { type: 'talk', npc: 'tamsin', text: 'Tell Tamsin', say: ['No sign of Wil in the ice? Then he is further north still. Alive, maybe.', 'I leave at the thaw. Watch the north road for me, the way he asked me to.'] },
      { type: 'reach', x: -44, z: 7.5, r: 2.5, place: 'The End of the Pier', text: 'Meet Wend at the end of the pier', hint: 'West of the harbourmaster, out over the water.',
        lore: ['The bell under the water rings once, clear as it has ever been.', 'Above the harbour a raven circles the old bell tower, crying, then turns inland and flies over the town.', 'Wend does not say anything. He does not need to.'] },
    ],
    active: 'Aldous, Hesk and Tamsin, then the end of the pier.', turnIn: ['My father said the raven comes back when the town is in danger. He never said what it means when it flies over us and lands.', 'I think it means we are still here. Thank you, sellsword. Ravenhold is your home now.'],
    reward: { xp: X(19, 0.5), gold: G(19, 6), items: [{ slot: 'body', rarity: 2, lvl: 19 }, { stone: 'crown', qty: 1 }, { potion: 'hp_potion', qty: 5 }] } },
};
export const ACT1 = Object.keys(QUESTS);

// ---------------------------------------------------------------- availability (shared by server and client)
// state of a quest for a player: 'done', 'ready' (all steps done, hand in), 'active', 'offer' (can be taken), or 'locked'
export function questState(p, id) {
  const Q = QUESTS[id], st = p.qstate?.[id];
  if (p.quests?.[id]) return 'done';
  if (st) return st.s >= Q.steps.length ? 'ready' : 'active';
  if ([].concat(Q.after || []).some(q => !p.quests?.[q]) || (p.level || 1) < Q.level) return 'locked';
  return 'offer';
}
export const stepOf = (p, id) => QUESTS[id].steps[p.qstate?.[id]?.s ?? 0];
export const stepGoal = step => step.type === 'collect' ? step.spots.length : step.goal || 1;
// your house (18 Nov 2026): yours once "A Roof Over Your Head" is under way (Ysolde gives you the key), or for characters
// from before the rebuild (flags.home, set when their save is caught up)
export const hasHome = p => !!(p.flags?.home || p.quests?.roof || p.qstate?.roof);
// what a quest NPC has for you right now, most important first
export function npcQuests(p, npc) {
  const out = [];
  for (const id of ACT1) {
    const Q = QUESTS[id], s = questState(p, id);
    if (s === 'ready' && Q.to === npc) out.push({ id, kind: 'turnin' });
    else if (s === 'active' && stepOf(p, id).type === 'talk' && stepOf(p, id).npc === npc) out.push({ id, kind: 'talk' });
    else if (s === 'offer' && !Q.auto && Q.from === npc) out.push({ id, kind: 'offer' });
    else if (s === 'active' && Q.from === npc) out.push({ id, kind: 'active' });
  }
  const order = { turnin: 0, talk: 1, offer: 2, active: 3 };
  return out.sort((a, b) => order[a.kind] - order[b.kind]);
}

// a quest's item reward for this player, rolled from a seed (player, quest, reward, item level, base) so the
// reward shown in the dialogue and journal is exactly the item the server hands over (shared/sim.js completeQuest)
export function questRewardItem(p, questId, index) {
  const r = QUESTS[questId].reward.items[index];
  if (r.potion) return genPotion(r.potion, r.qty);
  if (r.stone) return genStone(r.stone, r.qty || 1);
  // armour comes in the player's class's own kind (14 Nov 2026: since armour was split by class, an archer was handed the
  // warrior's Iron Cap for "Put on the Leather Cap", which they can't wear, and Act 1 stopped there)
  const own = p.equip?.weapon?.base, base = r.weapon ? (BASES[own]?.cls === p.cls ? own : p.cls === 'archer' ? 'bow' : 'sword1')
    : p.cls === 'archer' && BASES['a_' + r.slot] ? 'a_' + r.slot : r.slot;
  // never above the quest's level (or yours, if you are higher), so you can wear what you are given; never Legendary
  const lvl = Math.min(r.lvl ?? p.level ?? 1, Math.max(QUESTS[questId].level, p.level ?? 1));
  return withSeed(seedOf(`${p.name}|${questId}|${index}|${lvl}|${base}`), () => genItem(lvl, { rarity: Math.min(2, r.rarity | 0), base }));
}

// passive points from boss quests (the v4 tree, 10 Dec 2026): one for each done whose reward has `passive`
export const questPassivePts = done => Object.entries(QUESTS).reduce((n, [id, Q]) => n + (done?.[id] && Q.reward?.passive ? Q.reward.passive : 0), 0);
