// npm run items:md [out.md] — writes items.md (every item type, tier and rarity, with pictures and stat ranges)
// at the project root, straight from shared/items.js via shared/item-catalogue.js, so it always matches the game.
import { writeFileSync } from 'node:fs';
import {
  catalogue,
  RARITIES,
  AFFIXES,
  POTIONS,
  TIERS,
  affixRange,
  affixText,
  NAME_POOLS,
} from '../shared/item-catalogue.js';

const out = process.argv[2] || new URL('../items.md', import.meta.url).pathname;
const pic = (url, w = 48) => (url ? `<img src="public${url}" width="${w}" alt="">` : '—');
const n0 = v => Number(v).toLocaleString('en-GB');
const ITEMS = catalogue();

const L = [
  '# Ravenhold items',
  '',
  '<!-- Generated from shared/items.js by `npm run items:md`. Edit the items there, then run it again. The same data is on /dashboard. -->',
  '',
  `**${ITEMS.length} item types** · ${TIERS.length} tiers each (named by item level) · ${RARITIES.length} rarities · ${
    Object.keys(AFFIXES).length
  } affixes · ${ITEMS.length * TIERS.length * RARITIES.length} type × tier × rarity combinations`,
  '',
  'Every item is rolled when it drops: its type and item level fix the name and base stats, its rarity multiplies them and decides how many random affixes it gets. The ranges below are exactly what the generator can roll.',
  '',
  '## Rarity',
  '',
  '| Rarity | Share of dropped items | Affixes | Base stats | Affix values | Price |',
  '|---|---|---|---|---|---|',
  ...RARITIES.map(
    (rarity, index) =>
      `| **${rarity.name}** | ${rarity.dropPct < 1 ? rarity.dropPct.toFixed(2) : rarity.dropPct.toFixed(1)}%${
        index === 3 ? ` (1 in ${Math.round(100 / rarity.dropPct)})` : ''
      } | ${rarity.affixes[0]}–${rarity.affixes[1]} | ×${rarity.baseMul} | ×${rarity.affMul} | ×${rarity.value} |`,
  ),
  '',
  'A normal creature drops an item 12% of the time; an elite always drops one and has a 25% chance of a second. Item Rarity found raises the odds of everything above Normal. Every item has at least one affix.',
  '',
  '## Item types',
  '',
  '| | Item | Slot | Class | Base stats (item level 1) |',
  '|---|---|---|---|---|',
  ...ITEMS.map(T => {
    const base = T.base;
    return `| ${pic(T.rarities[3].icon, 40)} | [${T.label}](#${T.label
      .toLowerCase()
      .replace(/[^a-z0-9 -]/g, '')
      .replace(/ /g, '-')}) | ${T.slotLabel} | ${T.clsLabel} | ${
      [
        base.dmg && `Damage ${base.dmg[0]}–${base.dmg[1]}`,
        base.aps && `${base.aps}/s`,
        base.range && `${base.range} m`,
        base.armor && `Armour ${base.armor}`,
        base.block && `Block ${base.block}%`,
        base.life && `Life +${base.life}, Mana +${base.mana}`,
      ]
        .filter(Boolean)
        .join(', ') || '—'
    } |`;
  }),
  '',
];

for (const T of ITEMS) {
  const base = T.base;
  L.push(
    `## ${T.label}`,
    '',
    `${T.slotLabel} · ${T.clsLabel}${T.hands ? ` · ${T.hands}-handed` : ''}${
      base.range ? ` · range ${base.range} m · ${base.aps} attacks per second` : ''
    }${base.block ? ` · ${base.block}% chance to block` : ''}`,
    '',
  );
  L.push(
    '| ' + T.rarities.map(rarity => rarity.name).join(' | ') + ' |',
    '|' + T.rarities.map(() => ':---:').join('|') + '|',
    '| ' + T.rarities.map(rarity => pic(rarity.icon, 72)).join(' | ') + ' |',
    '| ' +
      T.rarities
        .map(
          rarity =>
            `${
              rarity.affixes[0] === rarity.affixes[1] ? rarity.affixes[0] : rarity.affixes[0] + '–' + rarity.affixes[1]
            } affix${rarity.affixes[1] === 1 ? '' : 'es'}, base ×${rarity.baseMul}`,
        )
        .join(' | ') +
      ' |',
    '',
  );
  let key;
  if (T.tiers[0].rarities[0].dmg) {
    key = 'dmg';
  } else if (T.tiers[0].rarities[0].armor) {
    key = 'armor';
  } else if (T.tiers[0].rarities[0].life) {
    key = 'life';
  } else {
    key = null;
  }
  if (key) {
    L.push(
      `**${
        key === 'dmg' ? 'Damage' : key === 'life' ? 'Life and Mana' : 'Armour'
      } by tier** (at the lowest → highest item level of the tier)`,
      '',
      `| | Tier | Item level | ${RARITIES.map(rarity => rarity.name).join(' | ')} | Price (Normal → Legendary) |`,
      '|---|---|---|' + RARITIES.map(() => '---|').join('') + '---|',
    );
    for (const tier of T.tiers) {
      L.push(
        `| ${pic(tier.icon, 32)} | ${tier.name} | ${tier.lo}–${tier.hi} | ${tier.rarities
          .map(rarity => {
            if (key === 'dmg') {
              return `${rarity.dmg[0]} → ${rarity.dmg[1]} <br><sub>${rarity.dps[0]}–${rarity.dps[1]} dps</sub>`;
            }
            return key === 'life'
              ? `${rarity.life[0]} → ${rarity.life[1]} <br><sub>mana ${rarity.mana[0]} → ${rarity.mana[1]}</sub>`
              : `${rarity.armor[0]} → ${rarity.armor[1]}`;
          })
          .join(' | ')} | ${n0(tier.rarities[0].price[0])}–${n0(tier.rarities[0].price[1])} → ${n0(
          tier.rarities[3].price[0],
        )}–${n0(tier.rarities[3].price[1])} |`,
      );
    }
  } else {
    L.push('**Names by tier**', '', '| Tier | Item level | Price (Normal → Legendary) |', '|---|---|---|');
    for (const tier of T.tiers) {
      L.push(
        `| ${tier.name} | ${tier.lo}–${tier.hi} | ${n0(tier.rarities[0].price[0])}–${n0(
          tier.rarities[0].price[1],
        )} → ${n0(tier.rarities[3].price[0])}–${n0(tier.rarities[3].price[1])} |`,
      );
    }
  }
  L.push(
    '',
    `**Affixes it can roll** (${T.pool.length}; Unique values ×1.25, Legendary ×1.5)`,
    '',
    '| Affix | Item level 1 | Item level 8 | Item level 15 | Legendary, level 15 |',
    '|---|---|---|---|---|',
  );
  for (const k of T.pool) {
    L.push(
      `| ${AFFIXES[k].label('#')} | ${[1, 8, 15].map(l => affixText(k, affixRange(k, l, 1))).join(' | ')} | ${affixText(
        k,
        affixRange(k, 15, 3),
      )} |`,
    );
  }
  L.push('');
}

L.push(
  '## Potions',
  '',
  '| Potion | Effect | Price | Stack |',
  '|---|---|---|---|',
  ...Object.values(POTIONS).map(
    potion => `| ${potion.name} | ${potion.desc} | ${potion.price} gold | ${potion.stack} |`,
  ),
  '',
);

L.push(
  '## Names',
  '',
  'Normal items use the tier name. Rare items take a random first and second word, Uniques add a suffix to the tier name, Legendaries take a name from the list.',
  '',
  `- **Rare, first word:** ${NAME_POOLS.rareFirst.join(', ')}`,
  `- **Rare, second word:** ${NAME_POOLS.rareSecond.join(', ')}`,
  `- **Unique suffix:** ${NAME_POOLS.uniqueSuffix.join(', ')}`,
  `- **Legendary:** ${NAME_POOLS.legendary.join(', ')}`,
  '',
);

writeFileSync(out, L.join('\n'));
console.log(`wrote ${out}: ${ITEMS.length} item types`);
