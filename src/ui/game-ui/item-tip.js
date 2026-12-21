// An item's tooltip: its name and kind, quality, needs, bonuses, set, and what a click does here.
import { isWantedForArmoury } from '../../../shared/armoury.js';
import { BOOK_STACK, bookSkill } from '../../../shared/books.js';
import {
  FAM_MANY,
  FAM_NAME,
  GEMS,
  SOCKETS,
  gemDesc,
  gemGradeName,
  gemId,
  gemLive,
  gemWhere,
  isGem,
  isSocketItem,
} from '../../../shared/gems.js';
import { isLocked } from '../../../shared/item-lock.js';
import {
  BASES,
  RARITY,
  SETS,
  STONES,
  STONE_STACK,
  TIER_COL,
  buyPrice,
  isStack,
  itemLines,
  itemName,
  itemQuality,
  openAffixSlots,
  qualityTier,
  sellPrice,
  setCounts,
} from '../../../shared/items.js';
import { ACTIVE, CLASSES, ELEMENTS, WAYS } from '../../../shared/skills.js';
import { lockTipHtml } from '../item-lock.js';
import { esc } from './dom.js';
import { bookText } from './gem-menus.js';
import { BOOK_COLOR } from './icons.js';
import { isDark } from './theme.js';
import { uiState } from './ui-state.js';

// Dark fantasy: hovering an item shows its own stats only; click it in the bag and choose "Compare with
// current" to see it beside what you wear, with what would change. Classic and High fantasy keep comparing on hover.
export const ALWAYS_COMPARES = !isDark;

const TIER_TEXT = {
  1: 'the top fifth',
  2: 'the second fifth',
  3: 'the middle',
  4: 'the fourth fifth',
  5: 'the bottom fifth',
};

// an affix's tier (shared/items.js affixTier): T1 the top fifth of what it could roll on that item, T5 the bottom
export function tierTag(tier) {
  if (!tier) return '';
  const title = `Tier ${tier} of 5: ${TIER_TEXT[tier]} of what it could roll`;
  return `<i class="ttier" style="--tc:${TIER_COL[tier]}" title="${title}">T${tier}</i>`;
}

const SEPARATOR = '<div class="tsep"></div>';

const gemOf = item => (isGem(item) ? GEMS[gemId(item)] : null);
const socketOf = item => (isSocketItem(item) ? SOCKETS[item.base] : null);
const setOf = item => item.set && SETS[item.set];

// mode: where the item is shown ('inv', 'equipped', 'stash', 'sell', 'buy', 'anvil', 'socketed', 'reward');
// compares: whether its quality is set against what you wear
export const itemTipHtml = (item, mode, compares = true) =>
  [
    titleHtml(item),
    descriptionHtml(item),
    qualityHtml(item, compares && mode !== 'equipped'),
    needsHtml(item),
    SEPARATOR + itemLines(item).map(lineHtml).join(''),
    setHtml(item),
    item.look ? `<div class="tlook">Look of ${esc(item.look.name || 'another item')}</div>` : '',
    lockTipHtml(item),
    armouryHtml(item, mode),
    footHtml(item, mode, compares),
  ].join('');

function nameColor(item) {
  if (item.slot === 'stone') return STONES[item.base]?.col;
  const special = gemOf(item) || socketOf(item);
  if (special) return special.col;
  if (bookSkill(item)) return BOOK_COLOR;
  return setOf(item) ? setOf(item).color : RARITY[item.rarity].color;
}

function titleHtml(item) {
  const grade = isGem(item) ? ` · Grade ${gemGradeName(item)}` : '';
  const count = item.qty > 1 ? ` ×${item.qty}` : '';
  const title = `<div class="tn" style="color:${nameColor(item)}">${esc(itemName(item))}${grade}${count}</div>`;
  return `${title}<div class="tr">${kindText(item)}</div>`;
}

function kindText(item) {
  if (item.slot === 'potion') return 'Potion';
  if (item.slot === 'stone') return `Crafting stone · stacks up to ${STONE_STACK}`;
  if (isGem(item)) return gemKindText(item);
  if (isSocketItem(item)) return 'Gem socket · stacks';
  const skill = bookSkill(item);
  if (skill) return `Skill book · ${CLASSES[ACTIVE[skill].cls].name} · stacks up to ${BOOK_STACK}`;
  return `${setOf(item) ? 'Set' : RARITY[item.rarity].name} ${BASES[item.base]?.label || ''}`;
}

function gemKindText(item) {
  const id = gemId(item);
  const family = GEMS[id].fam;
  const setAside = gemLive(id) ? '' : 'Set aside for now, it does nothing · ';
  if (!family) return `${setAside}Skill gem · goes into a skill's socket`;
  const limit = FAM_MANY.has(family) ? '' : ' · one per skill';
  return `${setAside}${FAM_NAME[family]}${limit} · ${gemWhere(id)}`;
}

function descriptionHtml(item) {
  const box = text => `${SEPARATOR}<div class="ta">${text}</div>`;
  if (isGem(item)) return box(esc(gemDesc(item)));
  if (isSocketItem(item)) return box(esc(socketOf(item).desc));
  const skill = bookSkill(item);
  return skill ? box(bookText(skill)) : '';
}

// its quality, and against what you wear in that slot
function qualityHtml(item, compares) {
  const quality = itemQuality(item);
  if (quality == null) return '';
  const worn = compares && uiState.me?.equip?.[item.slot];
  const wornQuality = worn && worn.uid !== item.uid ? itemQuality(worn) : null;
  const change = wornQuality == null ? 0 : quality - wornQuality;
  const arrow = change > 0 ? '▲' : '▼';
  const changeHtml = change
    ? ` <small class="${change > 0 ? 'up' : 'down'}">${arrow} ${Math.abs(change)}% vs worn</small>`
    : '';
  const perfect = quality >= 100 ? ' · Perfect' : '';
  const line = `<div class="tqual q-${qualityTier(quality)}">Quality ${quality}%${perfect}${changeHtml}</div>`;
  const open = openAffixSlots(item);
  if (!open) return line;
  return `${line}<div class="tq">${open} empty affix slot${open > 1 ? 's' : ''} · a Graftstone fills one</div>`;
}

function needsHtml(item) {
  if (isStack(item)) return '';
  const me = uiState.me;
  const need = (isMet, text) => `<div class="tq ${isMet ? '' : 'bad'}">${text}</div>`;
  const hasLevel = !isGem(item) && !isSocketItem(item);
  const level = hasLevel ? need(!me || me.level >= item.lvl, `Requires Level ${item.lvl}`) : '';
  if (item.cls === 'any') return level;
  return level + need(!me || item.cls === me.cls, `${CLASSES[item.cls].name} only`);
}

function lineHtml(line) {
  if (line.special) return `<div class="tleg">${esc(line.t)}</div>`;
  const color = line.el ? ` style="color:${(ELEMENTS[line.el] || WAYS[line.el]).col}"` : '';
  const max = line.max == null ? '' : ` <span class="tmax${line.q >= 1 ? ' top' : ''}">(max ${line.max})</span>`;
  return `<div class="${line.base ? 'tb' : 'ta'}"${color}>${tierTag(line.tier)}${esc(line.t)}${max}</div>`;
}

// the set: its pieces (the ones you wear lit) and its bonuses (the ones you have lit)
function setHtml(item) {
  const set = setOf(item);
  if (!set) return '';
  const equip = uiState.me?.equip;
  const count = setCounts(equip)[item.set] || 0;
  const pieces = Object.entries(set.pieces).map(
    ([slot, name]) => `<div class="tsp ${equip?.[slot]?.set === item.set ? 'on' : ''}">${esc(name)}</div>`,
  );
  const bonuses = Object.entries(set.text).map(
    ([need, text]) => `<div class="tsb ${count >= +need ? 'on' : ''}">(${need}) ${esc(text)}</div>`,
  );
  const title = `<div class="tset" style="color:${set.color}">${esc(set.name)} (${count}/${pieces.length})</div>`;
  return SEPARATOR + title + pieces.join('') + bonuses.join('');
}

function armouryHtml(item, mode) {
  const isYours = mode === 'inv' || mode === 'sell' || mode === 'stash';
  const isWanted = isYours && uiState.me && isWantedForArmoury(uiState.me, item);
  return isWanted ? '<div class="tarms">Captain Hale still needs one of these</div>' : '';
}

// the price, or what a click does with the item here
function footHtml(item, mode, compares) {
  if (mode === 'buy') return `${SEPARATOR}<div class="tprice">Buy: ${buyPrice(item)} gold</div>`;
  if (mode === 'sell' && !isLocked(item)) {
    return `${SEPARATOR}<div class="tprice">Sells for ${sellPrice(item)} gold · right-click to sell</div>`;
  }
  const hint = hintText(item, mode, compares);
  return hint ? `<div class="thint">${hint}</div>` : '';
}

function hintText(item, mode, compares) {
  if (mode === 'socketed') return 'Click to take it out (it goes back to your bag)';
  if (mode === 'stash') return 'Right-click to take it into your bag · drag it to the bag or onto an item';
  return mode === 'inv' ? bagHintText(item, compares) : '';
}

function bagHintText(item, compares) {
  const isAtStash = uiState.vendor?.kind === 'stash';
  if (isGem(item)) return 'Open Skills (K), click an empty socket on a skill and choose this gem';
  if (isSocketItem(item)) return 'Open Skills (K) and click a locked socket on a skill to open it with this';
  if (bookSkill(item) && !isAtStash) return 'Right-click to read it';
  if (item.slot === 'stone') return stoneHintText(item);
  const isPotion = item.slot === 'potion';
  if (isAtStash) return isPotion ? 'Potions stay on your belt' : 'Right-click to put it in the stash';
  const compareHint = !ALWAYS_COMPARES && !compares && !isPotion ? 'Click to compare · ' : '';
  return `${compareHint}Right-click to ${isPotion ? 'drink' : 'equip'} · drag to the ground to drop`;
}

function stoneHintText(item) {
  const how = isDark ? 'Click, then Use on an item, or drag' : 'Drag';
  const keep = item.base === 'seal' ? ', then choose the affix to keep' : '';
  return `${how} onto an item, in your bag or worn${keep} · onto a stack of the same stone to join them`;
}
