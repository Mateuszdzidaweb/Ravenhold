// npm run items:md [out.md] — writes items.md (every item type, tier and rarity, with pictures and stat ranges)
// at the project root, straight from shared/items.js via shared/item-catalogue.js, so it always matches the game.
import { writeFileSync } from 'node:fs';
import { catalogue, RARITIES, AFFIXES, POTIONS, TIERS, affixRange, affixText, NAME_POOLS } from '../shared/item-catalogue.js';

const out = process.argv[2] || new URL('../items.md', import.meta.url).pathname;
const pic = (url, w = 48) => url ? `<img src="public${url}" width="${w}" alt="">` : '—';
const n0 = v => Number(v).toLocaleString('en-GB');
const ITEMS = catalogue();
const L = [
  '# Ravenhold items', '',
  '<!-- Generated from shared/items.js by `npm run items:md`. Edit the items there, then run it again. The same data is on /dashboard. -->', '',
  `**${ITEMS.length} item types** · ${TIERS.length} tiers each (named by item level) · ${RARITIES.length} rarities · ${Object.keys(AFFIXES).length} affixes · ${ITEMS.length * TIERS.length * RARITIES.length} type × tier × rarity combinations`, '',
  'Every item is rolled when it drops: its type and item level fix the name and base stats, its rarity multiplies them and decides how many random affixes it gets. The ranges below are exactly what the generator can roll.', '',
  '## Rarity', '',
  '| Rarity | Share of dropped items | Affixes | Base stats | Affix values | Price |', '|---|---|---|---|---|---|',
  ...RARITIES.map((R, r) => `| **${R.name}** | ${R.dropPct < 1 ? R.dropPct.toFixed(2) : R.dropPct.toFixed(1)}%${r === 3 ? ` (1 in ${Math.round(100 / R.dropPct)})` : ''} | ${R.affixes[0]}–${R.affixes[1]} | ×${R.baseMul} | ×${R.affMul} | ×${R.value} |`),
  '', 'A normal creature drops an item 12% of the time; an elite always drops one and has a 25% chance of a second. Item Rarity found raises the odds of everything above Normal. Every item has at least one affix.', '',
  '## Item types', '',
  '| | Item | Slot | Class | Base stats (item level 1) |', '|---|---|---|---|---|',
  ...ITEMS.map(T => { const b = T.base; return `| ${pic(T.rarities[3].icon, 40)} | [${T.label}](#${T.label.toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-')}) | ${T.slotLabel} | ${T.clsLabel} | ${[b.dmg && `Damage ${b.dmg[0]}–${b.dmg[1]}`, b.aps && `${b.aps}/s`, b.range && `${b.range} m`, b.armor && `Armour ${b.armor}`, b.block && `Block ${b.block}%`, b.life && `Life +${b.life}, Mana +${b.mana}`].filter(Boolean).join(', ') || '—'} |`; }),
  '',
];
for (const T of ITEMS) {
  const b = T.base;
  L.push(`## ${T.label}`, '', `${T.slotLabel} · ${T.clsLabel}${T.hands ? ` · ${T.hands}-handed` : ''}${b.range ? ` · range ${b.range} m · ${b.aps} attacks per second` : ''}${b.block ? ` · ${b.block}% chance to block` : ''}`, '');
  L.push('| ' + T.rarities.map(R => R.name).join(' | ') + ' |', '|' + T.rarities.map(() => ':---:').join('|') + '|', '| ' + T.rarities.map(R => pic(R.icon, 72)).join(' | ') + ' |',
    '| ' + T.rarities.map(R => `${R.affixes[0] === R.affixes[1] ? R.affixes[0] : R.affixes[0] + '–' + R.affixes[1]} affix${R.affixes[1] === 1 ? '' : 'es'}, base ×${R.baseMul}`).join(' | ') + ' |', '');
  const key = T.tiers[0].rarities[0].dmg ? 'dmg' : T.tiers[0].rarities[0].armor ? 'armor' : T.tiers[0].rarities[0].life ? 'life' : null;
  if (key) {
    L.push(`**${key === 'dmg' ? 'Damage' : key === 'life' ? 'Life and Mana' : 'Armour'} by tier** (at the lowest → highest item level of the tier)`, '', `| | Tier | Item level | ${RARITIES.map(R => R.name).join(' | ')} | Price (Normal → Legendary) |`, '|---|---|---|' + RARITIES.map(() => '---|').join('') + '---|');
    for (const t of T.tiers) L.push(`| ${pic(t.icon, 32)} | ${t.name} | ${t.lo}–${t.hi} | ${t.rarities.map(c => key === 'dmg' ? `${c.dmg[0]} → ${c.dmg[1]} <br><sub>${c.dps[0]}–${c.dps[1]} dps</sub>` : key === 'life' ? `${c.life[0]} → ${c.life[1]} <br><sub>mana ${c.mana[0]} → ${c.mana[1]}</sub>` : `${c.armor[0]} → ${c.armor[1]}`).join(' | ')} | ${n0(t.rarities[0].price[0])}–${n0(t.rarities[0].price[1])} → ${n0(t.rarities[3].price[0])}–${n0(t.rarities[3].price[1])} |`);
  } else {
    L.push('**Names by tier**', '', '| Tier | Item level | Price (Normal → Legendary) |', '|---|---|---|');
    for (const t of T.tiers) L.push(`| ${t.name} | ${t.lo}–${t.hi} | ${n0(t.rarities[0].price[0])}–${n0(t.rarities[0].price[1])} → ${n0(t.rarities[3].price[0])}–${n0(t.rarities[3].price[1])} |`);
  }
  L.push('', `**Affixes it can roll** (${T.pool.length}; Unique values ×1.25, Legendary ×1.5)`, '', '| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |', '|---|---|---|---|---|');
  for (const k of T.pool) L.push(`| ${AFFIXES[k].label('#')} | ${[1, 8, 15].map(l => affixText(k, affixRange(k, l, 1))).join(' | ')} | ${affixText(k, affixRange(k, 15, 3))} |`);
  L.push('');
}
L.push('## Potions', '', '| Potion | Effect | Price | Stack |', '|---|---|---|---|', ...Object.values(POTIONS).map(P => `| ${P.name} | ${P.desc} | ${P.price} gold | ${P.stack} |`), '');
L.push('## Names', '', 'Normal items use the tier name. Rare items take a random first and second word, Uniques add a suffix to the tier name, Legendaries take a name from the list.', '',
  `- **Rare, first word:** ${NAME_POOLS.rareFirst.join(', ')}`, `- **Rare, second word:** ${NAME_POOLS.rareSecond.join(', ')}`, `- **Unique suffix:** ${NAME_POOLS.uniqueSuffix.join(', ')}`, `- **Legendary:** ${NAME_POOLS.legendary.join(', ')}`, '');
writeFileSync(out, L.join('\n'));
console.log(`wrote ${out}: ${ITEMS.length} item types`);
