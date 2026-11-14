// Act 1, "Smoke over Ravenhold" (levels 1-15): the story, its people and its quests.
// Shared by the server (which tracks progress and pays rewards; see Sim.qEvent) and the client
// (dialogue, quest tracker, collectibles). The quest list page is generated from this file
// (npm run quests:page).
//
// A quest is offered by `from` (a quest NPC) once `after` (one quest or a list) is done and you are at least `level`;
// `auto` quests start by themselves instead. Its `steps` are done in order; when the last is done
// you hand it in to `to` (or it completes by itself when there is no `to`).
//
// Step types:   kill    {kinds, goal}            kill creatures of these kinds
//               loot    {kinds, chance, item, goal}  creatures of these kinds may drop a quest item
//               collect {spots, item, lore}      pick up items lying at these spots (goal = number of spots; lore[i]: what item i reveals)
//               reach   {x, z, r, place, lore}  go to a place (lore: what you find there, shown on arrival)
//               talk    {npc, say}               speak with someone (say: what they tell you)
//               escort  {npc, path, hp}          walk someone safely along a path; they must not die
//               dungeon {ev, dk?, goal?}         something done in a dungeon copy (Frostfang Glacier): ev 'enter', 'icewall',
//                                                'rune' (goal: how many), 'boss'; dk: which dungeon (default 'glacier')
//               equip / learn / bind / cast / potion / passive   tutorial actions (goal = how many)
// `text` is the tracker line; `hint` (tutorial steps) says how to do it.
//
// Rewards: xp, gold, and items: {slot, rarity, lvl?} (an item for that slot), {weapon: true, ...}
// (a weapon for your class) or {potion, qty}. Every quest pays gold and at least one item.
import { BASES, genItem, genPotion, withSeed, seedOf } from './items.js';

export const QUEST_NPCS = {
  wend: { name: 'Harbourmaster Wend', look: 'harbour', x: -31, z: -4.3, rot: Math.PI / 4, idle: 'Ships still come in. Fewer go out. Mind yourself out there.' },
  hale: { name: 'Captain Edda Hale', look: 'guard', x: 28.5, z: -4.6, rot: -Math.PI / 2, idle: 'Forty spears to hold a wall built for four hundred. Speak quickly.' },
  aldous: { name: 'Brother Aldous', look: 'noble', x: 5.5, z: -12.5, rot: 0, idle: 'The sick do not stop coming. Neither, it seems, do I.' },
  hesk: { name: 'Hesk the Tanner', look: 'smith', x: -12, z: 17.5, rot: Math.PI, idle: 'Hides, leather, glue. Mind the smell; I stopped noticing years ago.' },
  fenn: { name: 'Old Fenn', look: 'sailor', x: 36.5, z: 2.5, rot: -Math.PI / 2, idle: 'Forty years on that road. The road never bit me before.' },
  tamsin: { name: 'Tamsin Reed', look: 'woman', x: 36.5, z: -2.5, rot: -Math.PI / 2, idle: 'I scout for the garrison. Mostly I count how many of them there are.' },
  corin: { name: 'Corin Vael', look: 'merchant', x: -26, z: -10, rot: Math.PI, idle: 'Manifests, tolls, tariffs. Somebody has to keep the numbers.' },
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
];

export const CHAPTERS = { 1: 'Landfall', 2: 'The Carters\' Road', 3: 'The Deep Wilds', 4: 'Brannoc', 5: 'The Frozen Host' };

export const QUESTS = {
  // ---------------------------------------------------------------- Chapter I: Landfall (the tutorial)
  landfall: { chapter: 1, title: 'Landfall', auto: true, level: 1,
    steps: [
      { type: 'reach', x: -29, z: -3, r: 3.5, text: 'Walk to the harbourmaster on the quay', hint: 'Left-click the ground to walk there; hold the button to keep walking. The gold beam marks him.' },
      { type: 'talk', npc: 'wend', text: 'Speak with Harbourmaster Wend', hint: 'Left-click a person to talk to them.',
        say: ['Another sword off the last ship. Good. We are short of those.', 'Ravenhold is cut off: wolves at the gate, raiders on the old road, and a garrison too thin to leave the walls.', 'You will want armour before you want work. Take this cap, and put it on.'] },
    ],
    reward: { xp: 30, gold: 10, items: [{ slot: 'helmet', rarity: 0, lvl: 1 }, { potion: 'hp_potion', qty: 2 }] } },
  kit: { chapter: 1, title: 'Dressed for the Road', from: 'wend', to: 'hale', after: 'landfall', level: 1,
    offer: ['A cap is a start. Wear it, then go and see Captain Hale at the east gate. She has work, and fewer people every week to do it.'],
    steps: [
      { type: 'equip', text: 'Put on the Leather Cap', hint: 'Press I to open your bag. Right-click the cap, or drag it onto the helmet slot.' },
      { type: 'reach', x: 31, z: -3.5, r: 4, text: 'Go to the east gate', hint: 'The gate is at the far end of the main street. The minimap (top right) shows the way; press M for the full map.' },
    ],
    turnIn: ['Wend sent you? Then you can walk and you can listen. That is more than most.'], active: 'The east gate. Captain Hale. Do not keep her waiting.',
    reward: { xp: 40, gold: 15, items: [{ slot: 'gloves', rarity: 0, lvl: 1 }, { potion: 'hp_potion', qty: 1 }] } },
  firstblood: { chapter: 1, title: 'Howls Beyond the Gate', from: 'hale', to: 'hale', after: 'kit', level: 1,
    offer: ['A wolf pack has taken the old carters\' camp just past this gate. They have killed two drovers this month.', 'Kill ten of them. Grey, black, the big brute that leads them; I do not care which.'],
    steps: [{ type: 'kill', kinds: ['wolf', 'wolf_black', 'dire_wolf'], goal: 10, text: 'Wolves slain', hint: 'Left-click a wolf to attack. Right-click uses your first skill. Press Q to drink a healing potion, Space to roll away.' }],
    active: 'Out of the gate and east. You will hear them before you see them.', turnIn: ['Ten. The drovers will drink to you tonight, and so will I.'],
    reward: { xp: 130, gold: 60, items: [{ weapon: true, rarity: 0, lvl: 3 }, { potion: 'hp_potion', qty: 3 }] } },
  firstskill: { chapter: 1, title: 'A Point to Spend', auto: true, after: 'landfall', level: 2,
    steps: [
      { type: 'learn', text: 'Learn or improve a skill', hint: 'Every level gives a skill point. Press K. Archers: open the Skill Tree tab and pick a level-2 skill. Warriors: press Upgrade on a skill.' },
      { type: 'bind', text: 'Drag a skill onto your hotbar', hint: 'In the Skills tab (K), drag a skill\'s icon onto a slot at the bottom: try moving your new skill to slot 2.' },
      { type: 'cast', goal: 3, text: 'Use your skills in a fight', hint: 'Point at an enemy and press the skill\'s key (1-4), or right-click for the RMB slot.' },
    ],
    reward: { xp: 60, gold: 25, items: [{ slot: 'boots', rarity: 0, lvl: 2 }, { potion: 'mp_potion', qty: 3 }] } },
  passive: { chapter: 1, title: 'Lessons of the Road', auto: true, after: 'firstskill', level: 3,
    steps: [{ type: 'passive', text: 'Spend a passive point', hint: 'Press P to open the passive tree. Click a glowing node next to the centre. Every level gives one point.' }],
    reward: { xp: 80, gold: 20, items: [{ slot: 'amulet', rarity: 0, lvl: 3 }] } },

  raven: { chapter: 1, title: 'The Drowned Raven', from: 'wend', to: 'wend', after: 'firstblood', level: 2, story: true,
    offer: ['You have seen the raven on our banners. Do you know why it is there? Most do not, these days.', 'Go and read the old stone by the well in the square. Then ask Brother Aldous; he tells it better than I do.'],
    steps: [
      { type: 'reach', x: -2.2, z: -2.2, r: 2, place: 'The Well Stone', text: 'Read the old stone by the well', hint: 'The stone is on the far side of the well in the market square.',
        lore: ['Carved into the well stone, worn almost smooth: "Here the water stopped. Here we began again. Follow the raven."', 'Below it run three hundred notches, one for every year since the Drowning.'] },
      { type: 'talk', npc: 'aldous', text: 'Ask Brother Aldous about the raven',
        say: ['Before Ravenhold there was Corvanne, a great port down where the harbour is now. Then came the Drowning: one night, one tide, and the sea took the whole city.', 'A raven circled the bell tower, crying, and flew inland. The fishermen who followed it lived. They built this town on the hill above their drowned homes.', 'Go to the end of the pier and listen. They say you can still hear the old bell.'] },
      { type: 'reach', x: -44, z: 7.5, r: 2.5, place: 'The End of the Pier', text: 'Listen at the end of the pier', hint: 'The pier runs out from the quay, west of the harbourmaster.',
        lore: ['The water is still. For a long moment there is only the gulls.', 'Then, far below, so faint you could be imagining it: a bell. Once. Twice.', 'The sea has kept Corvanne for three hundred years. It has not forgotten it.'] },
    ],
    active: 'The stone by the well first, then Brother Aldous, then the end of the pier.', turnIn: ['You heard it? Most say it is the wind in the moorings. I have heard it every night for forty years.', 'My father said the raven comes back when the town is in danger. I have been watching the sky.'],
    reward: { xp: 110, gold: 40, items: [{ slot: 'amulet', rarity: 1, lvl: 3 }] } },
  // ---------------------------------------------------------------- Chapter II: The Carters' Road
  pelts: { chapter: 2, title: 'Pelts for Hesk', from: 'hesk', to: 'hesk', after: 'firstblood', level: 2,
    offer: ['Winter is coming and the town has no leather. The wolves out there have plenty.', 'Bring me six good pelts. Not every carcass gives one worth having.'],
    steps: [{ type: 'loot', kinds: ['wolf', 'wolf_black', 'dire_wolf', 'pack_leader'], chance: 0.5, item: 'Wolf Pelt', goal: 6, text: 'Wolf Pelts gathered' }],
    active: 'Six pelts. Clean ones, if you can manage it.', turnIn: ['Good hides. These will keep some child warm. Here, I made this from the last lot.'],
    reward: { xp: 150, gold: 50, items: [{ slot: 'body', rarity: 1, lvl: 4 }] } },
  cargo: { chapter: 2, title: 'The Drowned Cargo', from: 'wend', to: 'wend', after: 'firstblood', level: 3,
    offer: ['The storm that brought you in took half your ship\'s cargo with it. Crates have been washing up all over town.', 'Find five of them before the "salvagers" do. They carry a mark: a crowned V.'],
    steps: [{ type: 'collect', spots: CRATES, item: 'Salvaged Crate', text: 'Crates recovered', hint: 'The crates glow faintly. Click one to walk over and pick it up.' }],
    active: 'Five crates with the crowned V. Try the quay, the back streets, and the square.', turnIn: ['All five. And every one of them marked for the Vael counting house... odd. Corin Vael keeps our books. Never mind. Take this for your trouble.'],
    reward: { xp: 170, gold: 70, items: [{ slot: 'amulet', rarity: 1, lvl: 4 }, { potion: 'hp_potion', qty: 2 }] } },
  fenn: { chapter: 2, title: 'Old Fenn\'s Last Run', from: 'fenn', to: 'fenn', after: 'firstblood', level: 4,
    offer: ['My cart is still out at the carters\' camp, with everything I own on it. The wolves had my mule.', 'Walk me there. Keep them off me. I am too old to run and too stubborn to stay.'],
    steps: [{ type: 'escort', npc: 'fenn', hp: 260, path: [[36.5, 2.5], [42, 1], [48, 3], [54, 4]], text: 'Escort Old Fenn to his cart', hint: 'Stay close: Fenn only walks while you are near. If he falls, talk to him at the gate to try again.' }],
    active: 'My cart is at the camp, east of the gate.', turnIn: ['I drove the cart back in behind you, and everything on it is still there! You have an old man\'s thanks, and his best blade.'],
    reward: { xp: 210, gold: 80, items: [{ weapon: true, rarity: 1, lvl: 5 }, { potion: 'hp_potion', qty: 3 }] } },
  bear: { chapter: 2, title: 'The Bear in the Barley', from: 'hale', to: 'hale', after: 'firstblood', level: 5,
    offer: ['Something big has come down from the hills into the southern fields. A cave bear, the farmers say, white at the muzzle.', 'Kill it before it learns where the farms are.'],
    steps: [{ type: 'kill', kinds: ['cave_bear'], goal: 1, text: 'Cave Bear slain' }],
    active: 'The southern fields, past the gate and south. The big one, alone.', turnIn: ['Dead? Then the barley gets harvested this year. Take this; you earned it.'],
    reward: { xp: 300, gold: 120, items: [{ slot: 'helmet', rarity: 1, lvl: 6 }] } },
  leader: { chapter: 2, title: 'The White Leader', from: 'hale', to: 'hale', after: 'bear', level: 6,
    offer: ['The wolves have a leader up in the north-east woods. White, and bigger than any I have seen.', 'Kill it, and the packs scatter.'],
    steps: [{ type: 'kill', kinds: ['pack_leader'], goal: 1, text: 'Pack Leader slain' }],
    active: 'North-east, deep in the woods. Its pack will not leave it alone.', turnIn: ['The packs are already thinner. Good work. The road beyond, though... that is another matter.'],
    reward: { xp: 350, gold: 150, items: [{ slot: 'gloves', rarity: 1, lvl: 7 }, { potion: 'hp_potion', qty: 3 }] } },

  ninth: { chapter: 2, title: 'The Ninth Banner', from: 'aldous', to: 'aldous', after: 'raven', level: 5, story: true,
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
    reward: { xp: 260, gold: 90, items: [{ slot: 'gloves', rarity: 1, lvl: 5 }, { potion: 'hp_potion', qty: 2 }] } },
  // ---------------------------------------------------------------- Chapter III: The Deep Wilds
  road: { chapter: 3, title: 'Raiders on the Old Road', from: 'wend', to: 'wend', after: 'leader', level: 7,
    offer: ['The wolves were the easy part. Now the carts stop coming at all.', 'Raiders have dug in on the old road past the woods. Their captain takes a toll in blood. Clear six of them.'],
    steps: [{ type: 'kill', kinds: ['bandit', 'captain'], goal: 6, text: 'Marauders slain on the old road' }],
    active: 'East past the woods, where the old road runs into the trees.', turnIn: ['Carts on the road by morning. Take this. It was meant for someone who did not come back.'],
    reward: { xp: 450, gold: 200, items: [{ slot: 'boots', rarity: 1, lvl: 7 }] } },
  letters: { chapter: 3, title: 'Orders in Blood', from: 'hale', to: 'hale', after: 'road', level: 7,
    offer: ['Those raiders knew which carts carried coin and which carried turnips. Someone tells them.', 'Their captains carry orders. Bring me three of their sealed letters.'],
    steps: [{ type: 'loot', kinds: ['bandit', 'captain'], chance: 0.35, item: 'Sealed Letter', goal: 3, text: 'Sealed Letters taken' }],
    active: 'Marauders on the old road carry the letters. Search the bodies.', turnIn: ['Caravan days. Escort sizes. Toll times. Whoever wrote these works in our harbour. Keep this between us.'],
    reward: { xp: 500, gold: 220, items: [{ slot: 'body', rarity: 1, lvl: 8 }, { potion: 'mp_potion', qty: 3 }] } },
  wil: { chapter: 3, title: 'Tamsin\'s Brother', from: 'tamsin', to: 'tamsin', after: 'road', level: 7, story: true,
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
    reward: { xp: 480, gold: 200, items: [{ slot: 'helmet', rarity: 1, lvl: 8 }] } },
  blight: { chapter: 3, title: 'Sickness in the Hollow', from: 'aldous', to: 'aldous', after: 'road', level: 8,
    offer: ['The sick coming in from the farms have grey tongues and black veins. The same as the wolves in the hollow north of the road.', 'Bring me samples from four of those wolves. I must know what this is before it reaches the wells.'],
    steps: [{ type: 'loot', kinds: ['blight_wolf'], chance: 0.5, item: 'Blight Sample', goal: 4, text: 'Blight Samples taken' }],
    active: 'The Blighted Hollow, north of the old road. Poison barely touches them.', turnIn: ['Rotroot, fed to them on purpose. Someone is poisoning the wild to drive the wolves at us. God help us.'],
    reward: { xp: 580, gold: 240, items: [{ slot: 'amulet', rarity: 1, lvl: 9 }, { potion: 'hp_potion', qty: 3 }] } },
  moonwort: { chapter: 3, title: 'Moonwort for the Sick', from: 'aldous', to: 'aldous', after: 'blight', level: 9,
    offer: ['There is a cure for rotroot: moonwort. It grows out in the wilds, pale and silver, where nothing else will.', 'Six stems. Quickly, if you can.'],
    steps: [{ type: 'collect', spots: MOONWORT, item: 'Moonwort', text: 'Moonwort gathered', hint: 'The pale herbs grow across the deep wilds east of the woods. Click one to pick it.' }],
    active: 'Six stems of moonwort, scattered across the wilds east of the woods.', turnIn: ['Enough for the worst of them. You may have saved a dozen lives today. Take these; I will not need them.'],
    reward: { xp: 650, gold: 260, items: [{ potion: 'hp_potion', qty: 5 }, { slot: 'helmet', rarity: 1, lvl: 10 }] } },
  hollowmem: { chapter: 3, title: 'What the Hollow Remembers', from: 'hesk', to: 'hesk', after: ['blight', 'ninth'], level: 9, story: true,
    offer: ['Aldous told me you know about the hollow now. About the fire.', 'I was nine. Our mill stood at the north end, by the stream. If anything is left of it, I want to know. And I want to know who is poisoning the place I was born.'],
    steps: [
      { type: 'reach', x: 90, z: -30, r: 3, place: 'The Old Mill', text: 'Find the ruins of Hesk\'s family mill', hint: 'At the north end of the Blighted Hollow.',
        lore: ['A blackened millstone half sunk in the mud, and the stumps of a wheel. Nothing else.', 'Scratched into the stone in a child\'s hand: "HESK + MARA". Below it, cut much later by a grown man: "I am sorry. A."'] },
      { type: 'collect', spots: [[78, -26], [88, -20], [84, -34]], item: 'Rotroot Sack', text: 'Find the sacks of rotroot',
        lore: [['A sack of grey roots, stamped with a crowned V. The Vael mark again.'], ['A tally is scratched on the side of this sack: one sack for every wolf den, delivered on the new moon.'], ['A raider\'s cloak lies thrown over the last sack, with a scrap of paper tucked in the hem: "Brannoc pays by the sack. C."']] },
    ],
    active: 'The old mill is at the north end of the hollow. Look for the poison too.', turnIn: ['Mara was my sister. She died the winter after the fire.', 'And Aldous carved that... twenty years, and he never told me.', 'The Vael mark on the poison sacks. Corin, then. Hale will want to know. I will not forget this, sellsword.'],
    reward: { xp: 620, gold: 230, items: [{ slot: 'boots', rarity: 1, lvl: 10 }, { potion: 'hp_potion', qty: 3 }] } },
  ledger: { chapter: 3, title: 'The Clerk\'s Ledger', from: 'hale', to: 'hale', after: 'letters', level: 10,
    offer: ['The letters are in a clerk\'s hand, and the crates you found carried the Vael mark. Corin Vael keeps the harbour books.', 'He hides a second ledger in the warehouse yard. Find it, then ask him about it. Carefully.'],
    steps: [
      { type: 'collect', spots: [[-22.8, -19.5]], item: 'Hidden Ledger', text: 'Find the hidden ledger', hint: 'Behind the warehouse by the harbour. Click it to pick it up.' },
      { type: 'talk', npc: 'corin', text: 'Confront Corin Vael', say: ['Where did you... give me that. Please.', 'I owed money to men who do not forgive debts. Brannoc paid them off. All I had to do was write down caravan days.', 'I did not know about the poison. I swear I did not. Tell Hale... tell her I will stand before the council.'] },
    ],
    active: 'The ledger is behind the warehouse. Then speak with Corin, by the counting house.', turnIn: ['So it was Corin. The council will deal with him. You have done this town a service it will not easily repay.'],
    reward: { xp: 720, gold: 300, items: [{ weapon: true, rarity: 1, lvl: 10 }] } },
  ridge: { chapter: 3, title: 'White Fangs', from: 'tamsin', to: 'tamsin', after: 'blight', level: 10,
    offer: ['A white pack has come down off the ridge to the south-east. The cold does not bite them.', 'They are between us and the warcamp. Thin them: five.'],
    steps: [{ type: 'kill', kinds: ['frost_wolf'], goal: 5, text: 'Frostfang Wolves slain' }],
    active: 'Frostfang Ridge, far to the south-east. Ice barely slows them; bring fire.', turnIn: ['The ridge is clear enough to cross. Thank you. Now I can do my real work.'],
    reward: { xp: 750, gold: 280, items: [{ slot: 'boots', rarity: 1, lvl: 10 }, { potion: 'hp_potion', qty: 3 }] } },
  ridgebattle: { chapter: 3, title: 'The Battle of the Ridge', from: 'hale', to: 'hale', after: ['ridge', 'wil'], level: 10, story: true,
    offer: ['Tamsin told me about the pale masks. My great-grandfather fought men like that.', 'Captain Aldric Hale held Frostfang Ridge for three days against the Pale King, a hundred years ago. There is a cairn on the ridge where he buried his dead. Go there. I want to know if the old stories are true.'],
    steps: [
      { type: 'reach', x: 112, z: 33, r: 3, place: 'Aldric Hale\'s Cairn', text: 'Find the cairn on Frostfang Ridge', hint: 'Far to the south-east, at the top of the ridge.',
        lore: ['A cairn of grey stones taller than a man, frost on its northern face even in summer.', 'A bronze plate, green with age: "Here Aldric Hale and three hundred held the ridge. Here the Pale King\'s crown was broken. He did not fall. He will not forget."'] },
      { type: 'collect', spots: [[108, 35]], item: 'Thorned Crown Shard', text: 'Search the foot of the cairn',
        lore: [['Half buried at the foot of the cairn: a shard of pale metal shaped like a thorn.', 'It is cold. Not cool: cold as ice, and it does not warm in your hand.']] },
      { type: 'talk', npc: 'aldous', text: 'Show the shard to Brother Aldous',
        say: ['Put it down. Gently. That is from the Pale King\'s crown.', 'The old books say the crown held his oath to the North: that he would not die while the ice held. Aldric broke the crown. Not the king.', 'If his servants walk again, then the stories Hale\'s grandmother told were not stories.'] },
    ],
    active: 'The cairn is at the top of Frostfang Ridge, far to the south-east.', turnIn: ['So it was all true. The cairn, the crown, the king who would not die.', 'I will send this shard to the capital with a letter. They will laugh. I will send it anyway.'],
    reward: { xp: 750, gold: 300, items: [{ slot: 'amulet', rarity: 2, lvl: 11 }] } },
  tamsin: { chapter: 3, title: 'Eyes on the Warcamp', from: 'tamsin', to: 'tamsin', after: 'ledger', level: 11,
    offer: ['Brannoc\'s camp lies far to the north-east, past the old road. I need to count his spears before Hale can plan anything.', 'Get me to the ridge above the camp alive. They shoot scouts on sight.'],
    steps: [{ type: 'escort', npc: 'tamsin', hp: 1100, path: [[36.5, -2.5], [50, -1], [62, -2], [80, -1], [92, -4], [100, -5]], text: 'Escort Tamsin to the warcamp lookout', hint: 'Stay close: Tamsin only moves while you are near. The old road is full of marauders.' }],
    active: 'Get me to the lookout above the warcamp.', turnIn: ['I counted them while you watched my back, and came home the long way. Forty, maybe fifty, two captains, and Brannoc himself in the big tent. Hale needs to hear this.'],
    reward: { xp: 850, gold: 350, items: [{ weapon: true, rarity: 1, lvl: 12 }, { potion: 'mp_potion', qty: 3 }] } },

  // ---------------------------------------------------------------- Chapter IV: Brannoc
  ash: { chapter: 4, title: 'The Burnt Wood', from: 'hale', to: 'hale', after: 'tamsin', level: 11,
    offer: ['The raiders are driving the ash bears out of the burnt glade toward the road. Black as coal, and fire does not take them.', 'Kill two before they reach the carts.'],
    steps: [{ type: 'kill', kinds: ['ash_bear'], goal: 2, text: 'Ashen Bears slain' }],
    active: 'The Ashen Glade, south of the old road. Fire will barely warm them.', turnIn: ['Two fewer. Brannoc will have to find another dog to set on us.'],
    reward: { xp: 900, gold: 320, items: [{ slot: 'gloves', rarity: 1, lvl: 12 }] } },
  iron: { chapter: 4, title: 'Raider Iron', from: 'hale', to: 'hale', after: 'tamsin', level: 12,
    offer: ['Fifty spears in that camp. We cannot match them, but we can arm ourselves with their own iron.', 'Bring me five bars of their forge iron. Oswin will do the rest.'],
    steps: [{ type: 'loot', kinds: ['bandit', 'captain'], chance: 0.4, item: 'Warcamp Iron', goal: 5, text: 'Warcamp Iron taken', hint: 'Marauders anywhere can carry it; the ones at the warcamp carry the most.' }],
    active: 'The marauders carry forge iron. The warcamp is thick with them.', turnIn: ['Oswin says it is good iron, which is a pity for them. He made this from the first bar.'],
    reward: { xp: 1050, gold: 400, items: [{ slot: 'body', rarity: 1, lvl: 13 }, { potion: 'hp_potion', qty: 4 }] } },
  stormhide: { chapter: 4, title: 'The Stormhide', from: 'tamsin', to: 'tamsin', after: 'tamsin', level: 14,
    offer: ['There is an old bear in the den past the warcamp. Lightning struck it once and it lived. The raiders leave it alone.', 'If you want to prove something before Brannoc, there it is.'],
    steps: [{ type: 'kill', kinds: ['storm_bear'], goal: 1, text: 'Stormhide Bear slain' }],
    active: 'The Old Den, far to the east. Lightning will barely sting it.', turnIn: ['You killed the Stormhide. The raiders will be telling that one by their fires tonight.'],
    reward: { xp: 1150, gold: 450, items: [{ slot: 'helmet', rarity: 2, lvl: 14 }] } },
  wilfate: { chapter: 4, title: 'Wil\'s Last Letter', from: 'tamsin', to: 'tamsin', after: ['tamsin', 'wil'], level: 13, story: true,
    offer: ['From the lookout I saw a cage at the far end of the warcamp. Wil\'s cage, I think.', 'If he left anything there, I want it. Please. I cannot get past the captains alone.'],
    steps: [
      { type: 'collect', spots: [[122, -28]], item: 'Wil\'s Letter', text: 'Search the cage at the warcamp', hint: 'At the far end of the warcamp, in the north-east. Brannoc\'s captains guard it.',
        lore: [['Pushed between the bars of an empty cage, folded small:', '"Tam. They take us north at dawn, to dig in the ice for the Pale King. There are hundreds of us. Do not come. Live. Watch the north road for me. W."']] },
    ],
    active: 'The cage is at the far end of the warcamp.', turnIn: ['"Watch the north road." He always gave orders, even as a boy.', 'Hundreds of them, digging in the ice. For what? For whom?', 'When this is over, I am going north. Not today. But I am going.'],
    reward: { xp: 1100, gold: 420, items: [{ weapon: true, rarity: 2, lvl: 14 }] } },
  brannoc: { chapter: 4, title: 'Brannoc\'s End', from: 'hale', to: 'wend', after: 'iron', level: 14,
    offer: ['It ends with Brannoc. He holds the warcamp in the far north-east, and every raider on the road answers to him.', 'The garrison cannot go. You can. Kill the warlord, then bring the news to Wend; he hired you, he should hear it first.'],
    steps: [{ type: 'kill', kinds: ['warlord'], goal: 1, text: 'Warlord Brannoc slain' }],
    active: 'The warcamp, far to the north-east, where the smoke rises. He has captains, and the cold does not touch him.', turnIn: ['It is done, then. They are already singing about it at the Raven. Take this, and drink something.'],
    reward: { xp: 2000, gold: 800, items: [{ weapon: true, rarity: 2, lvl: 15 }] } },
  smoke: { chapter: 4, title: 'Smoke Clears', from: 'wend', to: 'wend', after: 'brannoc', level: 14,
    offer: ['There was a letter in Brannoc\'s tent. The seal is pale wax, a crown of thorns. Not his.', 'Show it to Brother Aldous; he knows old seals. And tell Captain Hale. Then come back to me.'],
    steps: [
      { type: 'talk', npc: 'aldous', text: 'Show the letter to Brother Aldous', say: ['The thorned crown... the Pale King\'s seal. I had hoped never to see it outside a book.', 'Brannoc was not the war. He was its first step. Whoever sent him is still in the north.'] },
      { type: 'talk', npc: 'hale', text: 'Report to Captain Hale', say: ['The Pale King. Then we have bought ourselves a season, not a peace.', 'I will write to the capital. They will not believe me. They never do.'] },
    ],
    active: 'Brother Aldous, then Captain Hale. Then come back to me.', turnIn: ['A season, then. We will use it. Ravenhold is yours as much as anyone\'s now. This is the end of one story, not the last.'],
    reward: { xp: 1500, gold: 1000, items: [{ slot: 'amulet', rarity: 3, lvl: 15 }, { potion: 'hp_potion', qty: 5 }] } },

  // ---------------------------------------------------------------- Chapter V: The Frozen Host (after Act 1; 14 Nov 2026)
  glacier: { chapter: 5, title: 'The Frozen Host', from: 'hale', to: 'hale', after: 'smoke', level: 15, story: true,
    offer: ['The scouts on the ridge saw lights inside the glacier under Frostfang. Pale lights, and men in pale masks going in, and not coming out.',
      'Wil wrote that they took the prisoners north to dig in the ice. I think we know now where they were digging.',
      'Something is gathering in there for the Pale King. My great-grandfather broke his crown on that ridge. Go in and break whatever they are making.'],
    steps: [
      { type: 'dungeon', ev: 'enter', text: 'Enter Frostfang Glacier', hint: 'The ice cave in the side of Frostfang Ridge, at the east edge of the wilds. Level 15 and up.' },
      { type: 'dungeon', ev: 'icewall', text: 'Melt the Ice Wall', hint: 'Light the three braziers on the Frozen Lake: press F beside one, or hit it with a fire skill.' },
      { type: 'dungeon', ev: 'rune', goal: 3, text: 'Frost Runes taken', hint: 'One from each guardian: the Crystal Matron (north), the Bridge Warden (east, over the crevasse), the Pale Herald (the shrine, south).' },
      { type: 'dungeon', ev: 'boss', text: 'Defeat the Glacial Colossus', hint: 'Three Frost Runes break the Colossus Seal. Lead him past his burning braziers to melt his ice armour.' },
    ],
    active: 'Frostfang Glacier, in the ice cave on the ridge. Melt the wall, take the guardians\' runes, break the Colossus.', turnIn: ['A colossus of ice, raised for the Pale King. And you broke it, as Aldric broke his crown.',
      'If he is building an army in the ice, he is closer than any of us wanted. The capital will have to listen now. Take this; you have earned more than I can pay.'],
    reward: { xp: 3500, gold: 1500, items: [{ weapon: true, rarity: 2, lvl: 16 }, { slot: 'amulet', rarity: 2, lvl: 16 }, { potion: 'hp_potion', qty: 5 }] } },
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
  // armour comes in the player's class's own kind (14 Nov 2026: since armour was split by class, an archer was handed the
  // warrior's Iron Cap for "Put on the Leather Cap", which they can't wear, and Act 1 stopped there)
  const own = p.equip?.weapon?.base, base = r.weapon ? (BASES[own]?.cls === p.cls ? own : p.cls === 'archer' ? 'bow' : 'sword1')
    : p.cls === 'archer' && BASES['a_' + r.slot] ? 'a_' + r.slot : r.slot;
  // never above the quest's level (or yours, if you are higher), so you can wear what you are given
  const lvl = Math.min(r.lvl ?? p.level ?? 1, Math.max(QUESTS[questId].level, p.level ?? 1));
  return withSeed(seedOf(`${p.name}|${questId}|${index}|${lvl}|${base}`), () => genItem(lvl, { rarity: r.rarity, base }));
}
