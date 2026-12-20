// npm run check:loot — what creatures drop (shared/items.js rollLoot): the gear rate from ordinary and elite kills at levels 5
// and 20, the dry-streak rule (DRY: a piece within 20 kills, 26 Nov 2026), the kill path keeping the killer's dry count
// (combat.js) and a save keeping it (players.js). Prints a line per check and fails if any is wrong.
import { Sim } from '../shared/sim.js';
import { itemIconUrl } from '../shared/item-icons.js';
import { DRY, armourCode, canEquip, genItem, isGear, rollLoot } from '../shared/items.js';

let bad = 0;
const ok = (c, what, more = '') => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}${more ? '  (' + more + ')' : ''}`); if (!c) bad++; };

const jerkin = genItem(10, { base: 'a_body', rarity: 0 });
const aegis = { ...jerkin, appearance: 'runebound_aegis' };
ok(armourCode(jerkin) === 9 && armourCode(aegis) === 17, 'Runebound changes only the selected body armour');
ok(canEquip(aegis, 'archer', 10) && !canEquip(aegis, 'archer', 9), 'appearance preserves equipment requirements');
ok(armourCode({ ...aegis, base: 'body' }) === 9, 'the Archer appearance does not override Warrior armour');
const picture = item => itemIconUrl(item.base, item.lvl, item.rarity, 'archer', item);
const aegisIcon = '/models/items/icons/archer/runebound_aegis.png';
ok(picture(aegis) === aegisIcon && picture({ ...jerkin, lvl: 17 }) === aegisIcon, 'both Runebound looks share the icon');
ok(picture(jerkin) !== aegisIcon && picture({ ...aegis, base: 'body' }) !== aegisIcon, 'other armour keeps its art');
ok(picture({ ...aegis, leg: 'emberheart' }) === '/models/items/icons/legend/emberheart.png', 'legend art takes priority');

const gearIn = drops => drops.filter(d => isGear(d.item)).length, FLOOR = DRY.from + Math.round(1 / DRY.step);
// N kills of one kind by a player of level plvl, the dry count fed back as combat.js does
function rates(plvl, elite, N = 100000) {
  let gear = 0, potions = 0, gold = 0, dry = 0, longest = 0, runs = 0, dryRuns = 0, runGear = 0;
  for (let i = 0; i < N; i++) {
    const drops = rollLoot(Math.max(1, plvl - 1), { elite, cls: 'archer', plvl, dry });
    const g = gearIn(drops); gear += g; potions += drops.filter(d => d.item?.slot === 'potion').length; gold += drops.filter(d => d.gold).length;
    dry = g ? 0 : dry + 1; longest = Math.max(longest, dry); runGear += g; if ((i + 1) % 59 === 0) { runs++; if (!runGear) dryRuns++; runGear = 0; }
  }
  return { gear: gear / N * 100, potions: potions / N * 100, gold: gold / N * 100, longest, dryRuns: dryRuns / runs * 100 };
}
for (const L of [5, 20]) {
  const r = rates(L, false);
  ok(r.gear >= 10 && r.gear <= 13, `an ordinary kill at level ${L}: about 11 pieces of gear per 100 kills`, r.gear.toFixed(1));
  ok(r.longest <= FLOOR, `never more than ${FLOOR} kills without a piece of gear`, `longest dry streak ${r.longest}`);
  ok(r.dryRuns === 0, 'no run of 59 kills without gear', `${r.dryRuns.toFixed(1)}% of runs`);
  ok(r.potions >= 3.5 && r.potions <= 5.5 && r.gold >= 32 && r.gold <= 38, 'potions and gold as before', `potions ${r.potions.toFixed(1)}, gold ${r.gold.toFixed(0)} per 100 kills`);
  const e = rates(L, true, 20000);
  ok(e.gear >= 80 && e.gear <= 95 && e.gold === 100, `an elite at level ${L}: gold always, about 85-90 pieces of gear per 100`, e.gear.toFixed(0));
}
// the floor: with no luck at all the 20th kill still drops a piece
{ let dry = 0, at = 0; const R = Math.random; Math.random = () => 0.999;
  try { for (let k = 1; k <= 30 && !at; k++) { const d = rollLoot(4, { cls: 'archer', plvl: 5, dry }); if (gearIn(d)) at = k; else dry++; } } finally { Math.random = R; }
  ok(at === FLOOR, `with the worst luck the ${FLOOR}th kill still drops a piece`, `kill ${at}`); }
// the kill path keeps the count on the killer, a piece resets it, and a save keeps it
{ const sim = new Sim(); sim.scaleTo = () => {}; sim.dev = true;
  const p = sim.addPlayer('p1', 'T', 0, 'archer', { cls: 'archer', name: 'T', look: 0, level: 5 });
  const tmpl = [...sim.ents.values()].find(e => e.kind !== 'player' && !e.def.elite && !e.def.noLoot && !e.def.boss && !e.def.mini && !e.def.stone);
  const foe = () => { const e = { ...tmpl, id: 'f' + (sim.nextId++), hitQ: [], fx: null, path: [], x: p.x + 2, z: p.z, hp: 1, maxHp: 10, zone: p.zone }; sim.ents.set(e.id, e); return e; };
  const R = Math.random, seen = []; Math.random = () => 0.999;
  try { for (let k = 1; k <= FLOOR; k++) { sim.damage(foe(), 1e6, p, false, 'power'); seen.push(p.dry); } } finally { Math.random = R; }
  ok(seen.slice(0, FLOOR - 1).every((d, i) => d === i + 1) && seen[FLOOR - 1] === 0, 'the kill path counts dry kills on the killer and a piece of gear resets it', `dry after each kill: ${seen.join(',')}`);
  const onGround = [...sim.loot.values()].filter(l => isGear(l.item)).length; ok(onGround === 1, 'that one piece lies on the ground', `${onGround}`);
  p.dry = 7; const s = JSON.parse(JSON.stringify(sim.serialize(p))); const q = sim.addPlayer('p2', 'U', 0, 'archer', { cls: 'archer', name: 'U', look: 0, level: 5 }); sim.restore(q, s);
  ok(s.dry === 7 && q.dry === 7, 'a save keeps the dry count', `saved ${s.dry}, restored ${q.dry}`); }
console.log(bad ? `\n${bad} loot check(s) FAILED` : '\nall loot checks pass'); process.exit(bad ? 1 : 0);
