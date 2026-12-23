// npm run check:loot — what creatures drop (shared/items.js rollLoot): the gear rate from ordinary and elite kills at
// levels 5
// and 20, the dry-streak rule (DRY: a piece within 20 kills), the kill path keeping the killer's dry count (kills.js)
// and a save keeping it (players.js). Prints a line per check and fails if any is wrong.
import { existsSync } from 'node:fs';
import { gearEntries, gearModel } from '../shared/gear-guide.js';
import { computeStats } from '../shared/skills.js';
import { BASES, LEGENDARIES, SETS, THORN, cleanStash, itemLines, kindLabel, restoreItem } from '../shared/items.js';
import { Sim } from '../shared/sim.js';
import { itemIconUrl, tierOfCode } from '../shared/item-icons.js';
import { BLACKSTORM, CRIMSON_THORN, GRAVETALON, RUNEBOUND, WANDERER } from '../shared/looks.js';
import { MESHY_TIERS, WARRIOR_TIER_MODELS } from '../shared/gear-models.js';
import {
  DRY,
  forgeGlints,
  slotGlints,
  SLOTS,
  armourCode,
  canEquip,
  genItem,
  isGear,
  rollLoot,
} from '../shared/items.js';

let bad = 0;

const ok = (c, what, more = '') => {
  console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${more ? '  (' + more + ')' : ''}`);
  if (!c) bad++;
};

const upgraded = {
  weapon: { up: 9, rarity: 2 },
  gloves: { up: 7, rarity: 3 },
  boots: { up: 8, rarity: 2 },
  body: { up: 6, rarity: 2 },
};

const glints = forgeGlints(upgraded);
ok(forgeGlints({}) === 0 && forgeGlints({ body: { up: 6 } }) === 0, 'no glints below +7');

for (const slot of SLOTS) {
  const expected = Math.max(0, (upgraded[slot]?.up || 0) - 6);
  ok(slotGlints(glints, slot) === expected, slot + ' sparkles independently');
  ok(slotGlints(forgeGlints({ [slot]: { up: 9, rarity: 2 } }), slot) === 3, slot + ' reaches maximum sparkle at +9');
}

const rareGlints = [7, 8, 9].map(up => slotGlints(forgeGlints({ body: { up, rarity: 1 } }), 'body'));
ok(rareGlints.join() === '1,1,2', 'a Rare sparkles less: +7 and +8 faintly, +9 in the middle', rareGlints.join());
ok(slotGlints(forgeGlints({ body: { up: 9, rarity: 0 } }), 'body') === 2, 'a Normal +9 sparkles like a Rare');

const jerkin = genItem(10, { base: 'a_body', rarity: 0 });
const pilgrims = gearEntries(12).filter(item => item.leg === 'pilgrim');

ok(
  pilgrims.length === 2 &&
    pilgrims.every(
      item =>
        item.name === 'The Grey Pilgrim' &&
        itemIconUrl(item.base, item.lvl, item.rarity, item.cls, item).includes('pilgrim'),
    ),
  'both Grey Pilgrim entries retain their Legendary icon',
);

const aegis = { ...jerkin, appearance: 'runebound_aegis' };
ok(armourCode(jerkin) === 9 && armourCode(aegis) === 17, 'Runebound changes only the selected body armour');
ok(canEquip(aegis, 'archer', 10) && !canEquip(aegis, 'archer', 9), 'appearance preserves equipment requirements');
ok(armourCode({ ...aegis, base: 'body' }) === 9, 'the Archer appearance does not override Warrior armour');
const picture = item => itemIconUrl(item.base, item.lvl, item.rarity, 'archer', item);
const aegisIcon = '/models/items/icons/archer/runebound_aegis.png';

ok(
  picture(aegis) === aegisIcon && picture({ ...jerkin, lvl: 17 }) === aegisIcon,
  'both Runebound looks share the icon',
);

ok(picture(jerkin) !== aegisIcon && picture({ ...aegis, base: 'body' }) !== aegisIcon, 'other armour keeps its art');

ok(
  picture({ ...aegis, leg: 'emberheart' }) === '/models/items/icons/legend/emberheart.png',
  'legend art takes priority',
);

const archer = { cls: 'archer', level: 15, equip: {} };
const stages = [];

for (const [base, piece] of Object.entries(RUNEBOUND)) {
  const legacy = {
    uid: 'legacy-' + base,
    base,
    name: piece.name + ' of the Tide',
    appearance: piece.appearance,
    rarity: 2,
    up: 9,
    lvl: 10,
    mods: { dex: 4 },
    stats: { dex: 4 },
  };
  const restored = cleanStash({ tabs: [[legacy]] }).tabs[0][0];
  ok(
    restored.rarity === 3 &&
      restored.set === 'runebound' &&
      restored.leg === piece.appearance &&
      restored.name === piece.name &&
      restored.uid === legacy.uid &&
      restored.up === 9 &&
      restored.lvl === 10 &&
      restored.mods.dex === 4 &&
      restored.stats.dex === 4,
    piece.name + ' upgrades without rerolling',
  );
  ok(restoreItem(restored) === restored, piece.name + ' upgrades only once');
  const cosmetic = { ...legacy, appearance: undefined, look: { appearance: piece.appearance } };
  ok(restoreItem(cosmetic).rarity === 2, piece.name + ' cosmetic alone does not upgrade gear');
  const gear = genItem(15, { leg: piece.appearance, cls: 'archer' });
  ok(gear.base === base && gear.set === 'runebound' && gear.rarity === 3, piece.name + ' drops as a Legendary');
  ok(
    canEquip(gear, 'archer', 15) && !canEquip(gear, 'archer', 14) && !canEquip(gear, 'warrior', 15),
    piece.name + ' requires a level 15 Archer',
  );
  ok(
    tierOfCode(armourCode(gear)) === piece.tier && picture(gear).endsWith('/' + piece.appearance + '.png'),
    piece.name + ' model and icon',
  );
  ok(genItem(14, { base, leg: piece.appearance, rarity: 3 }).set !== 'runebound', 'no early ' + piece.name);
  ok(genItem(15, { base, rarity: 2, cls: 'archer' }).set !== 'runebound', 'no Unique ' + piece.name);
  archer.equip[gear.slot] = { ...gear, mods: {} };
  stages.push(computeStats(archer));
}

ok(stages[1].dex === stages[0].dex + 5, 'Runebound pair grants Dexterity');
ok(stages[3].asBonus === stages[2].asBonus + 10, 'four Runebound pieces grant Attack Speed');

ok(
  stages[4].crit === stages[3].crit + 5 && stages[4].critMulti === stages[3].critMulti + 20,
  'full Runebound grants both critical bonuses',
);

ok(stages[5].dmgPct !== stages[4].dmgPct || stages[5].dmgMax > stages[4].dmgMax, 'six Runebound pieces grant Damage');

function checkRunePowers() {
  const sim = new Sim();
  const hero = sim.addPlayer('runes', 'Hunter', 0, 'archer');
  hero.equip = archer.equip;
  hero.S = { armor: 0, leg: computeStats(hero).leg };
  hero.maxHp = 1000;
  hero.hp = 1000;
  hero.mp = 0;
  hero.st = 60;
  const foe = { kind: 'wolf', aggro: true, armor: 0, hp: 5000, maxHp: 5000, fx: {}, def: {}, x: hero.x + 9, z: hero.z };
  function hit(source, critical = false) {
    const before = foe.hp;
    sim.damage(foe, 100, hero, critical, source);
    return Math.round(before - foe.hp);
  }
  ok(hit('power') === 104, 'longbow rewards ranged skill hits');
  foe.x = hero.x;
  ok(hit('power') === 100, 'no longbow bonus at close range');
  foe.x += 9;
  ok(hit('atk', true) === 100 && hit('atk', true) === 100 && hero.mp === 3, 'helm limits repeated critical hits');
  sim.time += 2;
  hit('dot:fire', true);
  ok(hero.mp === 3 && hit('atk', true) === 100 && hero.mp === 6, 'helm recharges and ignores damage over time');
  ok(hit('atk') === 112 && hit('atk') === 100, 'gloves boost only the fourth basic hit, without stacking the bow');
  sim.damage(hero, 100, foe, false, 'atk');
  ok(hero.hp === 905, 'aegis reduces a hit at high life');
  hero.hp = 520;
  sim.damage(hero, 100, foe, false, 'atk');
  sim.damage(hero, 100, foe, false, 'atk');
  ok(hero.hp === 320 && hero.st === 68, 'legguards restore stamina once at low life, without aegis reduction');
  sim.time += 10;
  hero.st = hero.maxSt - 1;
  sim.damage(hero, 10, foe, false, 'atk');
  ok(hero.st === hero.maxSt, 'legguards recharge but cannot overfill stamina');
  hero.st = 60;
  sim.startRoll(hero, hero.x + 1, hero.z);
  sim.startRoll(hero, hero.x + 1, hero.z);
  ok(hero.st === 23, 'treads refund only a successful roll');
}

checkRunePowers();

for (const item of Object.values(archer.equip)) {
  ok(
    itemLines(item).some(line => line.special && line.t === LEGENDARIES[item.leg].desc),
    item.name + ' shows its power',
  );
}

// the Raven Wanderer: a Rare set, from level 6, drawn by its own fitted models and icons at any level
const wanderer = { cls: 'archer', level: 20, equip: {} };
const wandererStages = [];

for (const [base, piece] of Object.entries(WANDERER)) {
  let gear = null;
  for (let tries = 0; tries < 400 && gear?.set !== 'wanderer'; tries++) {
    gear = genItem(8, { base, rarity: 1, cls: 'archer' });
  }
  ok(gear.set === 'wanderer' && gear.rarity === 1 && gear.name === piece.name, piece.name + ' drops as a Rare');
  ok(gear.appearance === piece.appearance && tierOfCode(armourCode(gear)) === 6, piece.name + ' wears its own model');
  ok(picture(gear).endsWith('/archer/' + piece.appearance + '.png'), piece.name + ' has its own icon');
  ok(existsSync(new URL('../public' + picture(gear), import.meta.url)), piece.name + ' icon file exists');
  ok(tierOfCode(armourCode({ ...gear, lvl: 20 })) === 6, piece.name + ' keeps its look at level 20');
  const early = Array.from({ length: 300 }, () => genItem(5, { base, rarity: 1, cls: 'archer' }));
  ok(
    early.every(item => item.set !== 'wanderer'),
    'no ' + piece.name + ' before level 6',
  );
  const forgedPiece = { ...gear, up: 8 };
  ok(
    slotGlints(forgeGlints({ [gear.slot]: forgedPiece }), gear.slot) === 1,
    piece.name + ' sparkles faintly at +8 (a Rare)',
  );
  wanderer.equip[gear.slot] = { ...gear, mods: {} };
  wandererStages.push(computeStats(wanderer));
}

ok(wandererStages[1].dex === wandererStages[0].dex + 4, 'two Wanderer pieces grant Dexterity');
ok(wandererStages[4].crit === wandererStages[3].crit + 3, 'the full Wanderer set grants Critical Chance');
ok(wandererStages[5].evadeCh === wandererStages[4].evadeCh + 5, 'six Wanderer pieces grant Evasion');
const uniques = Array.from({ length: 3000 }, () => genItem(10, { base: 'a_body', rarity: 2, cls: 'archer' }));

ok(
  uniques.every(item => item.set !== 'wanderer'),
  'Unique armour is never a Wanderer piece',
);

const rares = Array.from({ length: 4000 }, () => genItem(10, { base: 'a_body', rarity: 1, cls: 'archer' }));
const share = rares.filter(item => item.set === 'wanderer').length / rares.length;

ok(
  share > 0.11 && share < 0.19,
  "about one Rare archer coat in seven is the Wanderer's",
  (share * 100).toFixed(1) + '%',
);

ok(existsSync(new URL('../public/models/items/raven_bow.glb', import.meta.url)), 'the Raven Bow model exists');

const sentinel = { cls: 'archer', level: 11, equip: {} };
const warrior = { cls: 'warrior', level: 15, equip: {} };
const thornStages = [];
for (const [base, piece] of Object.entries(CRIMSON_THORN)) {
  const gear = genItem(15, { leg: piece.appearance, cls: 'warrior' });
  ok(gear.base === base && gear.set === 'thorn' && gear.rarity === 3, piece.name + ' drops as a Legendary');
  ok(
    canEquip(gear, 'warrior', 15) && !canEquip(gear, 'warrior', 14) && !canEquip(gear, 'archer', 15),
    piece.name + ' requires a level 15 Warrior',
  );
  const icon = itemIconUrl(gear.base, gear.lvl, gear.rarity, 'warrior', gear);
  ok(icon === `/models/items/icons/warrior/${piece.appearance}.png`, piece.name + ' has its own icon');
  ok(existsSync('public' + icon), piece.name + ' icon exists');
  const isHeld = gear.slot === 'weapon' || gear.slot === 'offhand';
  const models = isHeld ? MESHY_TIERS[base] : WARRIOR_TIER_MODELS[gear.slot];
  ok(models[tierOfCode(armourCode(gear))] === piece.appearance, piece.name + ' is worn as itself');
  const folder = isHeld ? 'items' : 'warrior';
  ok(existsSync(`public/models/${folder}/${piece.appearance}.glb`), piece.name + ' model exists');
  ok(genItem(14, { base, leg: piece.appearance, rarity: 3 }).set !== 'thorn', 'no early ' + piece.name);
  warrior.equip[gear.slot] = { ...gear, mods: {}, stats: {} };
  thornStages.push(computeStats(warrior));
}
ok(thornStages[1].str === thornStages[0].str + 5, 'a Crimson Thorn pair grants Strength');
ok(!thornStages[1].thorns && thornStages[2].thorns === 30, 'three pieces give back part of a blow');
ok(!thornStages[1].riposte && thornStages[2].riposte === 30, 'and strike back with the weapon');
ok(thornStages[3].maxHp > thornStages[2].maxHp, 'four pieces grant Life');
ok(!thornStages[3].leechPct && thornStages[4].leechPct === 3, 'five pieces heal from hits');
ok(thornStages[5].leechPct === 3 && SETS.thorn.bonus[6].asPct === 8, 'six pieces add Attack Speed');
{
  const { offhand } = warrior.equip;
  offhand.stats = { block: 15 };
  const withSet = computeStats(warrior).block;
  offhand.set = null;
  ok(withSet - computeStats(warrior).block === 4, 'the Dreadguard, the seventh piece, adds 4% Chance to Block');
}
{
  const hit = (life, leg) => {
    const sim = new Sim();
    const player = sim.addPlayer('thorn', 'T', 0, 'warrior', { cls: 'warrior', name: 'T', look: 0, level: 15 });
    player.S = { ...player.S, leg, crit: 0 };
    const target = { kind: 'wolf', aggro: true, armor: 0, hp: 1e6 * life, maxHp: 1e6, fx: {}, def: {}, x: 0, z: 0 };
    const before = target.hp;
    sim.damage(target, 1000, player, false, 'power');
    return before - target.hp;
  };
  const bonus = life => hit(life, { thorn_sword: 1 }) / hit(life, {});
  ok(Math.abs(bonus(0.3) - 1.15) < 0.01, 'the Emberfang hits wounded enemies 15% harder', bonus(0.3).toFixed(3));
  ok(Math.abs(bonus(0.9) - 1) < 0.01, 'and healthy ones as usual', bonus(0.9).toFixed(3));
}
{
  const sim = new Sim();
  const player = sim.addPlayer('block', 'B', 0, 'warrior', { cls: 'warrior', name: 'B', look: 0, level: 15 });
  player.prot = 0;
  player.S = { ...player.S, block: 100, evadeCh: 0, leg: { thorn_shield: 1 } };
  player.st = 1;
  const wolf = { id: 'w', kind: 'wolf', x: player.x + 1, z: player.z, zone: player.zone, fx: {}, def: {}, lvl: 1 };
  const life = player.hp;
  sim.damage(player, 5, wolf, false, 'atk');
  const isRestored = player.hp === life && player.st === 1 + THORN.blockStamina;
  ok(isRestored, 'a hit the Dreadguard blocks restores Stamina', player.st);
}
{
  // Sorrowmaker's lightning finishes off what its critical hit left alive.
  const sim = new Sim();
  const player = sim.addPlayer('sorrow', 'S', 0, 'archer', { cls: 'archer', name: 'S', look: 0, level: 15 });
  player.S = { ...player.S, leg: { sorrowmaker: 1 } };
  const isPlain = ({ kind, def }) => kind !== 'player' && !def.elite && !def.stone;
  const target = [...sim.ents.values()].find(isPlain);
  Object.assign(target, { x: player.x + 2, z: player.z, zone: player.zone, armor: 0, hp: 150, maxHp: 150 });
  sim.damage(target, 100, player, true, 'atk');
  const count = kind => sim.events.filter(event => event.e === kind).length;
  ok(count('hit') === 2 && target.hp === 0, "Sorrowmaker's lightning kills what the hit left alive", count('hit'));
  ok(count('die') === 1 && count('xp') === 1, 'and the kill counts once', `${count('die')} deaths`);
  ok(!target.aggro, 'and the dead one is after nobody');
}
{
  // An arrow already in the air when the archer dies, and Thorns against the blow that kills.
  const sim = new Sim();
  const player = sim.addPlayer('dead', 'D', 0, 'archer', { cls: 'archer', name: 'D', look: 0, level: 15 });
  player.S = { ...player.S, lifeOnHit: 5, manaOnHit: 5, thorns: 30, block: 0, evadeCh: 0 };
  const wolf = { id: 'w', kind: 'wolf', x: player.x, z: player.z, zone: player.zone, fx: {}, def: {}, aggro: true };
  Object.assign(wolf, { armor: 0, hp: 1e6, maxHp: 1e6, level: 1 });
  sim.damage(player, 1e6, wolf, false, 'atk');
  const isDead = player.hp === 0 && player.state === 'dead';
  ok(isDead, 'Life on Hit through Thorns saves nobody from a deadly blow', player.hp);
  sim.damage(wolf, 10, player, false, 'power');
  ok(player.hp === 0, 'an arrow that lands after its archer died gives no life back', player.hp);
  player.hp = 1;
  sim.damage(wolf, 10, player, false, 'power');
  ok(player.hp === 6, 'the living get their Life on Hit', player.hp);
}

const sentinelEntries = gearEntries(11).filter(entry => entry.set === 'shadowbow');
ok(sentinelEntries.length === 6, 'all six Shadowbow Sentinel pieces appear in the guide');
for (const entry of sentinelEntries) {
  const options = { base: entry.base, cls: sentinel.cls, rarity: 2 };
  const rolls = Array.from({ length: 500 }, () => genItem(11, options));
  const piece = rolls.find(item => item.set === 'shadowbow');
  ok(piece?.name === entry.name && canEquip(piece, 'archer', 11), entry.name + ' drops at level 11');
  ok(!canEquip(piece, 'warrior', 11), entry.name + ' requires an Archer');
  const early = Array.from({ length: 200 }, () => genItem(10, options));
  ok(early.every(item => item.set !== 'shadowbow'), entry.name + ' never drops early');
  const model = gearModel(piece);
  ok(model.id.endsWith('/' + piece.appearance), entry.name + ' has a dedicated model');
  ok(existsSync(new URL('../public/models/' + model.id + '.glb', import.meta.url)), entry.name + ' model exists');
  ok(existsSync(new URL('../public' + picture(piece), import.meta.url)), entry.name + ' icon exists');
  sentinel.equip[piece.slot] = { ...piece, mods: {}, up: 9 };
}
const sentinelStats = computeStats(sentinel);
ok(sentinelStats.psnOnHit === 10 && sentinelStats.elPen.poison === 8, 'Shadowbow bonuses stack at +9');

// the Blackstorm: a Unique set, from level 12, with its own models and icons
const storm = { cls: 'archer', level: 20, equip: {} };
const stormStages = [];

for (const [base, piece] of Object.entries(BLACKSTORM)) {
  const rolled = Array.from({ length: 3000 }, () => genItem(14, { base, rarity: 2, cls: 'archer' }));
  const gear = rolled.find(item => item.set === 'blackstorm');
  ok(gear?.name === piece.name && gear.rarity === 2, piece.name + ' drops as a Unique');
  ok(gear.appearance === piece.appearance && tierOfCode(armourCode(gear)) === 7, piece.name + ' wears its own model');
  ok(existsSync(new URL('../public' + picture(gear), import.meta.url)), piece.name + ' icon file exists');
  const folder = base === 'bow' ? 'items' : 'archer';
  const model = `../public/models/${folder}/${piece.appearance}.glb`;
  ok(existsSync(new URL(model, import.meta.url)), piece.name + ' model file exists');
  const early = Array.from({ length: 300 }, () => genItem(11, { base, rarity: 2, cls: 'archer' }));
  ok(
    early.every(item => item.set !== 'blackstorm'),
    'no ' + piece.name + ' before level 12',
  );
  const part = id => rolled.filter(item => item.set === id).length / rolled.length;
  ok(part('blackstorm') > 0.11 && part('blackstorm') < 0.19, piece.name + ' is about 15% of its Uniques');
  const older = ['hunter', 'rime'].filter(id => SETS[id].pieces[base]);
  ok(
    older.every(id => part(id) > 0.26),
    'the older sets drop as often beside ' + piece.name,
    older.join(', ') || 'none here',
  );
  ok(
    slotGlints(forgeGlints({ [gear.slot]: { ...gear, up: 9 } }), gear.slot) === 3,
    piece.name + ' sparkles fully at +9',
  );
  storm.equip[gear.slot] = { ...gear, mods: {} };
  stormStages.push(computeStats(storm));
}

ok(stormStages[3].critMulti === stormStages[2].critMulti + 15, 'four Blackstorm pieces grant Critical Multiplier');
ok(stormStages[4].crit === stormStages[3].crit + 4, 'the full Blackstorm set grants Critical Chance');

ok(stormStages[5].shockOnHit === stormStages[4].shockOnHit + 10, 'six Blackstorm pieces grant Shock on Hit');

// the Gravetalon: the warrior's Unique set, from level 10, with its own models and icons
const talonWarrior = { cls: 'warrior', level: 20, equip: {} };
const talonStages = [];

for (const [base, piece] of Object.entries(GRAVETALON)) {
  const options = { base, rarity: 2, cls: 'warrior' };
  const rolled = Array.from({ length: 3000 }, () => genItem(12, options));
  const pieces = rolled.filter(item => item.set === 'gravetalon');
  const gear = pieces[0];
  const share = pieces.length / rolled.length;
  ok(gear?.name === piece.name && gear.rarity === 2, piece.name + ' drops as a Unique');
  ok(share > 0.11 && share < 0.19, piece.name + ' is about 15% of its Uniques');
  ok(tierOfCode(armourCode(gear)) === 6, piece.name + ' wears its own model');
  ok(existsSync(new URL('../public' + picture(gear), import.meta.url)), piece.name + ' icon file exists');
  const folder = base === 'hammer' ? 'items' : 'warrior';
  const model = `../public/models/${folder}/${piece.appearance}.glb`;
  ok(existsSync(new URL(model, import.meta.url)), piece.name + ' model file exists');
  const early = Array.from({ length: 300 }, () => genItem(9, options));
  ok(
    early.every(item => item.set !== 'gravetalon'),
    'no ' + piece.name + ' before level 10',
  );
  ok(!canEquip(gear, 'archer', 20), piece.name + ' requires a Warrior');
  const glints = forgeGlints({ [gear.slot]: { ...gear, up: 9 } });
  ok(slotGlints(glints, gear.slot) === 3, piece.name + ' sparkles fully at +9');
  talonWarrior.equip[gear.slot] = { ...gear, mods: {}, stats: {} };
  talonStages.push(computeStats(talonWarrior));
}

ok(talonStages[1].armor > talonStages[0].armor, 'two Gravetalon pieces grant Armour');
ok(talonStages[2].crit === talonStages[1].crit + 4, 'three Gravetalon pieces grant Critical Chance');
ok(talonStages[3].maxHp > talonStages[2].maxHp, 'four Gravetalon pieces grant Life');
ok(talonStages[3].dmgMax > talonStages[2].dmgMax, 'four Gravetalon pieces grant Damage');
ok(talonStages[4].critMulti === talonStages[3].critMulti + 20, 'five Gravetalon pieces grant Critical Multiplier');
ok(SETS.gravetalon.bonus[6].asPct === 10, 'the full Gravetalon set grants Attack Speed');
const reaver = { base: 'hammer', appearance: GRAVETALON.hammer.appearance };
ok(kindLabel(reaver) === 'Two-handed Axe', 'the Gravetalon Reaver is called an axe');
ok(kindLabel({ base: 'hammer' }) === 'Two-handed Hammer', 'a plain hammer is still called a hammer');

// trousers: the last slot added, for both classes
for (const [cls, base] of [
  ['warrior', 'legs'],
  ['archer', 'a_legs'],
]) {
  const other = cls === 'archer' ? 'warrior' : 'archer';
  for (const rarity of [0, 1, 2, 3]) {
    const gear = { ...genItem(10, { base, rarity: Math.min(rarity, 2), cls }), rarity, appearance: undefined };
    ok(
      existsSync(new URL('../public' + picture(gear), import.meta.url)),
      `${cls} trousers of rarity ${rarity} have an icon`,
    );
    const model = cls === 'archer' ? `archer/legs_r${rarity}` : 'warrior/legs_r0';
    ok(existsSync(new URL(`../public/models/${model}.glb`, import.meta.url)), model + ' model file exists');
  }
  const pair = { ...genItem(10, { base, rarity: 0 }), mods: {} };
  ok(
    pair.slot === 'legs' && canEquip(pair, cls, 10) && !canEquip(pair, other, 10),
    base + ' is worn on the legs by its class',
  );
  const bare = computeStats({ cls, level: 10, equip: {} });
  const dressed = computeStats({ cls, level: 10, equip: { legs: pair } });
  ok(dressed.armor > bare.armor, base + ' adds Armour', `${bare.armor} -> ${dressed.armor}`);
}

const drops = Array.from({ length: 20000 }, () => genItem(10, { cls: 'archer' }));

ok(
  drops.some(item => item.slot === 'legs'),
  'trousers drop from creatures',
);

const entries = gearEntries();
const names = new Set(entries.map(item => item.name));

ok(
  Object.values(BASES).every(type => type.names.every(name => names.has(name))),
  'guide covers all base tiers',
);

ok(
  Object.values(LEGENDARIES).every(item => names.has(item.name)),
  'guide covers all Legendaries',
);

ok(
  Object.values(SETS).every(set => Object.values(set.pieces).every(name => names.has(name))),
  'guide covers all sets',
);

const models = new Set();

for (const level of [1, 5, 9, 13, 17]) {
  for (const rarity of [0, 1, 2]) {
    for (const item of gearEntries(level, rarity)) {
      const model = gearModel(item);
      if (model.status === 'shared' || model.status === 'dedicated') models.add(model.id);
    }
  }
}

for (const model of models) {
  ok(existsSync(new URL('../public/models/' + model + '.glb', import.meta.url)), 'gear model exists: ' + model);
}

const gearIn = drops => drops.filter(drop => isGear(drop.item)).length;
const FLOOR = DRY.from + Math.round(1 / DRY.step);

// N kills of one kind by a player of level plvl, the dry count fed back as kills.js does
function rates(plvl, elite, N = 100000) {
  let gear = 0;
  let potions = 0;
  let gold = 0;
  let dry = 0;
  let longest = 0;
  let runs = 0;
  let dryRuns = 0;
  let runGear = 0;
  for (let index = 0; index < N; index++) {
    const drops = rollLoot(Math.max(1, plvl - 1), { elite, cls: 'archer', plvl, dry });
    const g = gearIn(drops);
    gear += g;
    potions += drops.filter(drop => drop.item?.slot === 'potion').length;
    gold += drops.filter(drop => drop.gold).length;
    dry = g ? 0 : dry + 1;
    longest = Math.max(longest, dry);
    runGear += g;
    if ((index + 1) % 59 === 0) {
      runs++;
      if (!runGear) dryRuns++;
      runGear = 0;
    }
  }
  return {
    gear: (gear / N) * 100,
    potions: (potions / N) * 100,
    gold: (gold / N) * 100,
    longest,
    dryRuns: (dryRuns / runs) * 100,
  };
}

for (const L of [5, 20]) {
  const r = rates(L, false);
  ok(
    r.gear >= 10 && r.gear <= 13,
    `an ordinary kill at level ${L}: about 11 pieces of gear per 100 kills`,
    r.gear.toFixed(1),
  );
  ok(r.longest <= FLOOR, `never more than ${FLOOR} kills without a piece of gear`, `longest dry streak ${r.longest}`);
  ok(r.dryRuns === 0, 'no run of 59 kills without gear', `${r.dryRuns.toFixed(1)}% of runs`);
  ok(
    r.potions >= 3.5 && r.potions <= 5.5 && r.gold >= 32 && r.gold <= 38,
    'potions and gold as before',
    `potions ${r.potions.toFixed(1)}, gold ${r.gold.toFixed(0)} per 100 kills`,
  );
  const e = rates(L, true, 20000);
  ok(
    e.gear >= 80 && e.gear <= 95 && e.gold === 100,
    `an elite at level ${L}: gold always, about 85-90 pieces of gear per 100`,
    e.gear.toFixed(0),
  );
}

// the floor: with no luck at all the 20th kill still drops a piece
{
  let dry = 0;
  let at = 0;
  const random = Math.random;
  Math.random = () => 0.999;
  try {
    for (let k = 1; k <= 30 && !at; k++) {
      const d = rollLoot(4, { cls: 'archer', plvl: 5, dry });
      if (gearIn(d)) at = k;
      else dry++;
    }
  } finally {
    Math.random = random;
  }
  ok(at === FLOOR, `with the worst luck the ${FLOOR}th kill still drops a piece`, `kill ${at}`);
}

// the kill path keeps the count on the killer, a piece resets it, and a save keeps it
{
  const sim = new Sim();
  sim.scaleTo = () => {};
  sim.dev = true;
  const p = sim.addPlayer('p1', 'T', 0, 'archer', { cls: 'archer', name: 'T', look: 0, level: 5 });
  const tmpl = [...sim.ents.values()].find(
    entity =>
      entity.kind !== 'player' &&
      !entity.def.elite &&
      !entity.def.noLoot &&
      !entity.def.boss &&
      !entity.def.mini &&
      !entity.def.stone,
  );
  const foe = () => {
    const e = {
      ...tmpl,
      id: 'f' + sim.nextId++,
      hitQ: [],
      fx: null,
      path: [],
      x: p.x + 2,
      z: p.z,
      hp: 1,
      maxHp: 10,
      zone: p.zone,
    };
    sim.ents.set(e.id, e);
    return e;
  };
  const random = Math.random;
  const seen = [];
  Math.random = () => 0.999;
  try {
    for (let k = 1; k <= FLOOR; k++) {
      sim.damage(foe(), 1e6, p, false, 'power');
      seen.push(p.dry);
    }
  } finally {
    Math.random = random;
  }
  ok(
    seen.slice(0, FLOOR - 1).every((d, index) => d === index + 1) && seen[FLOOR - 1] === 0,
    'the kill path counts dry kills on the killer and a piece of gear resets it',
    `dry after each kill: ${seen.join(',')}`,
  );
  const onGround = [...sim.loot.values()].filter(l => isGear(l.item)).length;
  ok(onGround === 1, 'that one piece lies on the ground', `${onGround}`);
  p.dry = 7;
  const s = JSON.parse(JSON.stringify(sim.serialize(p)));
  const q = sim.addPlayer('p2', 'U', 0, 'archer', { cls: 'archer', name: 'U', look: 0, level: 5 });
  sim.restore(q, s);
  ok(s.dry === 7 && q.dry === 7, 'a save keeps the dry count', `saved ${s.dry}, restored ${q.dry}`);
}

console.log(bad ? `\n${bad} loot check(s) FAILED` : '\nall loot checks pass');
process.exit(bad ? 1 : 0);
