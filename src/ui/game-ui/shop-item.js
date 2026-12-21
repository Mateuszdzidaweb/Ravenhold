// The item chosen in a shop (Dark fantasy): its picture, rarity and slot, quality, its numbers against what you wear in
// that slot, its affixes, and Buy.
import { bookSkill } from '../../../shared/books.js';
import { SOCKETS, gemDesc, gemGradeName } from '../../../shared/gems.js';
import {
  BASES,
  POTION_TIERS,
  RARITY,
  beltCap,
  buyPrice,
  canEquip,
  forged,
  itemLines,
  itemName,
  itemQuality,
} from '../../../shared/items.js';
import { ACTIVE, CLASSES, ELEMENTS, WAYS } from '../../../shared/skills.js';
import { esc } from './dom.js';
import { GLYPHS, glyph, icon } from './icons.js';
import { art } from './item-cells.js';
import { tierTag } from './item-tip.js';

export const SLOT_NAME = {
  weapon: 'Weapon',
  offhand: 'Shield',
  helmet: 'Head',
  body: 'Body',
  gloves: 'Hands',
  boots: 'Feet',
  legs: 'Legs',
  amulet: 'Neck',
  ring: 'Finger',
  belt: 'Waist',
  potion: 'Potion',
};

// goods sold only on a dev server, for testing
const isTestItem = item => item.slot === 'gem' || item.slot === 'socket' || item.slot === 'book';

export const shopName = item => (item.slot === 'gem' ? `${itemName(item)} ${gemGradeName(item)}` : itemName(item));

const rarityOf = item => RARITY[item.rarity | 0];

export const isTooHigh = (item, me) => item.slot === 'potion' && me.level < item.lvl;

export function cannotUse(item, me) {
  if (item.slot === 'potion') return isTooHigh(item, me);
  return !isTestItem(item) && !canEquip(item, me.cls, me.level);
}

const averageDamage = stats => (stats.dmgMin + stats.dmgMax) / 2;

// The rows below compare the item with the one you wear: worn is null when that has no such number.
function row(picture, label, { worn, chosen, change = null, decimals = 0 }) {
  return { picture, label, worn: worn ?? '—', chosen, change, decimals };
}

function weaponRows(item, worn) {
  const now = forged(item);
  const before = worn ? forged(worn) : null;
  const hasDamage = before?.dmgMin != null;
  const speed = worn?.stats?.aps;
  return [
    row(icon('sword1'), 'Damage', {
      worn: hasDamage ? `${before.dmgMin}–${before.dmgMax}` : null,
      chosen: `${now.dmgMin}–${now.dmgMax}`,
      change: hasDamage ? Math.round(averageDamage(now) - averageDamage(before)) : null,
    }),
    row(glyph(GLYPHS.bolt), 'Attacks/s', {
      worn: speed?.toFixed(2),
      chosen: item.stats.aps.toFixed(2),
      change: speed == null ? null : item.stats.aps - speed,
      decimals: 2,
    }),
  ];
}

function armourRow(item, worn) {
  const armour = forged(item).armor;
  const before = worn ? forged(worn).armor : null;
  return row(icon('shield'), 'Armour', {
    worn: before,
    chosen: armour,
    change: before == null ? null : armour - before,
  });
}

function blockRow(block, worn) {
  const before = worn?.stats?.block;
  return row(icon('shield'), 'Block', {
    worn: before == null ? null : before + '%',
    chosen: block + '%',
    change: before == null ? null : block - before,
  });
}

// a necklace's or ring's own Life and Mana
function jewelRows(item, worn) {
  const own = forged(item).imp;
  const before = worn ? forged(worn).imp : null;
  const compare = (picture, label, key) =>
    row(glyph(picture), label, {
      worn: before ? before[key] : null,
      chosen: own[key],
      change: before ? own[key] - before[key] : null,
    });
  return [compare(GLYPHS.heart, 'Life', 'life'), compare(GLYPHS.drop, 'Mana', 'mana')];
}

function qualityRow(item, worn) {
  const quality = itemQuality(item);
  const before = worn ? itemQuality(worn) : null;
  return row(glyph(GLYPHS.star), 'Quality', {
    worn: before == null ? null : before + '%',
    chosen: quality + '%',
    change: before == null ? null : quality - before,
  });
}

function comparisonRows(item, worn) {
  const base = BASES[item.base] || {};
  const rows = [];
  if (item.stats?.dmgMin != null) rows.push(...weaponRows(item, worn));
  if (base.armor) rows.push(armourRow(item, worn));
  if (base.block) rows.push(blockRow(base.block, worn));
  if (forged(item).imp) rows.push(...jewelRows(item, worn));
  if (itemQuality(item) != null) rows.push(qualityRow(item, worn));
  return rows;
}

function changeHtml(change, decimals) {
  if (change == null) return '';
  if (Math.abs(change) < 1e-9) return '<i class="d0">±0</i>';
  const isBetter = change > 0;
  return `<i class="${isBetter ? 'up' : 'dn'}">${isBetter ? '+' : '−'}${Math.abs(change).toFixed(decimals)}</i>`;
}

function comparisonHtml(item, me) {
  if (item.slot === 'potion' || isTestItem(item)) return '';
  const rows = comparisonRows(item, me.equip?.[item.slot]);
  if (!rows.length) return '';
  const lines = rows.map(
    ({ picture, label, worn, chosen, change, decimals }) =>
      `<tr><td>${picture}${label}</td><td>${worn}</td><td><b>${chosen}</b>${changeHtml(change, decimals)}</td></tr>`,
  );
  return `<table class="sh-cmp"><tr><th>Stat</th><th>Equipped</th><th>Selected</th></tr>${lines.join('')}</table>`;
}

function textLines(item) {
  if (item.slot === 'potion') return [];
  if (item.slot === 'book') return itemLines(item);
  if (item.slot === 'gem') return [{ t: gemDesc(item) }];
  if (item.slot === 'socket') return [{ t: SOCKETS[item.base]?.desc || '' }];
  return itemLines(item).filter(line => !line.base);
}

function lineHtml(line) {
  if (line.special) return `<div class="tleg">${esc(line.t)}</div>`;
  const color = line.el ? ` style="color:${(ELEMENTS[line.el] || WAYS[line.el]).col}"` : '';
  return `<div${color}>${tierTag(line.tier)}${esc(line.t)}</div>`;
}

function linesHtml(item) {
  const lines = textLines(item);
  return lines.length ? `<div class="sh-aff">${lines.map(lineHtml).join('')}</div>` : '';
}

function potionHtml(item, me) {
  if (item.slot !== 'potion') return '';
  const kind = item.base === 'hp_potion' ? 'healing' : 'mana';
  const size = me.ptier?.[item.base];
  const yourSize = size ? ` Your size now: <b>${POTION_TIERS[size - 1].size}</b>.` : '';
  return `<p class="sh-pot">${esc(itemLines(item)[0].t)}.</p><p class="sh-pot dim">Your belt holds ${beltCap(
    me.equip,
    item.base,
  )} ${kind} potions. Buying a bigger bottle makes it your size: the potions you find come in it too.${yourSize}</p>`;
}

function whyNot(item, me) {
  if (item.slot === 'potion') return isTooHigh(item, me) ? `Bottles this size from level ${item.lvl}.` : '';
  if (item.cls !== 'any' && item.cls !== me.cls) return `${CLASSES[item.cls]?.name} only: you can't wear it.`;
  return item.lvl > me.level ? `Requires level ${item.lvl}.` : '';
}

function kindHtml(item) {
  if (item.slot === 'potion') return 'Potion';
  if (item.slot === 'gem') return `Skill gem · Grade ${gemGradeName(item)} · Test stock`;
  if (item.slot === 'socket') return 'Gem socket · Test stock';
  if (item.slot === 'book') return `Skill book · ${CLASSES[ACTIVE[bookSkill(item)]?.cls]?.name || ''} · Test stock`;
  const { color, name } = rarityOf(item);
  const rarity = item.set ? 'Set' : name;
  return `<span style="color:${color}">${rarity}</span> · ${SLOT_NAME[item.slot] || ''} · Level ${item.lvl}`;
}

function buyNote(item) {
  if (item.slot === 'potion') return 'It goes on your belt.';
  if (item.slot === 'book') {
    return 'It goes into your bag. Right-click it there, or use Read a book in Skills (K). Sold only on a dev server, for testing.';
  }
  if (isTestItem(item)) {
    return 'It goes into your bag. Open Skills (K) and click a socket under a skill to use it. Sold only on a dev server, for testing.';
  }
  return 'It goes into your bag. New stock when you gain a level.';
}

function buyHtml(item, me) {
  const price = buyPrice(item);
  const amount = price.toLocaleString('en-US');
  const canAfford = me.gold >= price;
  const isDisabled = !canAfford || isTooHigh(item, me);
  return `<div class="sh-price"><span>Price</span><b class="${canAfford ? '' : 'bad'}">${icon(
    'gold',
  )}${amount}</b></div>
    <button class="sh-buy"${isDisabled ? ' disabled' : ''}>${
    canAfford ? `Buy for ${amount} gold` : 'Not enough gold'
  }</button>
    <p class="sh-fine">${buyNote(item)}</p>`;
}

function headHtml(item) {
  const quality = isTestItem(item) ? null : itemQuality(item);
  const color = item.slot === 'potion' ? '#f0e2bc' : rarityOf(item).color;
  return `<div class="sh-head"><div><h3 style="color:${color}">${esc(shopName(item))}</h3>
    <p class="sh-kind">${kindHtml(item)}</p></div>${
    quality == null ? '' : `<span class="sh-q">Quality ${quality}%</span>`
  }</div>`;
}

export function chosenItemHtml(item, me, isPotionShop) {
  if (!item) return '<div class="sh-none">Choose an item to see it here.</div>';
  const why = whyNot(item, me);
  return `<div class="sh-show${isPotionShop ? ' herb' : ''}"><div class="sh-big">${art(item)}</div></div>
    <div class="sh-det">${headHtml(item)}
    ${comparisonHtml(item, me)}
    ${linesHtml(item)}${potionHtml(item, me)}
    ${why ? `<p class="sh-why">${why}</p>` : ''}
    ${buyHtml(item, me)}</div>`;
}
