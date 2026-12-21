// In-game interface: character/inventory, vendors, active skill tree, passive tree, hotbar, tooltips, drag & drop.
// The UI never changes game state itself — every action is a request to the server.
import {
  armourCode,
  forgeGlints,
  beltCap,
  POTION_TIERS,
  genPotion,
  potionTier,
  MATS,
  canSalvage,
  salvageYield,
  forgeMats,
  STONES,
  STONE_STACK,
  isStack,
  stoneFits,
  randomAffixes,
  STASH_SIZE,
  STASH_TABS,
  STASH_TAB_COST,
  canStash,
  affixTier,
  TIER_COL,
  RES_CAP,
} from '../../shared/items.js';
import { BOUNTY, contractText } from '../../shared/bounty.js';
import {
  SLOTS,
  RARITY,
  BASES,
  POTIONS,
  isJewel,
  itemLines,
  canEquip,
  sellPrice,
  buyPrice,
  FORGE,
  upOf,
  forgeChance,
  forgeCost,
  canForge,
  itemName,
  forged,
  SETS,
  setCounts,
  LEGENDARIES,
  AFFIXES,
  itemQuality,
  qualityTier,
  canReroll,
  rerollCost,
  openAffixSlots,
} from '../../shared/items.js';
import {
  ATTR,
  armourDR,
  REGIONS,
  ALL_REGIONS,
  TREE_W,
  TREE_H,
  MEDALLION,
  ATTR_PICK,
  routeTo,
  canRefund,
  refundCost,
  nodeStats,
  CLASSES,
  ACTIVE,
  STAMINA,
  maxRank,
  rankReq,
  rankPower,
  rankName,
  POINT_RANKS,
  M_RANK,
  P_RANK,
  skillMult,
  skillRadius,
  PASSIVES,
  canAllocate,
  STAT_LABEL,
  ELEMENTS,
  PATHS,
  PATH_LEVELS,
  canPickPath,
  pathsWaiting,
  MASTERY,
  MASTERY_PICKS,
  WAYS,
  pathEls,
  pathName,
  ROOT_SKILL,
  CAPSTONE_PICKS,
  respecCost,
  hasTreePicks,
} from '../../shared/skills.js';
import { INV_SIZE, BAR_KEYS } from '../../shared/sim.js';
import {
  GEMS,
  SOCKETS,
  GRADES,
  DEV_PRICE,
  FAM_NAME,
  FAM_MANY,
  devStock,
  gemDescFor,
  gemFam,
  gemFits,
  gemId,
  gemLive,
  gemWhere,
  isGem,
  isSocketItem,
  gemDesc,
  gemGradeName,
  gemMods,
  liveGems,
  NO_GEMS,
} from '../../shared/gems.js';
import { isWantedForArmoury } from '../../shared/armoury.js';
import { lastingStats } from '../../shared/quests.js';
import { VENDORS } from '../../shared/world.js';
import { WAYSTONES, litWays } from '../../shared/waystones.js';
import { BOOK_STACK, bookChance, bookCount, bookSkill, bookStock } from '../../shared/books.js';
import { renderStats, updateVitals } from './character-stats.js';
import { KEY_SLOTS, onKeysChange, slotKeyLabel } from './key-bindings.js';
import {
  UI_SIZES,
  currentUiSize,
  placeFromSave,
  placeToSave,
  setUiSize,
  startUiScale,
  toUi,
  uiHeight,
  uiScale,
  uiWidth,
} from './ui-scale.js';
import { createPreview } from '../render/preview.js';
import { itemPictureUrl } from '../render/item-models.js';
import { createSocial } from './social.js';
import { createStandings } from './standings.js';
import { createGlamourDesk } from './glamour.js';
import { lockBadgeHtml, lockMenuButton, lockMessage, lockTipHtml } from './item-lock.js';
import { isLocked } from '../../shared/item-lock.js';
import { legendIconUrl } from '../../shared/item-icons.js';
import { THEME } from '../theme.js';
import { passiveIcon, passiveNode } from './passive-art.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const el = (tag, cls, html) => {
  const element = document.createElement(tag);
  if (cls) element.className = cls;
  if (html != null) element.innerHTML = html;
  return element;
};

// ---------------------------------------------------------------- icons (inline SVG)
const BOOK_COL = '#ffcf7a'; // a skill book's name

const ICON = {
  sword1:
    '<path d="M12 40 L34 14 L38 10 L36 16 L14 42Z" fill="#cfd4da" stroke="#222"/><path d="M10 34 L18 42" stroke="#b08a3a" stroke-width="4"/><path d="M8 44 L13 39" stroke="#5a3a22" stroke-width="5"/>',
  sword2:
    '<path d="M10 42 L36 10 L41 6 L39 12 L13 44Z" fill="#cfd4da" stroke="#222"/><path d="M6 32 L20 46" stroke="#b08a3a" stroke-width="5"/><path d="M4 47 L11 40" stroke="#5a3a22" stroke-width="6"/>',
  hammer:
    '<path d="M10 42 L30 20" stroke="#6a4a2a" stroke-width="5"/><rect x="24" y="6" width="18" height="16" rx="2" transform="rotate(45 33 14)" fill="#5a5c60" stroke="#222"/>',
  bow: '<path d="M14 6 Q40 24 14 42" fill="none" stroke="#8a5a2a" stroke-width="4"/><path d="M14 6 L14 42" stroke="#ddd" stroke-width="1"/><path d="M8 24 L40 24" stroke="#c9b18a" stroke-width="2"/><path d="M40 24 L34 20 L34 28Z" fill="#999"/>',
  crossbow:
    '<rect x="21" y="10" width="6" height="32" fill="#6a4a2a"/><path d="M6 16 Q24 6 42 16" fill="none" stroke="#555" stroke-width="4"/><path d="M6 16 L24 22 L42 16" stroke="#ddd" stroke-width="1" fill="none"/>',
  shield:
    '<path d="M24 5 L41 11 Q41 32 24 44 Q7 32 7 11Z" fill="#6a3a24" stroke="#aab" stroke-width="3"/><path d="M24 12 L24 36 M14 20 L34 20" stroke="#c9a24a" stroke-width="3"/>',
  body: '<path d="M14 8 L20 6 Q24 12 28 6 L34 8 L42 16 L36 22 L34 42 L14 42 L12 22 L6 16Z" fill="#6a6058" stroke="#222"/><path d="M14 26 L34 26" stroke="#3a3430" stroke-width="3"/>',
  helmet:
    '<path d="M10 30 Q10 8 24 8 Q38 8 38 30 L32 30 L32 40 L16 40 L16 30Z" fill="#7a7e84" stroke="#222"/><path d="M24 14 L24 34" stroke="#3a3c40" stroke-width="3"/>',
  boots:
    '<path d="M14 6 L26 6 L26 30 L40 34 L40 42 L12 42Z" fill="#4a3424" stroke="#222"/><path d="M14 18 L26 18" stroke="#2a1a10" stroke-width="3"/>',
  legs: '<path d="M12 6 L36 6 L38 43 L27 43 L24 20 L21 43 L10 43Z" fill="#4a3424" stroke="#222"/><path d="M12 11 L36 11 M24 11 L24 20" stroke="#2a1a10" stroke-width="2.5"/>',
  gloves:
    '<path d="M14 42 L14 20 Q14 14 18 14 L18 10 Q20 6 23 10 L24 8 Q27 5 29 9 L30 9 Q33 7 34 12 L34 22 L38 18 Q42 20 38 26 L32 42Z" fill="#5a4030" stroke="#222"/>',
  belt: '<path d="M4 20 Q24 15 44 20 L44 30 Q24 25 4 30Z" fill="#5a3a22" stroke="#1a0e06" stroke-width="1.5"/><path d="M6 23 Q24 18.5 42 23" fill="none" stroke="#8a6040" stroke-dasharray="2 2"/><rect x="17" y="15" width="14" height="16" rx="2" fill="none" stroke="#c9a24a" stroke-width="3"/><path d="M24 17 V29" stroke="#e8cf80" stroke-width="2"/><rect x="34" y="26" width="7" height="12" rx="1.5" fill="#4a2e1a" stroke="#1a0e06"/>',
  amulet:
    '<path d="M10 6 Q24 30 38 6" fill="none" stroke="#c9a24a" stroke-width="2"/><path d="M24 26 L32 34 L24 44 L16 34Z" fill="#b8323a" stroke="#f0d080" stroke-width="2"/>',
  ring: '<ellipse cx="24" cy="30" rx="15" ry="10" fill="none" stroke="#c9a24a" stroke-width="4"/><ellipse cx="24" cy="30" rx="15" ry="10" fill="none" stroke="#f0d080" stroke-width="1" stroke-dasharray="10 40"/><path d="M18 18 L24 12 L30 18 L24 24Z" fill="#b8323a" stroke="#f0d080" stroke-width="1.5"/>',
  hp_potion:
    '<g transform="translate(24 28) scale(.78) translate(-24 -26)"><path d="M20 6 H28 V14 Q38 19 38 29 Q38 42 24 42 Q10 42 10 29 Q10 19 20 14Z" fill="#5a0a0a" stroke="#222"/><path d="M13 29 Q24 25 35 29 Q35 39 24 39 Q13 39 13 29Z" fill="#e0302a"/><rect x="20" y="3" width="8" height="5" rx="1" fill="#7a5230"/></g>',
  hp_potion2:
    '<path d="M19 6 H29 V12 Q36 13 36 20 V38 Q36 44 30 44 H18 Q12 44 12 38 V20 Q12 13 19 12Z" fill="#5a0a0a" stroke="#222"/><path d="M14 25 H34 V38 Q34 42 30 42 H18 Q14 42 14 38Z" fill="#e0302a"/><rect x="18.5" y="2" width="11" height="6" rx="1.5" fill="#7a5230"/><path d="M16 17 V36" stroke="#fff6" stroke-width="2"/>',
  hp_potion3:
    '<path d="M18 7 H30 V12 Q45 18 45 31 Q45 47 24 47 Q3 47 3 31 Q3 18 18 12Z" fill="#5a0a0a" stroke="#222"/><path d="M6 30 Q24 24 42 30 Q42 44 24 44 Q6 44 6 30Z" fill="#e0302a"/><rect x="17" y="2" width="14" height="7" rx="2" fill="#7a5230"/><rect x="17" y="10" width="14" height="3" fill="#c9a24a"/><path d="M10 22 Q8 30 11 37" stroke="#fff6" stroke-width="2.5" fill="none"/>',
  mp_potion:
    '<g transform="translate(24 28) scale(.78) translate(-24 -26)"><path d="M20 6 H28 V14 Q38 19 38 29 Q38 42 24 42 Q10 42 10 29 Q10 19 20 14Z" fill="#0a1a4a" stroke="#222"/><path d="M13 29 Q24 25 35 29 Q35 39 24 39 Q13 39 13 29Z" fill="#3a6aff"/><rect x="20" y="3" width="8" height="5" rx="1" fill="#7a5230"/></g>',
  mp_potion2:
    '<path d="M19 6 H29 V12 Q36 13 36 20 V38 Q36 44 30 44 H18 Q12 44 12 38 V20 Q12 13 19 12Z" fill="#0a1a4a" stroke="#222"/><path d="M14 25 H34 V38 Q34 42 30 42 H18 Q14 42 14 38Z" fill="#3a6aff"/><rect x="18.5" y="2" width="11" height="6" rx="1.5" fill="#7a5230"/><path d="M16 17 V36" stroke="#fff6" stroke-width="2"/>',
  mp_potion3:
    '<path d="M18 7 H30 V12 Q45 18 45 31 Q45 47 24 47 Q3 47 3 31 Q3 18 18 12Z" fill="#0a1a4a" stroke="#222"/><path d="M6 30 Q24 24 42 30 Q42 44 24 44 Q6 44 6 30Z" fill="#3a6aff"/><rect x="17" y="2" width="14" height="7" rx="2" fill="#7a5230"/><rect x="17" y="10" width="14" height="3" fill="#c9a24a"/><path d="M10 22 Q8 30 11 37" stroke="#fff6" stroke-width="2.5" fill="none"/>',
  scrap:
    '<path d="M8 32 L20 26 L30 30 L18 36Z" fill="#8a847a" stroke="#222"/><path d="M8 32 L18 36 L18 41 L8 37Z" fill="#5a554e" stroke="#222"/><path d="M18 36 L30 30 L30 35 L18 41Z" fill="#6e6860" stroke="#222"/><path d="M22 20 L34 15 L42 19 L30 24Z" fill="#a8a296" stroke="#222"/><path d="M30 24 L42 19 L42 24 L30 29Z" fill="#7a746a" stroke="#222"/><path d="M14 14 L22 10 L27 14 L20 18Z" fill="#9a948a" stroke="#222"/>',
  gstone:
    '<path d="M24 4 L38 18 L24 44 L10 18Z" fill="#c8901a" stroke="#3a2600" stroke-width="1.5"/><path d="M24 4 L30 18 L24 44 L18 18Z" fill="#f2c84a"/><path d="M10 18 H38" stroke="#7a5208" stroke-width="1.5"/><path d="M24 8 L20 17" stroke="#fff6c0" stroke-width="2"/>',
  gold: '<ellipse cx="22" cy="30" rx="12" ry="6" fill="#a8801a"/><ellipse cx="22" cy="27" rx="12" ry="6" fill="#e0b84a"/><ellipse cx="28" cy="21" rx="11" ry="5.5" fill="#f0c860" stroke="#a8801a"/>',
  // skills
  attack:
    '<path d="M8 40 L34 10 M40 40 L14 10" stroke="#ddd" stroke-width="4"/><path d="M8 32 L16 40 M40 32 L32 40" stroke="#c9a24a" stroke-width="4"/>',
  heavy:
    '<path d="M10 38 L34 12" stroke="#ddd" stroke-width="6"/><path d="M30 8 L40 4 M38 16 L46 14 M34 10 L42 8" stroke="#ffb040" stroke-width="3"/>',
  cleave:
    '<path d="M6 30 Q24 2 42 30" fill="none" stroke="#ffd8a0" stroke-width="6"/><path d="M14 40 L30 18" stroke="#ccc" stroke-width="4"/>',
  slam: '<path d="M24 4 L24 26" stroke="#7a5a3a" stroke-width="5"/><rect x="14" y="20" width="20" height="10" fill="#666"/><path d="M4 42 L14 36 L22 42 L30 34 L44 42" stroke="#ffb060" stroke-width="3" fill="none"/>',
  leap: '<path d="M6 40 Q24 -4 40 32" fill="none" stroke="#ddd" stroke-width="3" stroke-dasharray="4 3"/><path d="M34 34 L42 32 L40 42 Z" fill="#ffb060"/><path d="M30 44 L46 44" stroke="#ffb060" stroke-width="3"/>',
  warcry:
    '<circle cx="24" cy="24" r="8" fill="#b8323a"/><path d="M24 4 L24 12 M24 36 L24 44 M4 24 L12 24 M36 24 L44 24 M10 10 L15 15 M38 38 L33 33 M38 10 L33 15 M10 38 L15 33" stroke="#ff6a4a" stroke-width="3"/>',
  whirl:
    '<path d="M24 24 m-16 0 a16 16 0 1 0 32 0 a12 12 0 1 0 -24 0 a8 8 0 1 0 16 0" fill="none" stroke="#ddd" stroke-width="3"/>',
  // the warrior's tree skills
  bash: '<path d="M14 8 L32 12 V26 Q32 38 23 42 Q14 38 14 26 Z" fill="#7a8ea0" stroke="#dde" stroke-width="2"/><path d="M34 18 L44 14 M36 26 L46 26 M34 34 L44 38" stroke="#ffe08a" stroke-width="3"/>',
  wall: '<path d="M6 10 L18 13 V24 Q18 33 12 36 Q6 33 6 24 Z M18 10 L30 13 V24 Q30 33 24 36 Q18 33 18 24 Z M30 10 L42 13 V24 Q42 33 36 36 Q30 33 30 24 Z" fill="#8ab0d0" stroke="#1a2a3a" stroke-width="1.5"/><path d="M4 42 L44 42" stroke="#ccc" stroke-width="3"/>',
  riposte:
    '<path d="M8 40 L36 12" stroke="#ddd" stroke-width="5"/><path d="M40 40 L12 12" stroke="#b8c8d8" stroke-width="5"/><circle cx="24" cy="26" r="5" fill="#ffe08a"/>',
  charge:
    '<path d="M4 26 L30 26" stroke="#ddd" stroke-width="4"/><path d="M26 16 L40 26 L26 36 Z" fill="#8ab0d0"/><path d="M4 14 L14 14 M4 38 L14 38 M2 20 L10 20 M2 32 L10 32" stroke="#c8b8a0" stroke-width="2"/>',
  unbreakable:
    '<path d="M24 4 L42 10 V24 Q42 38 24 44 Q6 38 6 24 V10 Z" fill="#f0d890" stroke="#5a4010" stroke-width="2"/><path d="M24 12 V36 M14 24 H34" stroke="#5a4010" stroke-width="3"/>',
  execute:
    '<path d="M10 40 L34 8" stroke="#ddd" stroke-width="6"/><path d="M26 8 L44 8 L40 20 Z" fill="#c04040"/><path d="M8 42 L16 36" stroke="#7a5a3a" stroke-width="4"/>',
  berserk:
    '<circle cx="24" cy="24" r="9" fill="#ff3a2a"/><path d="M24 2 L27 12 L21 12 Z M24 46 L21 36 L27 36 Z M2 24 L12 21 L12 27 Z M46 24 L36 27 L36 21 Z M8 8 L16 14 L12 18 Z M40 8 L36 18 L32 14 Z M8 40 L12 30 L16 34 Z M40 40 L32 34 L36 30 Z" fill="#ffb060"/>',
  // Earthbreaker: stone and molten gold
  fault:
    '<path d="M14 4 L14 18" stroke="#7a5a3a" stroke-width="4"/><rect x="7" y="14" width="14" height="8" fill="#777"/><path d="M14 24 L18 30 L15 34 L22 38 L20 42 L30 44 L44 46" stroke="#ff9a3a" stroke-width="3" fill="none"/><path d="M18 30 L24 28 M22 38 L28 36" stroke="#c86a20" stroke-width="1.6"/>',
  tremor:
    '<path d="M24 22 L18 30 L22 34 L16 42 M24 22 L30 30 L27 35 L33 42 M24 22 L24 44" stroke="#ffa040" stroke-width="2.4" fill="none"/><path d="M6 22 Q12 18 18 22 M30 22 Q36 18 42 22 M10 14 Q24 4 38 14" stroke="#c89a4a" stroke-width="2.4" fill="none"/>',
  roar: '<path d="M14 18 Q24 8 34 18 L32 30 Q24 36 16 30 Z" fill="#8a7458" stroke="#1a140c"/><path d="M19 22 L22 24 M29 22 L26 24 M20 29 Q24 26 28 29" stroke="#ffc060" stroke-width="2"/><path d="M6 12 Q2 24 6 36 M42 12 Q46 24 42 36 M10 16 Q7 24 10 32 M38 16 Q41 24 38 32" stroke="#e0b060" stroke-width="2" fill="none"/>',
  rift: '<ellipse cx="24" cy="34" rx="18" ry="8" fill="#3a2418"/><path d="M10 34 L18 31 L24 36 L31 31 L38 34" stroke="#ffb040" stroke-width="3" fill="none"/><path d="M18 28 Q16 18 22 12 Q22 20 26 22 Q28 14 32 16 Q30 24 28 30" fill="#ff6a1a"/><path d="M22 28 Q22 22 25 20 Q26 25 26 29" fill="#ffd27a"/>',
  spires:
    '<path d="M4 44 L10 22 L14 44 Z M14 44 L20 14 L26 44 Z M24 44 L30 8 L36 44 Z M34 44 L40 24 L44 44 Z" fill="#7a6a58" stroke="#1a140c"/><path d="M20 14 L22 26 M30 8 L32 22" stroke="#c8b090" stroke-width="1.2"/><path d="M2 45 L46 45" stroke="#ffa040" stroke-width="2"/>',
  titan:
    '<rect x="8" y="6" width="32" height="14" rx="2" fill="#c89a4a" stroke="#4a3418" stroke-width="1.5" opacity="0.9"/><path d="M24 20 L24 34" stroke="#e0c080" stroke-width="4"/><path d="M4 44 L12 38 L18 44 L24 36 L30 44 L36 38 L44 44" stroke="#ffb050" stroke-width="3" fill="none"/><path d="M12 2 L14 5 M24 0 L24 4 M36 2 L34 5" stroke="#ffd27a" stroke-width="1.6"/>',
  power:
    '<path d="M6 42 L38 10" stroke="#c9b18a" stroke-width="4"/><path d="M38 10 L30 12 L36 18Z" fill="#fff"/><circle cx="38" cy="10" r="7" fill="none" stroke="#ffd060" stroke-width="2"/>',
  multi:
    '<path d="M8 40 L40 8 M8 40 L44 24 M8 40 L24 4" stroke="#c9b18a" stroke-width="3"/><path d="M40 8 L34 10 L38 14Z M44 24 L38 22 L38 28Z M24 4 L20 10 L26 10Z" fill="#ddd"/>',
  explode:
    '<path d="M6 42 L26 22" stroke="#c9b18a" stroke-width="3"/><circle cx="32" cy="16" r="10" fill="#ff7a2a"/><circle cx="32" cy="16" r="5" fill="#ffe08a"/>',
  rain: '<path d="M10 4 L10 30 M20 8 L20 36 M30 2 L30 28 M40 10 L40 38" stroke="#c9b18a" stroke-width="2"/><path d="M6 30 L10 38 L14 30Z M16 36 L20 44 L24 36Z M26 28 L30 36 L34 28Z M36 38 L40 46 L44 38Z" fill="#ddd"/>',
  focus:
    '<path d="M4 24 Q24 6 44 24 Q24 42 4 24Z" fill="none" stroke="#9fdc7a" stroke-width="3"/><circle cx="24" cy="24" r="7" fill="#9fdc7a"/><circle cx="24" cy="24" r="3" fill="#123"/>',
  barrage:
    '<path d="M6 14 L40 14 M6 22 L40 22 M6 30 L40 30 M6 38 L40 38" stroke="#c9b18a" stroke-width="2"/><path d="M40 10 L46 14 L40 18Z M40 18 L46 22 L40 26Z M40 26 L46 30 L40 34Z M40 34 L46 38 L40 42Z" fill="#ddd"/>',
  roll: '<path d="M10 34 A14 14 0 1 1 34 34" fill="none" stroke="#ddd" stroke-width="4"/><path d="M34 34 L28 30 L36 26Z" fill="#ddd"/>',
};

// archer tree skills: the icon of their kind of shot, with the element's mark in the corner
const EL_MARK = {
  fire: '<path d="M37 28 Q46 35 42 42 Q39 47 34 45 Q29 42 33 36 Q34 39 36 39 Q34 34 37 28Z" fill="#ff8a3a" stroke="#2a1208"/>',
  lightning: '<path d="M39 27 L32 38 L37 38 L34 47 L43 34 L38 34 L42 27Z" fill="#c8d4ff" stroke="#141a30"/>',
  poison: '<path d="M38 28 Q45 37 45 41 Q45 46 38 46 Q31 46 31 41 Q31 37 38 28Z" fill="#a6b04a" stroke="#1a1c08"/>',
  frost:
    '<path d="M38 28 V46 M30 32 L46 42 M30 42 L46 32" stroke="#dce8ee" stroke-width="2.5"/><circle cx="38" cy="37" r="2.5" fill="#dce8ee"/>',
  // the warrior's ways: a shield for Bulwark, crossed blades for Fury, a cracked stone for Earthbreaker
  bulwark:
    '<path d="M38 27 L46 30 V38 Q46 44 38 47 Q30 44 30 38 V30 Z" fill="#8ab0d0" stroke="#101820"/><path d="M38 31 V43" stroke="#1c2a38" stroke-width="1.6"/>',
  fury: '<path d="M30 28 L46 46 M46 28 L30 46" stroke="#e8703a" stroke-width="3"/><path d="M30 28 L46 46 M46 28 L30 46" stroke="#fff1d0" stroke-width="1.2"/>',
  quake:
    '<path d="M31 30 L45 29 L47 40 L40 47 L30 43 Z" fill="#8a7458" stroke="#1a140c"/><path d="M38 29 L36 35 L40 38 L37 45 M36 35 L32 37 M40 38 L45 37" stroke="#ffb050" stroke-width="1.4" fill="none"/>',
};

// each tree skill has its own picture; the element's mark sits in the corner
const TREE_ICON = {
  larrow:
    '<path d="M6 42 L26 22" stroke="#c9b18a" stroke-width="3"/><path d="M26 22 L32 14 L28 16 L36 6 M32 14 L40 16 M30 18 L36 26" stroke="#c8d4ff" stroke-width="2.5" fill="none"/>',
  venom:
    '<path d="M6 42 L32 16" stroke="#c9b18a" stroke-width="3"/><path d="M32 16 L36 6 L40 12 L46 10 L38 20Z" fill="#a6b04a" stroke="#1a1c08"/><circle cx="34" cy="26" r="2.5" fill="#a6b04a"/><circle cx="30" cy="31" r="2" fill="#a6b04a"/>',
  iceshot:
    '<path d="M6 42 L22 26" stroke="#c9b18a" stroke-width="3"/><path d="M22 26 L30 18 L26 18Z" fill="#dce8ee"/><path d="M30 18 L42 8 M31 19 L45 16 M29 17 L36 4 M32 21 L44 24" stroke="#dce8ee" stroke-width="2"/>',
  incend:
    '<path d="M4 30 L44 18" stroke="#c9b18a" stroke-width="3"/><path d="M44 18 L36 15 L38 22Z" fill="#fff"/><path d="M10 34 Q12 26 16 30 Q18 24 22 28 Q24 20 28 26 Q32 18 34 24" fill="none" stroke="#ff8a3a" stroke-width="3"/>',
  vault:
    '<path d="M8 40 Q20 6 40 20" fill="none" stroke="#d9c08a" stroke-width="3" stroke-dasharray="4 3"/><path d="M40 20 L34 18 L38 25Z" fill="#d9c08a"/><path d="M4 44 Q6 36 10 40 Q12 32 16 38 Q18 34 20 44Z" fill="#ff8a3a"/>',
  rod: '<path d="M24 44 V10" stroke="#c9b18a" stroke-width="3"/><path d="M24 10 L20 18 L28 18Z" fill="#ddd"/><path d="M24 14 L12 8 L16 16 L6 14 M24 14 L36 8 L32 16 L42 14" stroke="#c8d4ff" stroke-width="2" fill="none"/><ellipse cx="24" cy="44" rx="10" ry="2.5" fill="#556"/>',
  gas: '<circle cx="16" cy="28" r="9" fill="#7a8030"/><circle cx="28" cy="22" r="11" fill="#8a9038"/><circle cx="32" cy="32" r="8" fill="#6a7028"/><path d="M6 8 L18 20" stroke="#c9b18a" stroke-width="2.5"/>',
  trap: '<ellipse cx="24" cy="32" rx="18" ry="7" fill="#3a4448" stroke="#dce8ee" stroke-width="2"/><path d="M10 30 L13 20 L16 30 M18 31 L22 18 L26 31 M28 31 L32 19 L35 30" fill="#dce8ee" stroke="#9fb4be"/>',
  kindle:
    '<path d="M24 44 Q8 34 16 18 Q18 28 22 24 Q20 12 30 4 Q28 16 36 22 Q40 32 34 40 Q30 44 24 44Z" fill="#e8823a"/><path d="M24 42 Q16 34 22 26 Q24 32 28 30 Q32 36 24 42Z" fill="#ffd27a"/>',
  mark: '<circle cx="22" cy="24" r="16" fill="none" stroke="#c8d4ff" stroke-width="2.5"/><circle cx="22" cy="24" r="8" fill="none" stroke="#c8d4ff" stroke-width="2"/><path d="M22 4 V14 M22 34 V44 M2 24 H12 M32 24 H42" stroke="#c8d4ff" stroke-width="2.5"/>',
  leech:
    '<path d="M24 6 C32 18 36 23 36 30 C36 38 30 43 24 43 C18 43 12 38 12 30 C12 23 16 18 24 6Z" fill="#a6b04a"/><path d="M24 22 C27 26 30 28 30 31 C30 35 27 37 24 37 C21 37 18 35 18 31 C18 28 21 26 24 22Z" fill="#9a0606"/>',
  ward: '<path d="M24 4 L40 10 Q40 30 24 44 Q8 30 8 10Z" fill="#46545a" stroke="#dce8ee" stroke-width="2.5"/><path d="M24 14 V34 M16 19 L32 29 M16 29 L32 19" stroke="#dce8ee" stroke-width="2"/>',
  meteor:
    '<circle cx="30" cy="30" r="10" fill="#c85a20"/><circle cx="30" cy="30" r="5" fill="#ffd27a"/><path d="M4 4 L22 22 M10 2 L24 16 M2 12 L18 26" stroke="#ff8a3a" stroke-width="3"/>',
  orb: '<circle cx="24" cy="24" r="11" fill="#2a3466" stroke="#c8d4ff" stroke-width="2.5"/><path d="M24 13 L20 22 L26 22 L22 33" stroke="#e8eeff" stroke-width="2.5" fill="none"/><path d="M8 8 L14 14 M40 8 L34 14 M8 40 L14 34 M40 40 L34 34" stroke="#8aa4ff" stroke-width="2"/>',
  contagion:
    '<circle cx="24" cy="24" r="7" fill="#8a9038"/><circle cx="10" cy="12" r="4" fill="#6a7028"/><circle cx="38" cy="12" r="4" fill="#6a7028"/><circle cx="10" cy="38" r="4" fill="#6a7028"/><circle cx="38" cy="38" r="4" fill="#6a7028"/><path d="M18 18 L13 15 M30 18 L35 15 M18 30 L13 35 M30 30 L35 35" stroke="#a6b04a" stroke-width="2"/>',
  nova: '<circle cx="24" cy="24" r="6" fill="#dce8ee"/><path d="M24 2 V12 M24 36 V46 M2 24 H12 M36 24 H46 M8 8 L15 15 M40 8 L33 15 M8 40 L15 33 M40 40 L33 33" stroke="#dce8ee" stroke-width="3"/>',
  phoenix:
    '<path d="M4 40 Q16 30 24 32 Q20 22 28 14 Q30 24 36 22 Q34 12 44 6 Q42 22 34 30 Q28 36 18 38Z" fill="#e8823a"/><path d="M14 36 Q22 32 28 30" stroke="#ffd27a" stroke-width="2" fill="none"/>',
  storm:
    '<path d="M8 18 Q8 8 18 10 Q22 2 32 6 Q42 6 40 16 Q46 22 38 24 H12 Q4 24 8 18Z" fill="#3a4466"/><path d="M22 24 L16 36 L22 36 L18 46 M32 24 L28 32 L33 32 L30 40" stroke="#c8d4ff" stroke-width="2.5" fill="none"/>',
  swarm:
    // Plague Swarm: a knot of flies
    '<circle cx="24" cy="26" r="7" fill="#5a6424"/><circle cx="12" cy="14" r="3.2" fill="#3e4618"/><circle cx="36" cy="12" r="3.2" fill="#3e4618"/><circle cx="8" cy="30" r="2.6" fill="#3e4618"/><circle cx="40" cy="30" r="2.8" fill="#3e4618"/><circle cx="22" cy="42" r="2.6" fill="#3e4618"/><circle cx="34" cy="40" r="2.4" fill="#3e4618"/><path d="M14 17 L19 21 M34 15 L29 20 M11 29 L17 27 M37 29 L31 27 M23 39 L24 33 M32 38 L29 32" stroke="#a6b04a" stroke-width="1.6"/><circle cx="24" cy="26" r="2.5" fill="#c8e050"/>',
  blizzard:
    '<path d="M8 14 Q8 4 18 6 Q24 0 34 4 Q44 6 40 14Z" fill="#46545a"/><path d="M12 20 L8 30 M22 18 L18 30 M32 20 L28 32 M40 18 L36 28 M16 34 L13 42 M28 36 L25 44" stroke="#dce8ee" stroke-width="2"/>',
};

const KIND_ICON = {
  single: 'power',
  fork: 'power',
  cone: 'power',
  pierce: 'power',
  multishot: 'multi',
  groundAoe: 'explode',
  zone: 'rain',
  buff: 'focus',
  barrage: 'barrage',
};

const BASE_ICON = { ...ICON };

// (the warrior's tree skills keep their own drawn pictures, with their way's mark)
for (const [id, skill] of Object.entries(ACTIVE)) {
  if (skill.el) {
    ICON[id] =
      (TREE_ICON[id] || (skill.cls === 'warrior' && BASE_ICON[id]) || BASE_ICON[KIND_ICON[skill.kind]] || '') +
      EL_MARK[skill.el];
  }
}

// painted potion bottles (the art: public/img/potions/<hp|mp>_<1|2|3>.webp, 128 px, transparent; Dark fantasy only):
// small = the pear flask, medium = the square bottle, large = the big round flask. Inside the same SVG frame as the
// drawn icons, so every place that sizes an icon (belt, bag, shop, rewards, tooltips) sizes these too.
// <base><tier>_empty: the drained bottle (the belt with none left)
const POTION_ART = /^(hp|mp)_potion([23]?)(_empty)?$/;

export const icon = k => {
  const P = THEME.id === 'dark' && POTION_ART.exec(k);
  return P
    ? `<svg class="pot-art" viewBox="0 0 48 48"><image href="/img/potions/${P[1]}_${P[2] || 1}${
        P[3] || ''
      }.webp" x="0" y="0" width="48" height="48"/></svg>`
    : `<svg viewBox="0 0 48 48">${ICON[k] || ''}</svg>`;
};

// skills with a painted icon (the art: public/img/skills/<id>.webp, 256 px, transparent); the rest keep their drawn
// one. Used wherever a skill's icon sits in HTML (the tree, the hotbar, the skill cards, loadouts, drag ghosts)
const SKILL_ART = new Set([
  'power',
  'explode',
  'incend',
  'larrow',
  'kindle',
  'vault',
  'multi',
  'meteor',
  'rod',
  'phoenix',
  'mark',
  'rain',
  'orb',
  'storm',
  'gas',
  'venom',
  'leech',
  'barrage',
  'contagion',
  'trap',
  'ward',
  'iceshot',
  'nova',
  'blizzard',
  ...(THEME.id === 'dark'
    ? [
        'heavy',
        'bash',
        'slam',
        'wall',
        'riposte',
        'charge',
        'unbreakable',
        'cleave',
        'leap',
        'warcry',
        'whirl',
        'execute',
        'berserk',
        'fault',
        'tremor',
        'roar',
        'rift',
        'spires',
        'titan',
      ]
    : []),
]);

// the warrior's painted icons (the art, Heavy Strike and all three ways), Dark fantasy only // (Plague Swarm, which
// replaced Toxic Bloom, has a drawn icon until it gets painted art; bloom.webp is unused)
export const skillIcon = s =>
  SKILL_ART.has(s) ? `<img class="skart" src="/img/skills/${s}.webp" alt="" draggable="false">` : icon(s);

// small line/solid glyphs for the Dark fantasy HUD and windows (inherit currentColor)
const MI = {
  shield: '<path d="M24 4 L41 10 Q41 32 24 44 Q7 32 7 10Z" fill="currentColor"/>',
  coin: '<circle cx="24" cy="24" r="17" fill="currentColor"/><circle cx="24" cy="24" r="9" fill="#0b0a08" opacity=".5"/>',
  flame:
    '<path d="M24 3 C31 13 37 18 37 28 A13 13 0 0 1 11 28 C11 21 16 17 18 12 C18 19 22 21 23 21 C22 15 22 9 24 3Z" fill="currentColor"/>',
  portal:
    '<ellipse cx="24" cy="24" rx="12.5" ry="19" fill="none" stroke="currentColor" stroke-width="3.5"/><path d="M24 12 Q33 17 29 26 Q25 33 19 28 Q15 23 21 20.5 Q25 19.5 25.5 23" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>',
  helm: '<path d="M8 30 Q8 7 24 7 Q40 7 40 30 L34 30 L33 41 L15 41 L14 30Z" fill="currentColor"/><path d="M24 11 V33 M15 24 H33" stroke="#0008" stroke-width="3"/>',
  swords:
    '<path d="M9 40 L35 9 L39 8 L38 12 L12 42Z M39 40 L13 9 L9 8 L10 12 L36 42Z" fill="currentColor"/><path d="M6 33 L15 42 M42 33 L33 42" stroke="currentColor" stroke-width="4"/>',
  laurel:
    '<path d="M24 43 C11 38 6 25 10 9 M24 43 C37 38 42 25 38 9" fill="none" stroke="currentColor" stroke-width="2.5"/><g fill="currentColor"><ellipse cx="9" cy="16" rx="3" ry="6" transform="rotate(-25 9 16)"/><ellipse cx="10" cy="27" rx="3" ry="6" transform="rotate(-45 10 27)"/><ellipse cx="16" cy="36" rx="3" ry="6" transform="rotate(-65 16 36)"/><ellipse cx="39" cy="16" rx="3" ry="6" transform="rotate(25 39 16)"/><ellipse cx="38" cy="27" rx="3" ry="6" transform="rotate(45 38 27)"/><ellipse cx="32" cy="36" rx="3" ry="6" transform="rotate(65 32 36)"/></g>',
  pvp: '<path d="M24 4 L41 10 Q41 32 24 44 Q7 32 7 10Z" fill="currentColor" opacity=".35"/><path d="M14 34 L34 12 M34 34 L14 12" stroke="currentColor" stroke-width="4"/>',
  heart:
    '<path d="M24 41 C10 31 5 23 5 16 C5 9 10 5 16 5 C20 5 23 8 24 11 C25 8 28 5 32 5 C38 5 43 9 43 16 C43 23 38 31 24 41Z" fill="currentColor"/>',
  drop: '<path d="M24 4 C32 16 38 23 38 31 C38 39 32 44 24 44 C16 44 10 39 10 31 C10 23 16 16 24 4Z" fill="currentColor"/>',
  crest:
    '<path d="M24 2 L30 20 L24 46 L18 20Z" fill="currentColor"/><path d="M2 24 L20 20 L24 24 L20 28Z M46 24 L28 20 L24 24 L28 28Z" fill="currentColor" opacity=".7"/>',
  castle:
    '<path d="M6 44 V18 L10 14 L14 18 V24 H18 V12 L24 4 L30 12 V24 H34 V18 L38 14 L42 18 V44 H29 V34 Q24 28 19 34 V44Z" fill="currentColor"/>',
  help: '<circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" stroke-width="3"/><path d="M18 18 Q18 11 24 11 Q31 11 31 17 Q31 22 25 24 V29" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><circle cx="25" cy="36" r="2.6" fill="currentColor"/>',
  chev: '<path d="M14 18 L24 28 L34 18" fill="none" stroke="currentColor" stroke-width="4"/>',
  social:
    '<circle cx="17" cy="16" r="7" fill="currentColor"/><circle cx="32" cy="18" r="6" fill="currentColor" opacity=".7"/><path d="M4 40 Q5 26 17 26 Q29 26 30 40Z" fill="currentColor"/><path d="M31 38 Q31 28 26 26 Q30 24 33 25 Q43 26 44 38Z" fill="currentColor" opacity=".7"/>',
  search:
    '<circle cx="20" cy="20" r="12" fill="none" stroke="currentColor" stroke-width="4"/><path d="M29 29 L41 41" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>',
  user: '<circle cx="24" cy="15" r="9" fill="currentColor"/><path d="M8 44 Q8 27 24 27 Q40 27 40 44Z" fill="currentColor"/>',
  bag: '<path d="M10 18 Q10 12 16 12 H32 Q38 12 38 18 L41 42 H7Z" fill="currentColor"/><path d="M17 12 Q17 5 24 5 Q31 5 31 12" fill="none" stroke="currentColor" stroke-width="3"/><path d="M16 24 H32" stroke="#0008" stroke-width="3"/>',
  chest:
    '<path d="M6 20 Q6 8 24 8 Q42 8 42 20Z" fill="currentColor" opacity=".8"/><rect x="6" y="20" width="36" height="20" fill="currentColor"/><rect x="21" y="18" width="6" height="9" fill="#0009"/>',
  tree: '<circle cx="24" cy="10" r="5" fill="currentColor"/><circle cx="10" cy="36" r="5" fill="currentColor"/><circle cx="38" cy="36" r="5" fill="currentColor"/><path d="M24 10 L10 36 H38Z" fill="none" stroke="currentColor" stroke-width="3"/>',
  rotate:
    '<path d="M38 18 A15 15 0 1 0 39 30" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/><path d="M40 8 L39 19 L28 17" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
  move: '<path d="M24 4 L30 11 H26 V22 H37 V18 L44 24 L37 30 V26 H26 V37 H30 L24 44 L18 37 H22 V26 H11 V30 L4 24 L11 18 V22 H22 V11 H18Z" fill="currentColor"/>',
  lock: '<rect x="11" y="21" width="26" height="21" rx="3" fill="currentColor"/><path d="M16 21 V15 Q16 7 24 7 Q32 7 32 15 V21" fill="none" stroke="currentColor" stroke-width="4"/>',
  up: '<path d="M24 8 L38 24 H29 V40 H19 V24 H10Z" fill="currentColor"/>',
  grid: '<rect x="6" y="6" width="15" height="15" rx="2" fill="currentColor"/><rect x="27" y="6" width="15" height="15" rx="2" fill="currentColor"/><rect x="6" y="27" width="15" height="15" rx="2" fill="currentColor"/><rect x="27" y="27" width="15" height="15" rx="2" fill="currentColor"/>',
  star: '<path d="M24 4 L29 18 L44 18 L32 27 L37 42 L24 33 L11 42 L16 27 L4 18 L19 18Z" fill="currentColor"/>',
  gem: '<path d="M12 8 H36 L44 20 L24 44 L4 20Z" fill="currentColor"/><path d="M4 20 H44 M18 8 L14 20 L24 44 L34 20 L30 8" fill="none" stroke="#0007" stroke-width="2"/>',
  boot: '<path d="M14 4 H28 V28 L42 32 Q44 34 44 38 V42 H10 V30Z" fill="currentColor"/>',
  bolt: '<path d="M28 2 L10 28 H22 L18 46 L38 18 H26Z" fill="currentColor"/>',
  snow: '<g stroke="currentColor" stroke-width="3.5" stroke-linecap="round" fill="none"><path d="M24 4 V44 M6.7 14 L41.3 34 M6.7 34 L41.3 14"/><path d="M18 8 L24 13 L30 8 M18 40 L24 35 L30 40 M7 21 L12.5 18 L9.5 11 M41 27 L35.5 30 L38.5 37 M7 27 L12.5 30 L9.5 37 M41 21 L35.5 18 L38.5 11"/></g>',
  info: '<circle cx="24" cy="24" r="19" fill="none" stroke="currentColor" stroke-width="3"/><circle cx="24" cy="14.5" r="2.6" fill="currentColor"/><path d="M24 21 V35" stroke="currentColor" stroke-width="4" stroke-linecap="round"/>',
};

const ui = path => `<svg class="mi" viewBox="0 0 48 48">${path}</svg>`;
// the bottom bar's painted icons (the pictures; Dark fantasy only)
export const hudIc = n => `<img class="hic" src="/img/hud/${n}.webp" alt="" draggable="false">`;
const HUD_IC = { helm: 'character', laurel: 'passives' };

export function createGameUI({
  send,
  notify,
  getHover,
  getMe,
  getSocial = () => ({ myCh: 0, chList: [], chCap: 32 }),
}) {
  const S = {
    me: null,
    vendor: null,
    open: { inv: false, skills: false, passives: false, social: false, standings: false },
    drag: null,
  };
  // the Esc menu's Settings (Dark fantasy): UI size, graphics, loot, and the sound sliders (src/main.js)
  const setBox = THEME.id === 'dark' ? el('div', 'esc-set') : null;
  const NEW_HUD = document.documentElement.classList.contains('world-dark');
  if (NEW_HUD) startUiScale();
  const root = el('div', 'gui');
  document.body.appendChild(root);

  // ---------------- tooltip
  const tip = el('div', 'tip');
  document.body.appendChild(tip);
  const tip2 = el('div', 'tip tip2');
  document.body.appendChild(tip2);
  function moveTo(element, x, y) {
    element.style.left = x + 'px';
    element.style.top = y + 'px';
  }
  // beside the pointer, turned to its other side at the screen's edge; what you wear now (tip2) beside that
  function placeTip(event) {
    const pointerX = toUi(event.clientX);
    const width = tip.offsetWidth;
    const fitsOnTheRight = pointerX + 18 + width <= uiWidth() - 8;
    const x = fitsOnTheRight ? pointerX + 18 : pointerX - width - 18;
    const y = Math.min(toUi(event.clientY) + 14, uiHeight() - tip.offsetHeight - 8);
    moveTo(tip, x, y);

    if (tip2.style.display !== 'block') return;
    const besideX = x - tip2.offsetWidth - 8;
    moveTo(tip2, besideX < 8 ? x + width + 8 : besideX, y);
  }
  // the character sheet's Offence and Defence boxes (in the side panel)
  const statBoxes = (me, st) => `
        <div class="box"><h4>${ui(MI.swords)}Offence</h4>${statRow(
    icon('sword1'),
    'Damage',
    `${st.dmgMin} – ${st.dmgMax}`,
  )}${statRow(ui(MI.bolt), 'Attacks/s', st.aps)}${statRow(
    ui(MI.bolt),
    'Attack speed',
    `+${st.asBonus ?? 0}%`,
  )}${statRow(ui(MI.star), 'Crit', `${st.crit}% (×${st.critMulti}%)`)}${statRow(
    ui(MI.boot),
    'Move speed',
    st.ms,
  )}${statRow(ui(MI.boot), 'Stamina', `${Math.floor(me.st ?? st.maxSt)} / ${st.maxSt} (+${st.stRegen}/s)`)}</div>
        <div class="box"><h4>${ui(MI.pvp)}Defence / Utility</h4>${statRow(
    ui(MI.heart),
    'Life',
    `${me.hp ?? ''} / ${st.maxHp}`,
  )}${statRow(icon('shield'), 'Armour', st.armor)}${statRow(icon('shield'), 'Block', st.block + '%')}${['frost', 'fire']
    .map(el =>
      statRow(
        ui(MI.star),
        `${el === 'frost' ? 'Frost' : 'Fire'} resistance`,
        `${st.res?.[el] || 0}%${
          (st.resRaw?.[el] || 0) > (st.res?.[el] || 0)
            ? ` <small title="capped at ${RES_CAP}%">(${st.resRaw[el]}%, max ${RES_CAP})</small>`
            : ''
        }`,
      ),
    )
    .join('')}${statRow(ui(MI.gem), 'Item rarity', '+' + st.mf + '%')}${statRow(
    icon('gold'),
    'Gold found',
    '+' + st.gf + '%',
  )}${statRow(
    icon('belt'),
    'Potion belt',
    `${beltCap(me.equip, 'hp_potion')} healing · ${beltCap(me.equip, 'mp_potion')} mana`,
  )}</div>`;
  // the character sheet: attributes, with what each gives you now (hover)
  const attributeBonus = {
    str: v =>
      `+${Math.round(v * ATTR.str.life)} Life · +${(v * ATTR.str.armorPct).toFixed(0)}% Armour · +${(
        v * ATTR.str.meleeDmg
      ).toFixed(1)}% melee damage`,
    dex: v =>
      `+${(v * ATTR.dex.rangedDmg).toFixed(1)}% bow damage · +${(v * ATTR.dex.asPct).toFixed(1)}% attack speed · +${(
        v * ATTR.dex.crit
      ).toFixed(1)}% crit`,
    int: v => `+${(v * ATTR.int.elDmg).toFixed(1)}% elemental damage · +${v * ATTR.int.mana} mana`,
  };
  const attrBox = st => {
    if (st.str == null) return '';
    return `<div class="box attrs"><h4>${ui(MI.laurel)}Attributes</h4>${['str', 'dex', 'int']
      .map(
        k =>
          `<div class="arow" title="${ATTR[k].desc} (per point)"><span>${ATTR[k].name}</span><b>${
            st[k]
          }</b><em>${attributeBonus[k](st[k])}</em></div>`,
      )
      .join('')}</div>`;
  };
  // the character sheet: what gear adds to each element, and the set bonuses and Legendary effects you have
  const elementsBox = st => {
    const rows = Object.entries(ELEMENTS)
      .filter(([el]) => st.elDmg?.[el] || st.elPen?.[el] || st.elSkills?.[el])
      .map(
        ([el, E]) =>
          `<div class="srow"><span style="color:${E.col}">${E.name}</span><b>${[
            st.elDmg[el] ? `+${st.elDmg[el]}%` : '',
            st.elPen[el] ? `pen ${st.elPen[el]}%` : '',
            st.elSkills[el] ? `+${st.elSkills[el]} skills` : '',
          ]
            .filter(Boolean)
            .join(' · ')}</b></div>`,
      );
    const extra = [
      st.ignDur && `Ignites +${st.ignDur}% longer`,
      st.chillEff && `Chill +${st.chillEff}% stronger`,
      st.psnCap && `+${st.psnCap} poison stacks`,
      st.chains && `Arcs +${st.chains}`,
      st.statusDur && `Statuses +${st.statusDur}% longer`,
    ].filter(Boolean);
    return rows.length || extra.length
      ? `<div class="box"><h4>${ui(MI.star)}Elements</h4>${rows.join('')}${extra
          .map(t => `<div class="srow"><span>${t}</span></div>`)
          .join('')}</div>`
      : '';
  };
  const specialBox = st => {
    const L = Object.keys(st.leg || {})
      .map(id => LEGENDARIES[id])
      .filter(Boolean);
    const sets = Object.entries(st.sets || {}).filter(([id]) => SETS[id]);
    if (!L.length && !sets.length) return '';
    return `<div class="box"><h4>${ui(MI.crest)}Set &amp; Legendary</h4>${sets
      .map(
        ([id, n]) =>
          `<div class="srow"><span style="color:${SETS[id].color}">${SETS[id].name}</span><b>${n}/${
            Object.keys(SETS[id].pieces).length
          }</b></div>` +
          Object.entries(SETS[id].text)
            .map(([need, t]) => `<div class="srow sbon ${n >= +need ? 'on' : ''}"><span>(${need}) ${t}</span></div>`)
            .join(''),
      )
      .join('')}${L.map(l => `<div class="srow sleg"><span><b>${l.name}</b>: ${l.desc}</span></div>`).join('')}</div>`;
  };
  // what each number on the stats panel means and where it comes from, on hover
  function statTip(k) {
    const me = S.me;
    const stats = me?.stats;
    if (!stats) return '';
    const T = (name, val, desc, col = '#e8c890') =>
      `<div class="tn" style="color:${col}">${name}</div>${
        val ? `<div class="tq">${val}</div>` : ''
      }<div class="tsep"></div><div class="ta cur-tip">${desc}</div>`;
    const archer = me.cls === 'archer';
    const dr = Math.round(armourDR(stats.armor, me.level) * 100);
    if (k.startsWith('attr-')) {
      const key = k.slice(5);
      const total = attributeBonus[key](stats[key]);
      return T(
        ATTR[key].name,
        `<b>${stats[key]}</b> points · ${total}`,
        `${ATTR[key].desc} (per point). Your class gains some every level; gear and passives add more.`,
      );
    }
    if (k.startsWith('el-')) {
      const el = k.slice(3);
      const element = ELEMENTS[el];
      return T(
        element.name,
        `<b>+${stats.elDmg[el]}%</b> damage`,
        `How much more ${element.name.toLowerCase()} damage your ${element.name.toLowerCase()} skills deal: gear with ${element.name.toLowerCase()} damage, plus Intelligence (+${
          ATTR.int.elDmg
        }% to every element per point).`,
        element.col,
      );
    }
    if (k.startsWith('pen-')) {
      const element = ELEMENTS[k.slice(4)];
      return T(
        `${element.name} penetration`,
        `<b>${stats.elPen[k.slice(4)]}%</b>`,
        `Your ${element.name.toLowerCase()} hits ignore this much of a creature's ${element.name.toLowerCase()} resistance.`,
        element.col,
      );
    }
    if (k.startsWith('skl-')) {
      const element = ELEMENTS[k.slice(4)];
      return T(
        `${element.name} skills`,
        `<b>+${stats.elSkills[k.slice(4)]}</b> levels`,
        `Added to the level of every ${element.name.toLowerCase()} skill you have, past what you've spent on it.`,
        element.col,
      );
    }
    if (k.startsWith('res-')) {
      const el = k.slice(4);
      return T(
        `${ELEMENTS[el].name} resistance`,
        `<b>${stats.res[el]}%</b>${
          stats.resRaw[el] > stats.res[el] ? ` (${stats.resRaw[el]}% from gear, capped)` : ''
        }`,
        `Takes this much off the ${el} damage you take. It can't go above ${RES_CAP}%.`,
        ELEMENTS[el].col,
      );
    }
    const D = {
      life: [
        'Life',
        `<b>${me.hp ?? stats.maxHp}</b> of ${stats.maxHp}`,
        'At 0 you fall and wake in town. It grows with your level; gear and passives add more. Healing potions and life on hit bring it back.',
        '#e86a5a',
      ],
      stamina: [
        'Stamina',
        `<b>${Math.floor(me.st ?? stats.maxSt)}</b> of ${stats.maxSt}, +${stats.stRegen} a second`,
        `Rolling (Space) spends it. It starts filling again a moment after your last roll. Gear can raise both numbers.`,
        '#8fd46a',
      ],
      armour: [
        'Armour',
        `<b>${stats.armor}</b>`,
        `Takes about <b>${dr}%</b> off physical hits from a level ${me.level} creature (less against stronger ones; at most 75%). It comes from your worn armour, and Strength adds ${ATTR.str.armorPct}% per point.`,
      ],
      dmg: [
        'Damage',
        `<b>${stats.dmgMin} – ${stats.dmgMax}</b> a hit`,
        `Your ${archer ? 'bow' : 'weapon'}'s damage plus flat damage from gear, raised by % damage and by ${
          archer ? 'Dexterity (bows)' : 'Strength (melee)'
        }. Skills multiply it.`,
      ],
      aps: [
        'Attacks / sec',
        `<b>${stats.aps}</b>`,
        "How many basic attacks you make a second: your weapon's speed, raised by attack speed.",
      ],
      as: [
        'Attack speed',
        `<b>+${stats.asBonus ?? 0}%</b>`,
        `From gear, passives and Dexterity (+${ATTR.dex.asPct}% per point).`,
      ],
      crit: [
        'Critical chance',
        `<b>${stats.crit}%</b>`,
        `The chance a hit is critical. 5% to start, plus gear, passives and Dexterity (+${ATTR.dex.crit}% per point), at most 75%.`,
      ],
      critMulti: [
        'Critical damage',
        `<b>${stats.critMulti}%</b>`,
        'A critical hit deals this much of a normal hit: 150% to start, more from gear and passives.',
      ],
      ms: [
        'Move speed',
        `<b>${stats.ms}</b> m a second`,
        `Walking pace: 2.85 to start, faster with boots, necklaces, passives and set bonuses.${
          lastingStats(me).msPct ? ` Quests have made you ${lastingStats(me).msPct}% faster for good.` : ''
        }`,
      ],
      block: [
        'Block chance',
        `<b>${stats.block}%</b>`,
        archer ? 'Only shields block, and archers carry none.' : 'The chance a shield stops a hit. At most 60%.',
      ],
      mf: ['Item rarity', `<b>+${stats.mf}%</b>`, 'Raises the chance that what drops is Magic, Rare or better.'],
      gf: ['Gold found', `<b>+${stats.gf}%</b>`, 'More gold from creatures and chests.'],
      lifeOnHit: [
        'Life per hit',
        `<b>+${stats.lifeOnHit}</b> a hit`,
        'Life you get back with every hit you land (not from burning or poison). From weapons, gloves, necklaces and rings.',
        '#e86a5a',
      ],
      frzOnHit: [
        'Chance to freeze',
        `<b>${stats.frzOnHit}%</b> a hit`,
        'The chance that any hit you land freezes the enemy for 1.5 s, whatever the skill. A frozen enemy takes 50% more from every hit, and breaks like ice if it dies frozen. From weapons, gloves, necklaces and rings.',
        '#9ac8e8',
      ],
      ignOnHit: [
        'Chance to ignite',
        `<b>${stats.ignOnHit}%</b> a hit`,
        'The chance that any hit you land sets the enemy burning, whatever the skill. From weapons, gloves, necklaces and rings.',
        '#e8904a',
      ],
      psnOnHit: [
        'Chance to poison',
        `<b>${stats.psnOnHit}%</b> a hit`,
        'The chance that any hit you land poisons the enemy (a stack), whatever the skill. From weapons, gloves, necklaces and rings.',
        '#a8b04a',
      ],
      shockOnHit: [
        'Chance to shock',
        `<b>${stats.shockOnHit}%</b> a hit`,
        'The chance that any hit you land Shocks the enemy, whatever the skill: it is stunned for half a second and the next hit on it deals 40% more. From weapons, gloves, necklaces and rings.',
        '#9ab8ff',
      ],
      manaOnHit: [
        'Mana per hit',
        `<b>+${stats.manaOnHit}</b> a hit`,
        'Mana you get back with every hit you land (not from burning or poison). From weapons, gloves, necklaces and rings.',
        '#6a9ae8',
      ],
      belt: [
        'Potion belt',
        `<b>${beltCap(me.equip, 'hp_potion')}</b> healing · <b>${beltCap(me.equip, 'mp_potion')}</b> mana`,
        'How many potions of each kind you can drink from the bar (Q and E). A better belt holds more.',
      ],
      ignDur: [
        'Ignite duration',
        `<b>+${stats.ignDur}%</b>`,
        'Burning from your fire lasts this much longer.',
        ELEMENTS.fire.col,
      ],
      chillEff: [
        'Chill effect',
        `<b>+${stats.chillEff}%</b>`,
        'Your chills slow creatures this much more.',
        ELEMENTS.frost.col,
      ],
      psnCap: [
        'Poison stacks',
        `<b>+${stats.psnCap}</b>`,
        'More of your poisons can stack on one creature.',
        ELEMENTS.poison.col,
      ],
      chains: [
        'Lightning arcs',
        `<b>+${stats.chains}</b>`,
        'Your lightning jumps to this many more creatures.',
        ELEMENTS.lightning.col,
      ],
      statusDur: [
        'Status duration',
        `<b>+${stats.statusDur}%</b>`,
        'Burning, chills, shocks and poisons from you last this much longer.',
      ],
    }[k];
    return D ? T(...D) : '';
  }
  // an affix's tier (shared/items.js affixTier): T1 the top fifth of what it could roll on that item, T5 the bottom
  const tierTag = t =>
    t
      ? `<i class="ttier" style="--tc:${TIER_COL[t]}" title="Tier ${t} of 5: ${
          ['', 'the top fifth', 'the second fifth', 'the middle', 'the fourth fifth', 'the bottom fifth'][t]
        } of what it could roll">T${t}</i>`
      : '';
  const itemTipHtml = (item, mode, cmp = true) => {
    const rarity = RARITY[item.rarity];
    const me = S.me;
    const base = BASES[item.base];
    const SET = item.set && SETS[item.set];
    // skill gems and gem sockets (shared/gems.js)
    const GEM = isGem(item) ? GEMS[gemId(item)] : null;
    const SOCK = isSocketItem(item) ? SOCKETS[item.base] : null;
    const BOOK = bookSkill(item); // a skill book (shared/books.js)
    let h = `<div class="tn" style="color:${
      item.slot === 'stone'
        ? STONES[item.base]?.col
        : GEM
        ? GEM.col
        : SOCK
        ? SOCK.col
        : BOOK
        ? BOOK_COL
        : SET
        ? SET.color
        : rarity.color
    }">${esc(itemName(item))}${GEM ? ` · Grade ${gemGradeName(item)}` : ''}${
      item.qty > 1 ? ` ×${item.qty}` : ''
    }</div><div class="tr">${
      item.slot === 'potion'
        ? 'Potion'
        : item.slot === 'stone'
        ? `Crafting stone · stacks up to ${STONE_STACK}`
        : GEM
        ? `${gemLive(gemId(item)) ? '' : 'Set aside for now, it does nothing · '}${
            GEM.fam
              ? `${FAM_NAME[GEM.fam]}${FAM_MANY.has(GEM.fam) ? '' : ' · one per skill'} · ${gemWhere(gemId(item))}`
              : "Skill gem · goes into a skill's socket"
          }`
        : SOCK
        ? 'Gem socket · stacks'
        : BOOK
        ? `Skill book · ${CLASSES[ACTIVE[BOOK].cls].name} · stacks up to ${BOOK_STACK}`
        : `${SET ? 'Set' : rarity.name} ${base?.label || ''}`
    }</div>`;
    if (GEM) h += `<div class="tsep"></div><div class="ta">${esc(gemDesc(item))}</div>`;
    if (SOCK) h += `<div class="tsep"></div><div class="ta">${esc(SOCK.desc)}</div>`;
    if (BOOK) h += `<div class="tsep"></div><div class="ta">${bookText(BOOK)}</div>`;
    const q = itemQuality(item);
    if (q != null) {
      // its quality, and against what you wear in that slot
      const cur = cmp && mode !== 'equipped' && S.me?.equip?.[item.slot];
      const cq = cur && cur.uid !== item.uid ? itemQuality(cur) : null;
      const d = cq == null ? null : q - cq;
      const open = openAffixSlots(item);
      h +=
        `<div class="tqual q-${qualityTier(q)}">Quality ${q}%${q >= 100 ? ' · Perfect' : ''}${
          d ? ` <small class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}% vs worn</small>` : ''
        }</div>` +
        (open ? `<div class="tq">${open} empty affix slot${open > 1 ? 's' : ''} · a Graftstone fills one</div>` : '');
    }
    if (!isStack(item)) {
      const lvlOk = me ? me.level >= item.lvl : true;
      const clsOk = item.cls === 'any' || !me || item.cls === me.cls;
      // (gems and sockets have no level)
      if (!GEM && !SOCK) {
        h += `<div class="tq ${lvlOk ? '' : 'bad'}">Requires Level ${item.lvl}</div>`;
      }
      if (item.cls !== 'any') {
        h += `<div class="tq ${clsOk ? '' : 'bad'}">${CLASSES[item.cls].name} only</div>`;
      }
    }
    h +=
      '<div class="tsep"></div>' +
      itemLines(item)
        .map(l =>
          l.special
            ? `<div class="tleg">${esc(l.t)}</div>`
            : `<div class="${l.base ? 'tb' : 'ta'}"${
                l.el ? ` style="color:${(ELEMENTS[l.el] || WAYS[l.el]).col}"` : ''
              }>${tierTag(l.tier)}${esc(l.t)}${
                l.max != null ? ` <span class="tmax${l.q >= 1 ? ' top' : ''}">(max ${l.max})</span>` : ''
              }</div>`,
        )
        .join('');
    if (SET) {
      // the set: its pieces (the ones you wear lit) and its bonuses (the ones you have lit)
      const n = setCounts(me?.equip)[item.set] || 0;
      h += `<div class="tsep"></div><div class="tset" style="color:${SET.color}">${esc(SET.name)} (${n}/${
        Object.keys(SET.pieces).length
      })</div>`;
      h += Object.entries(SET.pieces)
        .map(([sl, nm]) => `<div class="tsp ${me?.equip?.[sl]?.set === item.set ? 'on' : ''}">${esc(nm)}</div>`)
        .join('');
      h += Object.entries(SET.text)
        .map(([need, t]) => `<div class="tsb ${n >= +need ? 'on' : ''}">(${need}) ${esc(t)}</div>`)
        .join('');
    }
    if (item.look) h += `<div class="tlook">Look of ${esc(item.look.name || 'another item')}</div>`;
    h += lockTipHtml(item);
    if ((mode === 'inv' || mode === 'sell' || mode === 'stash') && me && isWantedForArmoury(me, item)) {
      h += '<div class="tarms">Captain Hale still needs one of these</div>';
    }
    if (mode === 'buy') {
      h += `<div class="tsep"></div><div class="tprice">Buy: ${buyPrice(item)} gold</div>`;
    } else if (mode === 'sell' && !isLocked(item)) {
      h += `<div class="tsep"></div><div class="tprice">Sells for ${sellPrice(item)} gold · right-click to sell</div>`;
    } else if (mode === 'inv' && GEM) {
      h += `<div class="thint">Open Skills (K), click an empty socket on a skill and choose this gem</div>`;
    } else if (mode === 'inv' && SOCK) {
      h += `<div class="thint">Open Skills (K) and click a locked socket on a skill to open it with this</div>`;
    } else if (mode === 'socketed') {
      h += `<div class="thint">Click to take it out (it goes back to your bag)</div>`;
    } else if (mode === 'inv' && BOOK && S.vendor?.kind !== 'stash') {
      h += '<div class="thint">Right-click to read it</div>';
    } else if (mode === 'inv' && item.slot === 'stone') {
      h += `<div class="thint">${
        THEME.id === 'dark' ? 'Click, then Use on an item, or drag' : 'Drag'
      } onto an item, in your bag or worn${
        item.base === 'seal' ? ', then choose the affix to keep' : ''
      } · onto a stack of the same stone to join them</div>`;
    } else if (mode === 'stash') {
      h += `<div class="thint">Right-click to take it into your bag · drag it to the bag or onto an item</div>`;
    } else if (mode === 'inv' && S.vendor?.kind === 'stash') {
      h += `<div class="thint">${
        item.slot === 'potion' ? 'Potions stay on your belt' : 'Right-click to put it in the stash'
      }</div>`;
    } else if (mode === 'inv') {
      h += `<div class="thint">${
        !AUTO_CMP && !cmp && item.slot !== 'potion' ? 'Click to compare · ' : ''
      }Right-click to ${item.slot === 'potion' ? 'drink' : 'equip'} · drag to the ground to drop</div>`;
    }
    return h;
  };
  // Dark fantasy: hovering an item shows its own stats only; click it in the bag and choose "Compare with
  // current" to see it beside what you wear, with what would change. Classic and High fantasy keep comparing on hover.
  const AUTO_CMP = THEME.id !== 'dark';
  const signedAffix = (k, d) => {
    const t = AFFIXES[k].label(Math.abs(d));
    const sg = d > 0 ? '+' : '−';
    return t.includes('+') ? t.replace('+', sg) : t.replace(/\d+(\.\d+)?/, m => sg + m);
  };
  const r1 = v => Math.round(v * 100) / 100;
  // what equipping `it` instead of `cur` changes, line by line (green gained, red lost)
  const diffHtml = (item, cur) => {
    const a = forged(item);
    const b = forged(cur);
    const stats = item.stats || {};
    const sb = cur.stats || {};
    const L = [];
    const line = (d, t) => {
      if (d) L.push(`<div class="tdiff ${d > 0 ? 'up' : 'down'}">${t}</div>`);
    };
    if (a.dmgMin != null || b.dmgMin != null) {
      const d = Math.round(((a.dmgMin || 0) + (a.dmgMax || 0)) / 2 - ((b.dmgMin || 0) + (b.dmgMax || 0)) / 2);
      line(d, `${d > 0 ? '+' : '−'}${Math.abs(d)} average Damage`);
      const s2 = r1((stats.aps || 0) - (sb.aps || 0));
      line(s2, `${s2 > 0 ? '+' : '−'}${Math.abs(s2)} Attacks per second`);
    }
    if (a.armor != null || b.armor != null) {
      const d = (a.armor || 0) - (b.armor || 0);
      line(d, `${d > 0 ? '+' : '−'}${Math.abs(d)} Armour`);
    }
    if (a.imp || b.imp) {
      for (const [k, l] of [
        ['life', 'maximum Life'],
        ['mana', 'maximum Mana'],
      ]) {
        const d = (a.imp?.[k] || 0) - (b.imp?.[k] || 0);
        line(d, `${d > 0 ? '+' : '−'}${Math.abs(d)} ${l}`);
      }
    }
    for (const k of new Set([...Object.keys(a.mods), ...Object.keys(b.mods)])) {
      if (AFFIXES[k]) {
        const d = r1((a.mods[k] || 0) - (b.mods[k] || 0));
        line(d, signedAffix(k, d));
      }
    }
    if (item.leg !== cur.leg) {
      if (cur.leg && LEGENDARIES[cur.leg]) {
        L.push(`<div class="tdiff down">Lose ${esc(LEGENDARIES[cur.leg].name)}'s effect</div>`);
      }
      if (item.leg && LEGENDARIES[item.leg]) {
        L.push(`<div class="tdiff up">Gain ${esc(LEGENDARIES[item.leg].name)}'s effect</div>`);
      }
    }
    return `<div class="tsep"></div><div class="tcmp">If you equip this</div>${
      L.join('') || '<div class="tdiff">No change</div>'
    }`;
  };
  // while an item is compared with what you wear, that equipped slot glows in the Character window
  const markCompared = slot => {
    document.querySelectorAll('.eq.cmp').forEach(element => element.classList.remove('cmp'));
    if (slot) {
      document.querySelectorAll(`.eq[data-i="${slot}"]`).forEach(element => element.classList.add('cmp'));
    }
  };
  let pinned = false; // a comparison the player asked for: stays until a click elsewhere or Esc
  const showItemTip = (item, e, mode, cmp = AUTO_CMP) => {
    if (pinned) return;
    const cur = cmp && !isStack(item) && mode !== 'equipped' && S.me?.equip?.[item.slot];
    const both = cur && cur.uid !== item.uid;
    tip.innerHTML = itemTipHtml(item, mode, cmp) + (both && !AUTO_CMP ? diffHtml(item, cur) : '');
    tip.style.display = 'block';
    if (both) {
      tip2.innerHTML = '<div class="teq">Currently equipped</div>' + itemTipHtml(cur, 'equipped');
      tip2.style.display = 'block';
      markCompared(item.slot);
    } else {
      tip2.style.display = 'none';
      markCompared(null);
    }
    placeTip(e);
  };
  const showTextTip = (html, e) => {
    if (pinned) return;
    tip.innerHTML = html;
    tip.style.display = 'block';
    tip2.style.display = 'none';
    placeTip(e);
  };
  // (a film stops with its tooltip)
  const hideTip = () => {
    if (pinned) return;
    tip.style.display = 'none';
    if (tip.querySelector('video')) tip.innerHTML = '';
    tip2.style.display = 'none';
    markCompared(null);
  };
  // the click menu on a bag item, and the pinned comparison it opens
  const imenu = el('div', 'imenu');
  document.body.appendChild(imenu);
  const closeMenu = () => {
    imenu.style.display = 'none';
    imenu.classList.remove('gems');
  };
  // by the pointer, kept on screen; measured from the top-left corner first, or a menu last shown near the right edge
  // wraps narrow
  const placeMenu = event => {
    moveTo(imenu, 0, 0);
    imenu.style.display = 'block';
    const x = Math.min(toUi(event.clientX) + 6, uiWidth() - imenu.offsetWidth - 8);
    const y = Math.min(toUi(event.clientY) + 6, uiHeight() - imenu.offsetHeight - 8);
    moveTo(imenu, x, Math.max(8, y));
  };
  const unpin = () => {
    if (!pinned) return;
    pinned = false;
    tip.classList.remove('pinned');
    tip2.classList.remove('pinned');
    hideTip();
  };
  function compareAt(item, mode, cell) {
    const bounds = cell.getBoundingClientRect();
    unpin();
    showItemTip(item, { clientX: bounds.right - 10, clientY: bounds.top - 6 }, mode, true);
    tip.insertAdjacentHTML('beforeend', '<div class="thint">Click anywhere or press Esc to close</div>');
    placeTip({ clientX: bounds.right - 10, clientY: bounds.top - 6 });
    pinned = true;
    tip.classList.add('pinned');
    tip2.classList.add('pinned');
  }
  // the Sealstone's picker: which of the item's affixes to keep while the rest are rolled anew
  function sealPicker(from, to, item, e) {
    const keys = randomAffixes(item);
    // the server says why not
    if (!keys.length) {
      send({ t: 'inv', op: 'move', a: from, b: to });
      return;
    }
    imenu.innerHTML =
      `<div class="imhead" style="color:${STONES.seal.col}">Keep which affix?</div>` +
      keys
        .map(
          key =>
            `<button data-k="${key}">${tierTag(affixTier(item, key))}${esc(
              AFFIXES[key].label(item.mods[key]),
            )}</button>`,
        )
        .join('');
    imenu.querySelectorAll('[data-k]').forEach(
      element =>
        (element.onclick = () => {
          closeMenu();
          send({ t: 'inv', op: 'stone', a: from, b: to, key: element.dataset.k });
          hitAt(to, 'seal');
        }),
    );
    placeMenu(e);
  }
  function itemMenu(item, mode, cell, e, buy, from) {
    // buy: the shop's Buy action, listed first; from: the bag cell (Equip and Drop)
    const cur = S.me?.equip?.[item.slot];
    const can = !!cur && cur.uid !== item.uid;
    const bag = from?.c === 'inv' && !isStack(item);
    const me = S.me || {};
    const wear = bag && canEquip(item, me.cls, me.level);
    let why;
    if (bag && !wear) {
      if (item.cls !== 'any' && item.cls !== me.cls) {
        why = `${CLASSES[item.cls]?.name || 'Another class'} only`;
      } else if (item.lvl > me.level) {
        why = `Requires level ${item.lvl}`;
      } else {
        why = "Can't be worn";
      }
    } else {
      why = '';
    }
    imenu.innerHTML =
      (buy ? `<button data-a="buy"${buy.ok ? '' : ' disabled'}>${icon('gold')}${buy.label}</button>` : '') +
      (bag && shopIsOpen() ? sellButtonHtml(item) : '') +
      (bag
        ? `<button data-a="eq"${wear ? '' : ' disabled'}>${ui(MI.helm)}${
            wear ? (cur ? 'Equip (swap with worn)' : 'Equip') : why
          }</button>`
        : '') +
      `<button data-a="cmp"${can ? '' : ' disabled'}>${ui(MI.swords)}${
        can ? 'Compare with current' : `Nothing worn to compare`
      }</button>` +
      (bag ? lockMenuButton(item) : '') +
      (bag
        ? `<button data-a="drop" class="danger"${isLocked(item) ? ' disabled' : ''}>${ui(MI.up)}${
            isLocked(item) ? 'Locked: unlock to drop' : 'Drop on the ground'
          }</button>`
        : '');
    if (buy) {
      imenu.querySelector('[data-a=buy]').onclick = () => {
        closeMenu();
        buy.fn();
      };
    }
    if (bag) {
      const sellButton = imenu.querySelector('[data-a=sell]');
      if (sellButton) {
        sellButton.onclick = () => {
          closeMenu();
          if (!isLocked(item)) send({ t: 'inv', op: 'sell', v: S.vendor.id, i: from.i });
        };
      }
      imenu.querySelector('[data-a=eq]').onclick = () => {
        closeMenu();
        if (wear) send({ t: 'inv', op: 'equip', i: from.i });
      };
      // dropping asks once: the first click says what it does, the second drops it (it lies there 3 minutes)
      const lockButton = imenu.querySelector('[data-a=lock]');
      if (lockButton) {
        lockButton.onclick = () => {
          closeMenu();
          send(lockMessage(item, from));
        };
      }
      const element = imenu.querySelector('[data-a=drop]');
      element.onclick = () => {
        if (isLocked(item)) return;
        if (!element.dataset.ask) {
          element.dataset.ask = 1;
          element.innerHTML = `${ui(MI.up)}Click again to drop it`;
          element.classList.add('ask');
          return;
        }
        closeMenu();
        send({ t: 'inv', op: 'drop', a: { c: 'inv', i: from.i } });
      };
    }
    placeMenu(e);
    imenu.querySelector('[data-a=cmp]').onclick = () => {
      closeMenu();
      if (can) compareAt(item, mode, cell);
    };
  }
  // Oswin's and Mira's shops (and the outposts' traders) buy from the bag; the server checks the player is beside them.
  const shopIsOpen = () => S.vendor?.kind === 'gear' || S.vendor?.kind === 'potions';
  function sellButtonHtml(item) {
    if (isLocked(item)) {
      return `<button data-a="sell" disabled>${icon('gold')}Locked: unlock to sell</button>`;
    }
    return `<button data-a="sell">${icon('gold')}Sell for ${sellPrice(item).toLocaleString('en-US')} gold</button>`;
  }
  // An item dropped on a shop's window: anywhere on it while its Shop tab shows (the forge and salvage tabs take drops
  // of their own).
  const droppedOnShop = target =>
    shopIsOpen() && S.venTab !== 'forge' && S.venTab !== 'salvage' && wVen.contains(target);

  // "Sell X for N gold?" with Yes and No, by the pointer, before a dropped item is sold.
  function confirmSell(item, from, e) {
    const unsellable = item.slot === 'stone' || item.slot === 'socket';
    let why;
    if (isLocked(item)) {
      why = 'It is locked: unlock it to sell it';
    } else if (unsellable) {
      why = "This can't be sold";
    } else {
      why = '';
    }
    const price = sellPrice(item).toLocaleString('en-US');
    const color = RARITY[item.rarity | 0]?.color || '#e8dcc0';
    imenu.innerHTML = why
      ? `<div class="imhead"><span style="color:${color}">${esc(
          itemName(item),
        )}</span></div><div class="imnote">${why}</div>` + '<button data-a="no">OK</button>'
      : `<div class="imhead">Sell <span style="color:${color}">${esc(
          itemName(item),
        )}</span> for <b class="imprice">${price}</b> gold?</div>` +
        `<button data-a="yes">${icon('gold')}Yes, sell it</button><button data-a="no">No</button>`;
    const yes = imenu.querySelector('[data-a=yes]');
    if (yes) {
      yes.onclick = () => {
        closeMenu();
        send({ t: 'inv', op: 'sell', v: S.vendor.id, i: from.i, uid: item.uid });
      };
    }
    imenu.querySelector('[data-a=no]').onclick = () => closeMenu();
    hideTip();
    placeMenu(e);
  }
  // A worn item: take it off, or put the padlock on or off without taking it off first.
  function wornMenu(item, e, from) {
    imenu.innerHTML = `<button data-a="off">${ui(MI.helm)}Take off</button>` + lockMenuButton(item);
    imenu.querySelector('[data-a=off]').onclick = () => {
      closeMenu();
      send({ t: 'inv', op: 'unequip', slot: from.i });
    };
    const lockButton = imenu.querySelector('[data-a=lock]');
    if (lockButton) {
      lockButton.onclick = () => {
        closeMenu();
        send(lockMessage(item, from));
      };
    }
    placeMenu(e);
  }
  // An item in the stash: take it to the bag, or put the padlock on or off where it lies.
  function stashMenu(item, e, from) {
    imenu.innerHTML = `<button data-a="take">${ui(MI.up)}Take to your bag</button>` + lockMenuButton(item);
    imenu.querySelector('[data-a=take]').onclick = () => {
      closeMenu();
      send({ t: 'inv', op: 'withdraw', tab: from.t, i: from.i });
    };
    const lockButton = imenu.querySelector('[data-a=lock]');
    if (lockButton) {
      lockButton.onclick = () => {
        closeMenu();
        send(lockMessage(item, from));
      };
    }
    placeMenu(e);
  }
  addEventListener(
    'pointerdown',
    event => {
      if (imenu.contains(event.target)) return;
      closeMenu();
      unpin();
    },
    true,
  );

  // Using a crafting stone by clicking (Dark fantasy): click the stone in the bag, choose "Use on an item", then click
  // the item. While choosing, the stone rides beside the pointer and the gear it can work on glows as when dragging it.
  // Esc, right-click or a click anywhere else puts the stone back; nothing is used until an item is clicked.
  // aim: { from, it } while choosing the item
  let aim = null;
  let eatCtx = false;
  const aimTag = el('div', 'stone-aim');
  document.body.appendChild(aimTag);
  function markStones(base, on) {
    // light up the gear a stone can work on (bag, worn, an open stash)
    const col = STONES[base]?.col || '#b48cff';
    wInv.style.setProperty('--sc', col);
    wVen.style.setProperty('--sc', col);
    document
      .querySelectorAll('#w-inv [data-c], #w-vendor [data-c]')
      .forEach(element => element.classList.toggle('stone-ok', on && stoneFits(base, cellItem(element))));
  }
  const aimMove = event => {
    // kept on screen
    const x = Math.min(toUi(event.clientX) + 14, uiWidth() - aimTag.offsetWidth - 6);
    const y = Math.min(toUi(event.clientY) + 12, uiHeight() - aimTag.offsetHeight - 6);
    moveTo(aimTag, x, y);
  };
  // the stone in use keeps a ring and an "In use" tag while you choose; the item it works on flashes in the stone's
  // colour when it's used (0.9 s, carried across the bag's redraws by starting the animation part-way through)
  let hit = null; // { sel, t, col }
  const cellSel = to =>
    to.c === 'st'
      ? `#w-vendor [data-c="st"][data-t="${to.t}"][data-i="${to.i}"]`
      : `#w-inv [data-c="${to.c}"][data-i="${to.i}"]`;
  function markSrc() {
    document.querySelectorAll('.stone-src').forEach(element => element.classList.remove('stone-src'));
    const element = aim && document.querySelector(cellSel(aim.from));
    if (element) {
      element.classList.add('stone-src');
      element.style.setProperty('--sc', STONES[aim.it.base]?.col || '#b48cff');
    }
  }
  function markHit() {
    if (!hit) return;
    const age = performance.now() - hit.t;
    if (age > 900) {
      hit = null;
      document.querySelectorAll('.stone-hit').forEach(element => element.classList.remove('stone-hit'));
      return;
    }
    const element = document.querySelector(hit.sel);
    if (!element) return;
    element.style.setProperty('--sc', hit.col);
    element.style.setProperty('--hd', -age + 'ms');
    element.classList.add('stone-hit');
  }
  const hitAt = (to, base) => {
    // a fresh flash, even on a cell that kept the last one's class
    document.querySelectorAll('.stone-hit').forEach(element => element.classList.remove('stone-hit'));
    void document.body.offsetWidth;
    // then tidy up
    hit = { sel: cellSel(to), t: performance.now(), col: STONES[base]?.col || '#b48cff' };
    markHit();
    setTimeout(markHit, 950);
  };
  function startAim(item, from, e) {
    aim = { from, it: item };
    aimTag.innerHTML = `<img src="/img/items/${
      item.base
    }stone.png" alt=""><span><i>Click an item to use the <b style="color:${STONES[item.base]?.col}">${esc(
      itemName(item),
    )}</b> on it</i><small>Esc or right-click to cancel</small></span>`;
    aimTag.style.display = 'flex';
    aimMove(e);
    addEventListener('pointermove', aimMove);
    document.body.classList.add('c-aim');
    markStones(item.base, true);
    markSrc();
  }
  function endAim() {
    if (!aim) return;
    aim = null;
    aimTag.style.display = 'none';
    removeEventListener('pointermove', aimMove);
    document.body.classList.remove('c-aim');
    markStones('', false);
    markSrc();
  }
  // ---- gem sockets and skill gems (shared/gems.js): two round sockets under a learned skill, locked (a Gem
  // Socket I / II from the bag opens the next one), empty (click: pick a gem from the bag) or holding a gem (click:
  // take it out)
  function gemRow(s, me) {
    const n = me.sockets?.[s] | 0;
    const gems = me.gems?.[s] || [];
    const bag = me.inv || [];
    const can = k => bag.some(item => item?.base === 'socket' + (k + 1));
    return `<div class="gs-row" data-s="${s}"><span class="gs-lbl">Gems</span>${[0, 1]
      .map(k => {
        const open = k < n;
        const item = open && gems[k];
        const D = item && GEMS[gemId(item)];
        let tip;
        if (!open) {
          if (k === n) {
            if (can(k)) {
              tip = `Open with a Gem Socket ${GRADES[k]} from your bag`;
            } else {
              tip = `Needs a Gem Socket ${GRADES[k]}${k ? ' (found on bosses and guardians)' : ''}`;
            }
          } else {
            tip = 'Needs the first socket';
          }
        } else if (item) {
          if (gemLive(gemId(item))) {
            tip = '';
          } else {
            tip = 'Set aside for now: it does nothing. Click to take it out';
          }
        } else {
          tip = 'Empty socket: click to set a gem';
        }
        return `<div class="gs-slot ${
          !open
            ? 'locked' + (k === n && can(k) ? ' can' : '')
            : item
            ? 'full' + (gemLive(gemId(item)) ? '' : ' off')
            : 'empty'
        }" data-s="${s}" data-k="${k}"${D ? ` style="--gc:${D.col}"` : ''} title="${tip}">${
          item ? `<img src="/img/items/${item.base}.png" alt=""><i>${gemGradeName(item)}</i>` : open ? '+' : ui(MI.lock)
        }</div>`;
      })
      .join('')}</div>`;
  }
  function bindGemSlots(root) {
    root.querySelectorAll('.gs-slot').forEach(element => {
      const s = element.dataset.s;
      const k = +element.dataset.k;
      const me = S.me || {};
      const item = me.gems?.[s]?.[k];
      if (item) {
        element.addEventListener('pointerenter', event => showItemTip(item, event, 'socketed', false));
        element.addEventListener('pointermove', placeTip);
        element.addEventListener('pointerleave', hideTip);
      }
      element.addEventListener('pointerdown', event => event.stopPropagation());
      element.addEventListener('click', event => {
        event.stopPropagation();
        hideTip();
        closeMenu();
        if (element.classList.contains('locked')) {
          if (!element.classList.contains('can')) return;
          const index = (me.inv || []).findIndex(x => x?.base === 'socket' + (k + 1));
          if (index >= 0) send({ t: 'gem', op: 'socket', s, i: index });
        } else if (item) send({ t: 'gem', op: 'unset', s, k });
        else gemPicker(s, k, event);
      });
    });
  }
  function gemPicker(s, k, e) {
    const me = S.me || {};
    const held = (me.gems?.[s] || []).filter(Boolean).map(g => g.base);
    const opts = (me.inv || []).map((item, index) => [item, index]).filter(([item]) => isGem(item));
    // (transform gems: where they work, one of most families a skill, one gem that shapes the shot)
    const fams = new Set((me.gems?.[s] || []).filter(Boolean).map(gemFam));
    const why = item => {
      if (!gemLive(gemId(item))) return 'Set aside for now';
      if (held.includes(item.base)) return 'Already in this skill';
      if (
        (GEMS[gemId(item)]?.skills && !GEMS[gemId(item)].skills[s]) ||
        (GEMS[gemId(item)]?.el && GEMS[gemId(item)].el !== ACTIVE[s].el)
      ) {
        return gemWhere(gemId(item)).replace(/^[a-z]/, c => c.toUpperCase());
      }
      if (!gemFits(gemId(item), ACTIVE[s].kind, ACTIVE[s].el, s)) return 'No effect on this skill';
      if (gemFam(item) && !FAM_MANY.has(gemFam(item)) && fams.has(gemFam(item))) {
        return `Already has ${gemFam(item) === 'sig' ? 'a signature' : 'a ' + gemFam(item)} gem`;
      }
      return GEMS[gemId(item)].mods(1).shape && (me.gems?.[s] || []).some(g => g && GEMS[gemId(g)].mods(1).shape)
        ? 'Already changes how it shoots'
        : '';
    };
    // only the gems that can go in; `why` keeps the reasons for the rest
    const fit = opts.filter(([item]) => !why(item));
    imenu.innerHTML =
      `<div class="imhead">Set a gem into ${esc(ACTIVE[s].name)}</div>` +
      (fit.length
        ? fit
            .map(
              ([item, i]) =>
                `<button data-i="${i}" class="gp"><img src="/img/items/${item.base}.png" alt=""><span><b style="color:${
                  GEMS[gemId(item)].col
                }">${esc(itemName(item))} ${gemGradeName(item)}</b><small>${esc(
                  gemDescFor(item, ACTIVE[s], s),
                )}</small></span></button>`,
            )
            .join('')
        : `<button disabled>${
            opts.length
              ? `None of your ${opts.length === 1 ? 'gem fits' : opts.length + ' gems fit'} ${esc(ACTIVE[s].name)}`
              : 'No gems in your bag'
          }</button>`);
    imenu.querySelectorAll('[data-i]').forEach(
      element =>
        (element.onclick = () => {
          closeMenu();
          send({ t: 'gem', op: 'set', s, i: +element.dataset.i, k });
        }),
    );
    imenu.classList.add('gems');
    placeMenu(e);
  }
  // a skill book (shared/books.js): what it does for you now, its click menu
  const bookText = s => {
    const skill = ACTIVE[s];
    const me = S.me;
    const r = me?.cls === skill.cls ? me.skills?.[s] || 0 : 0;
    if (me && me.cls !== skill.cls) return `For ${CLASSES[skill.cls].name}s.`;
    if (!r) {
      return `You don't know ${skill.name} yet. At M1 or above, reading this has a chance to raise it a step.`;
    }
    if (r >= P_RANK) return `${skill.name} is perfect: there is nothing left to learn.`;
    return r < M_RANK
      ? `${skill.name} is at rank ${r}. Reach M1 with skill points first; then each book has a chance to raise it a step.`
      : `${skill.name} is at ${rankName(r)}: a ${bookChance(r)}% chance to raise it to ${rankName(
          r + 1,
        )}. The book is used up either way.`;
  };
  function bookMenu(item, e, from) {
    const s = bookSkill(item);
    const skill = S.me?.skills?.[s] || 0;
    const ok = S.me?.cls === ACTIVE[s].cls && skill >= M_RANK && skill < P_RANK;
    imenu.innerHTML = `<div class="imhead" style="color:${BOOK_COL}">${esc(item.name)}${
      item.qty > 1 ? ` ×${item.qty}` : ''
    }</div><button data-a="read"${ok ? '' : ' disabled'}>${ui(MI.star)}${
      ok
        ? `Read it (${bookChance(skill)}% to reach ${rankName(skill + 1)})`
        : skill >= P_RANK
        ? 'Already perfect'
        : 'Needs the skill at M1'
    }</button><button data-a="drop" class="danger">${ui(MI.up)}Drop on the ground</button>`;
    imenu.querySelector('[data-a=read]').onclick = () => {
      closeMenu();
      if (ok) send({ t: 'book', s });
    };
    const element = imenu.querySelector('[data-a=drop]');
    element.onclick = () => {
      if (!element.dataset.ask) {
        element.dataset.ask = 1;
        element.innerHTML = `${ui(MI.up)}Click again to drop ${item.qty > 1 ? 'them' : 'it'}`;
        element.classList.add('ask');
        return;
      }
      closeMenu();
      send({ t: 'inv', op: 'drop', a: { c: 'inv', i: from.i } });
    };
    placeMenu(e);
  }
  function gemMenu(item, e, from) {
    const D = isGem(item) ? GEMS[gemId(item)] : SOCKETS[item.base];
    imenu.innerHTML = `<div class="imhead" style="color:${D?.col}">${esc(itemName(item))}${
      isGem(item) ? ` · Grade ${gemGradeName(item)}` : item.qty > 1 ? ` ×${item.qty}` : ''
    }</div><button data-a="skills">${ui(MI.gem)}Open Skills</button><button data-a="drop" class="danger">${ui(
      MI.up,
    )}Drop on the ground</button>`;
    imenu.querySelector('[data-a=skills]').onclick = () => {
      closeMenu();
      toggle('skills');
    };
    const element = imenu.querySelector('[data-a=drop]');
    element.onclick = () => {
      if (!element.dataset.ask) {
        element.dataset.ask = 1;
        element.innerHTML = `${ui(MI.up)}Click again to drop ${item.qty > 1 ? 'them' : 'it'}`;
        element.classList.add('ask');
        return;
      }
      closeMenu();
      send({ t: 'inv', op: 'drop', a: { c: 'inv', i: from.i } });
    };
    placeMenu(e);
  }
  function stoneMenu(item, e, from) {
    const me = S.me || {};
    const any = [...(me.inv || []), ...Object.values(me.equip || {})].some(x => x && stoneFits(item.base, x));
    imenu.innerHTML =
      `<div class="imhead" style="color:${STONES[item.base]?.col}">${esc(itemName(item))}${
        item.qty > 1 ? ` ×${item.qty}` : ''
      }</div>` +
      `<button data-a="use"${any ? '' : ' disabled'}>${ui(MI.gem)}${
        any ? 'Use on an item' : 'Nothing it can work on'
      }</button>` +
      `<button data-a="drop" class="danger">${ui(MI.up)}Drop on the ground</button>`;
    imenu.querySelector('[data-a=use]').onclick = event => {
      closeMenu();
      if (any) startAim(item, from, event);
    };
    const element = imenu.querySelector('[data-a=drop]');
    element.onclick = () => {
      if (!element.dataset.ask) {
        element.dataset.ask = 1;
        element.innerHTML = `${ui(MI.up)}Click again to drop ${item.qty > 1 ? 'them' : 'it'}`;
        element.classList.add('ask');
        return;
      }
      closeMenu();
      send({ t: 'inv', op: 'drop', a: { c: 'inv', i: from.i } });
    };
    placeMenu(e);
  }
  // while choosing, the next press is the choice: it never reaches the cell (no drag) or the world (no walking)
  addEventListener(
    'pointerdown',
    event => {
      if (!aim) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      hideTip();
      const A = aim;
      endAim();
      if (event.button !== 0) {
        eatCtx = event.button === 2;
        return;
      }
      const cell = event.target.closest?.('#w-inv [data-c], #w-vendor [data-c]');
      const onto = cell && cellItem(cell);
      if (!onto || !stoneFits(A.it.base, onto)) return;
      const to =
        cell.dataset.c === 'st'
          ? { c: 'st', t: +cell.dataset.t, i: +cell.dataset.i }
          : { c: cell.dataset.c, i: cell.dataset.c === 'inv' ? +cell.dataset.i : cell.dataset.i };
      if (A.it.base === 'seal') {
        sealPicker(A.from, to, onto, event);
      } else {
        send({ t: 'inv', op: 'move', a: A.from, b: to });
        hitAt(to, A.it.base);
      }
    },
    true,
  );
  addEventListener(
    'contextmenu',
    event => {
      if (aim || eatCtx) {
        event.preventDefault();
        event.stopImmediatePropagation();
        eatCtx = false;
        endAim();
      }
    },
    true,
  );
  addEventListener(
    'keydown',
    event => {
      if (aim && event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        endAim();
      }
    },
    true,
  );
  addEventListener(
    'keydown',
    event => {
      if (event.key === 'Escape' && (pinned || imenu.style.display === 'block')) {
        closeMenu();
        unpin();
        event.stopImmediatePropagation();
      }
    },
    true,
  );

  // ---------------- windows
  // Windows can be dragged by their title bar; positions are remembered per window (double-click the title to reset).
  const POS_KEY = 'rh-winpos';
  let winPos = {};
  try {
    winPos = JSON.parse(localStorage.getItem(POS_KEY) || '{}') || {};
  } catch {}
  const savePos = () => {
    try {
      localStorage.setItem(POS_KEY, JSON.stringify(winPos));
    } catch {}
  };
  let zTop = 10;
  function clampPos(element, x, y) {
    const width = element.offsetWidth || 400;
    return [Math.max(80 - width, Math.min(uiWidth() - 80, x)), Math.max(0, Math.min(uiHeight() - 40, y))];
  }
  function place(element) {
    const p = winPos[element.id];
    if (!p) {
      element.classList.remove('moved');
      element.style.left = element.style.top = '';
      return;
    }
    element.classList.add('moved');
    moveTo(element, ...clampPos(element, ...placeFromSave(p, element)));
  }
  function front(w) {
    w.style.zIndex = ++zTop;
  }
  const win = (id, title, side) => {
    const element = el('div', `gwin ${side}`);
    element.id = id;
    element.innerHTML = `<div class="gwh" title="Drag to move · double-click to reset"><span>${title}</span><button class="gx">×</button></div><div class="gwb"></div>`;
    root.appendChild(element);
    element.querySelector('.gx').onclick = () => close(id);
    element.addEventListener('pointerdown', () => front(element), true);
    const head = element.querySelector('.gwh');
    head.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target.closest('.gx, button, input, select, canvas, .nodrag')) {
        return;
      }
      event.preventDefault();
      hideTip();
      const bounds = element.getBoundingClientRect();
      const ox = event.clientX - bounds.left;
      const oy = event.clientY - bounds.top;
      element.classList.add('moved', 'dragging');
      moveTo(element, toUi(bounds.left), toUi(bounds.top));
      const mv = event => {
        moveTo(element, ...clampPos(element, toUi(event.clientX - ox), toUi(event.clientY - oy)));
        if (element === wInv) fitSide();
      };
      const up = () => {
        removeEventListener('pointermove', mv);
        removeEventListener('pointerup', up);
        element.classList.remove('dragging');
        winPos[id] = placeToSave(element);
        savePos();
      };
      addEventListener('pointermove', mv);
      addEventListener('pointerup', up);
    });
    head.addEventListener('dblclick', event => {
      if (event.target.closest('.gx')) return;
      delete winPos[id];
      savePos();
      place(element);
      if (element === wInv) fitSide();
    });
    place(element);
    return element;
  };
  addEventListener('resize', () => document.querySelectorAll('.gwin').forEach(place));
  // Dark fantasy gets the redesigned UI (bottom HUD bar, tabbed Character and Skills windows); other themes keep the
  // original
  const wInv = win('w-inv', 'Character', 'right');
  const wVen = win('w-vendor', 'Vendor', 'left');
  const wSk = NEW_HUD ? win('w-skills', '', 'center') : win('w-skills', 'Skills', 'left');
  // Dark fantasy: passives are a tab of the Skills window
  const wPa = NEW_HUD ? wSk : win('w-passives', 'Passive Tree', 'center');
  if (NEW_HUD) {
    wInv.classList.add('cw');
    wSk.classList.add('skw');
  }
  const wSo = win('w-social', 'Social', 'left');
  wSo.classList.add('sow');
  const wStandings = win('w-standings', 'Leaderboard', 'left');
  wStandings.classList.add('stw');
  const wTr = win('w-trade', 'Trade', 'left');
  wTr.classList.add('trw');
  const wMk = win('w-market', 'The Market Board', 'left');
  wMk.classList.add('mkw');
  // the market board's banner (the mockup and art, public/img/shop/market_banner.webp; Dark fantasy only): the title
  // over the scales and the stalls
  if (THEME.id === 'dark') {
    wMk.classList.add('mk-dark');
    wMk.querySelector('.gwh > span').innerHTML = '<span class="ttl"><b>The Market Board</b><i class="orn"></i></span>';
    wMk.querySelector('.gx').innerHTML =
      '<svg viewBox="0 0 16 16"><path d="M3.5 3.5 L12.5 12.5 M12.5 3.5 L3.5 12.5"/></svg>'; /* a drawn cross, so it sits in the middle of its box (the × letter sat low) */
    // the market board in the Exchange (renderMarket; server/market.js) // trading with another player (renderTrade)
    // // parties, friends, channels (src/ui/social.js)
    document.addEventListener('pointerdown', event => {
      for (const element of wMk.querySelectorAll('.mk-dd.open')) {
        if (!element.contains(event.target)) element.classList.remove('open');
      }
    });
  }
  const social = createSocial({ send, getSocial });
  const glamour = createGlamourDesk({
    send,
    tip: {
      show: (item, event) => showItemTip(item, event, 'reward'),
      move: event => placeTip(event),
      hide: () => hideTip(),
    },
  });
  const standings = createStandings({ send, isOnline: () => !!getSocial().myCh, getPlayer: () => S.me });
  const renderStandings = () => {
    if (S.open.standings) standings.render(wStandings.querySelector('.gwb'));
  };
  const key2win = { inv: wInv, skills: wSk, passives: wPa, social: wSo, standings: wStandings };
  addEventListener('rh-channels', () => {
    // about once a second
    if (S.open.social) social.render(wSo.querySelector('.gwb'));
    renderStandings();
  });
  const SK = { tab: 'skills', viewCls: null };
  function close(id) {
    if (id === 'w-trade') {
      if (S.trade) send({ t: 'trade', op: 'cancel' });
      wTr.classList.remove('open');
      hideTip();
      return;
    }
    if (id === 'w-market') {
      if (S.mk) {
        S.mk = false;
        send({ t: 'market', op: 'close' });
        if (!S.trade && !wVen._wide) {
          wInv.classList.remove('fw-hold');
          syncSideBar();
        }
      }
      wMk.classList.remove('open');
      hideTip();
      render();
      return;
    }
    if (id === 'w-vendor') {
      S.vendor = null;
      wVen.classList.remove('open', 'fw-wide', 'smith-dk', 'stash-w');
      wVen._wide = false;
      wInv.classList.remove('fw-hold');
      return;
    }
    for (const key in key2win) {
      if (key2win[key].id === id) {
        S.open[key] = false;
        key2win[key].classList.remove('open', 'pt-full');
      }
    }
    if (id === 'w-inv') {
      preview?.stop();
      clearInterval(portraitTimer);
    }
    hideTip();
  }
  function toggle(k) {
    if (NEW_HUD && (k === 'skills' || k === 'passives')) {
      // one window, two entry points
      const tab = k === 'passives' ? 'passive' : 'skills';
      const open = wSk.classList.contains('open');
      if (open && SK.tab === tab) {
        S.open.skills = S.open.passives = false;
        wSk.classList.remove('open', 'pt-full');
        hideTip();
        return;
      }
      SK.tab = tab;
      S.open.skills = true;
      S.open.passives = false;
      wSk.classList.add('open');
      place(wSk);
      front(wSk);
      close('w-vendor');
      render();
      return;
    }
    S.open[k] = !S.open[k];
    key2win[k].classList.toggle('open', S.open[k]);
    if (S.open[k]) {
      place(key2win[k]);
      front(key2win[k]);
    }
    if (k === 'inv' && !S.open.inv) {
      preview?.stop();
      clearInterval(portraitTimer);
    }
    if (k === 'skills' && S.open.skills) close('w-vendor');
    render();
  }
  function closeAll() {
    let any = false;
    for (const key in S.open) {
      if (S.open[key]) {
        any = true;
        close(key2win[key].id);
      }
    }
    if (S.vendor) {
      any = true;
      close('w-vendor');
    }
    if (S.trade) {
      any = true;
      close('w-trade');
    }
    if (S.mk) {
      any = true;
      close('w-market');
    }
    return any;
  }

  // ---------------- Dark fantasy HUD: one framed bar along the bottom (menu · life/mana · hotbar · xp · target)
  let hud = null;
  if (NEW_HUD) {
    hud = el(
      'div',
      'hudbar',
      `
      <div class="hb-menu"></div>
      <div class="hb-main">
        <div class="hb-res"><div class="hb-life"><div class="pend"></div><div class="fill"></div><span>${ui(
          MI.heart,
        )}<b class="v">–</b></span></div><div class="hb-crest">${ui(
        MI.crest,
      )}</div><div class="hb-mana"><div class="pend"></div><div class="fill"></div><span>${ui(
        MI.drop,
      )}<b class="v">–</b></span></div><div class="hb-stam" title="Stamina: rolling (Space) uses it"><div class="fill"></div></div></div>
        <div class="hb-slots"></div>
        <div class="hb-xp"><span class="lv">LV 1</span><div class="bar"><div class="fill"></div><span class="t"></span></div><span class="xt"></span></div>
      </div>
      <div class="hb-side"><div class="hb-info"><div class="hb-target"></div><div class="hb-buffs"></div></div><button class="hbm tp" title="Town portal (T): open a portal home; walk back through it to return"><i class="tp-fill"></i>${hudIc(
        'town',
      )}<span>Town</span><kbd>T</kbd></button></div>`,
    );
    hud.querySelector('.hbm.tp').onclick = () => S.onTownPortal?.();
    root.appendChild(hud);
    // title badge with a Help toggle (H), framed minimap with north marker and zoom
    const element = document.getElementById('topleft');
    // UI size: scales the bottom bar, minimap and title plaque; remembered in this browser
    // the bar shrinks below the chosen size only when the window is too narrow for it (with slot 5 the Large bar is
    // 1,303 px wide); --hbfit caps the scale in the Dark fantasy bar's transform
    const fitBar = () => {
      const hudBar = hud?.querySelector('.hudbar') || document.querySelector('.hudbar');
      if (!hudBar?.offsetWidth) return;
      document.documentElement.style.setProperty('--hbfit', ((uiWidth() - 16) / hudBar.offsetWidth).toFixed(3));
    };
    addEventListener('resize', fitBar);
    requestAnimationFrame(fitBar);
    setTimeout(fitBar, 1500);
    // Dark fantasy: these settings live in the Esc menu's Settings (setBox, src/ui/esc-menu.js), not the Help line
    const help = THEME.id === 'dark' ? setBox : element?.querySelector('.help');
    if (help && !help.querySelector('.size-setting')) {
      const hint =
        'Auto: fits your screen, so it grows on a big monitor. Small and Medium: the same size on every screen. ' +
        'Large: a step bigger than Auto.';
      const buttons = Object.entries(UI_SIZES).map(([name, { label }]) => `<button data-k="${name}">${label}</button>`);
      help.insertAdjacentHTML(
        'beforeend',
        `<span class="ui-size size-setting" title="${hint}"><em>· UI size</em>${buttons.join('')}</span>`,
      );
      const sizeButtons = [...help.querySelectorAll('.size-setting button')];
      const showSize = () => {
        for (const button of sizeButtons) {
          button.classList.toggle('sel', button.dataset.k === currentUiSize());
        }
      };
      for (const button of sizeButtons) {
        button.onclick = () => {
          setUiSize(button.dataset.k);
          showSize();
        };
      }
      showSize();
    }
    // Auto (the default; src/render/auto-quality.js): the game picks the level itself and the line says which
    if (help && !help.querySelector('.gfx')) {
      let g0 = 'auto';
      let lv = 'balanced';
      try {
        g0 = localStorage.getItem('rh-gfx') || 'auto';
        lv = localStorage.getItem('rh-gfx-auto') || 'balanced';
      } catch {}
      const G = [
        ['auto', 'Auto'],
        ['high', 'High'],
        ['balanced', 'Balanced'],
        ['battery', 'Battery saver'],
      ];
      const mark = k =>
        help
          .querySelectorAll('.gfx button')
          .forEach(element => element.classList.toggle('sel', element.dataset.g === k));
      const NAMES = {
        high: 'High',
        high1k: 'High, lighter textures',
        balanced: 'Balanced',
        low: 'Low',
        battery: 'Battery saver',
        minimum: 'Minimum',
      };
      help.insertAdjacentHTML(
        'beforeend',
        `<span class="ui-size gfx" title="Auto: the game watches its own frame rate and lowers or raises the graphics to keep it smooth on this computer (it remembers where it got to). High: as sharp as it gets. Balanced: nearly the same, much lighter; draws a little softer when the graphics chip is busy, and at 30 frames a second in town. Battery saver: 30 frames a second, no shadowing or edge smoothing effects: the coolest and quietest."><em>· Graphics</em>${G.map(
          ([k, n]) => `<button data-g="${k}">${n}</button>`,
        ).join('')}<small class="gfx-now"></small></span>`,
      );
      const now = help.querySelector('.gfx-now');
      const show = (mode, level) => {
        now.textContent = mode === 'auto' ? `currently ${NAMES[level] || level}` : '';
      };
      addEventListener('rh-gfx-level', event => show(event.detail.mode, event.detail.level));
      help.querySelectorAll('.gfx button').forEach(
        element =>
          (element.onclick = () => {
            mark(element.dataset.g);
            dispatchEvent(new CustomEvent('rh-gfx', { detail: element.dataset.g }));
          }),
      );
      mark(g0);
      show(g0, lv);
    }
    // Loot filter: which gear shows on the ground (src/main.js lootShown); hold Alt to see everything
    if (help && !help.querySelector('.lootf')) {
      let f0 = 'all';
      try {
        f0 = localStorage.getItem('rh-loot') || 'all';
      } catch {}
      const F = [
        ['all', 'All'],
        ['rare', 'Hide Normal'],
        ['unique', 'Unique+'],
      ];
      const markF = k =>
        help
          .querySelectorAll('.lootf button')
          .forEach(element => element.classList.toggle('sel', element.dataset.f === k));
      help.insertAdjacentHTML(
        'beforeend',
        `<span class="ui-size lootf" title="Which gear lying on the ground shows its name: everything, Rare and better, or Unique and better. Gold, potions, stones and quest items always show. Hold Alt to see everything."><em>· Loot</em>${F.map(
          ([k, n]) => `<button data-f="${k}">${n}</button>`,
        ).join('')}</span>`,
      );
      help.querySelectorAll('.lootf button').forEach(
        element =>
          (element.onclick = () => {
            markF(element.dataset.f);
            try {
              localStorage.setItem('rh-loot', element.dataset.f);
            } catch {}
            dispatchEvent(new CustomEvent('rh-loot', { detail: element.dataset.f }));
          }),
      );
      markF(f0);
    }
    // creature names: only when needed (hurt, pointed at, targeted), or every creature near you; passive ones in yellow
    if (help && !help.querySelector('.namesf')) {
      let n0 = 'need';
      try {
        n0 = localStorage.getItem('rh-names') || 'need';
      } catch {}
      const N = [
        ['need', 'When needed'],
        ['all', 'Show all'],
      ];
      const markN = k =>
        help
          .querySelectorAll('.namesf button')
          .forEach(element => element.classList.toggle('sel', element.dataset.n === k));
      help.insertAdjacentHTML(
        'beforeend',
        `<span class="ui-size namesf" title="Creature names: only when hurt, pointed at or targeted, or every creature near you. Passive ones (they leave you alone until attacked) show in yellow."><em>· Names</em>${N.map(
          ([k, n]) => `<button data-n="${k}">${n}</button>`,
        ).join('')}</span>`,
      );
      help.querySelectorAll('.namesf button').forEach(
        element =>
          (element.onclick = () => {
            markN(element.dataset.n);
            try {
              localStorage.setItem('rh-names', element.dataset.n);
            } catch {}
            dispatchEvent(new CustomEvent('rh-names', { detail: element.dataset.n }));
          }),
      );
      markN(n0);
    }
    // the item guide (/guide: what every item does), in a new tab so the game keeps running; Dark fantasy only
    const helpLine = element?.querySelector('.help');
    if (helpLine && THEME.id === 'dark' && !helpLine.querySelector('.guide-lnk')) {
      helpLine.insertAdjacentHTML(
        'beforeend',
        `<a class="guide-lnk" href="/guide" target="_blank" rel="noopener" title="What every item, affix, stone and potion does">· Item guide ↗</a>`,
      );
    }
    if (element && !element.querySelector('.hb-helpbtn')) {
      const hb = el('button', 'hb-helpbtn', `${ui(MI.help)}<span>Help [H]</span>${ui(MI.chev)}`);
      hb.onclick = () => document.body.classList.toggle('help-open');
      element.querySelector('#zone')?.after(hb);
      if (THEME.id === 'dark') element.querySelector('#zone')?.classList.add('in-town');
    }
    const mb = document.getElementById('mapbox');
    if (mb && !mb.querySelector('.mm-n')) {
      mb.insertAdjacentHTML(
        'afterbegin',
        '<div class="mm-frame"><i class="c1"></i><i class="c2"></i><i class="c3"></i><i class="c4"></i></div><div class="mm-n">N</div>',
      );
      const z = el('button', 'mm-zoom', ui(MI.search));
      z.title = 'Zoom the map';
      z.onclick = () => {
        S.mapZoom = S.mapZoom > 1 ? 1 : 1.8;
        z.classList.toggle('on', S.mapZoom > 1);
      };
      mb.appendChild(z);
    }
  }
  S.mapZoom = 1;

  // ---------------- menu buttons (with point badges)
  let mbtn;
  if (NEW_HUD) {
    mbtn = (k, label, key, ic) => {
      const element = el(
        'button',
        'hbm',
        `${HUD_IC[ic] ? hudIc(HUD_IC[ic]) : ui(MI[ic])}<span>${label}</span><kbd>${key}</kbd><em class="badge"></em>`,
      );
      element.onclick = () => toggle(k);
      hud.querySelector('.hb-menu').appendChild(element);
      return element;
    };
  } else {
    const menu = el('div', 'gmenu');
    root.appendChild(menu);
    mbtn = (k, label, key) => {
      const element = el('button', 'gmb', `${label}<kbd>${key}</kbd><i class="badge"></i>`);
      element.onclick = () => toggle(k);
      menu.appendChild(element);
      return element;
    };
  }
  const bInv = mbtn('inv', 'Character', 'I', 'helm');
  const bSk = mbtn('skills', 'Skills', 'K', 'swords');
  const bPa = mbtn('passives', 'Passives', 'P', 'laurel');
  const bSo = mbtn('social', 'Social', 'G', 'social');
  const togglePvp = () => send({ t: 'pvp', on: !S.me?.pvp });
  const bPvp = NEW_HUD
    ? el('button', 'hbm pvp', `${hudIc('pvp')}<span>PvP</span><kbd>O</kbd>`)
    : el('button', 'gmb pvp', 'PvP <b>off</b>');
  // Dark fantasy: PvP sits in the right panel beside Town
  bPvp.onclick = togglePvp;
  if (NEW_HUD) hud.querySelector('.hb-side').insertBefore(bPvp, hud.querySelector('.hbm.tp'));
  else root.querySelector('.gmenu').appendChild(bPvp);

  // ---------------- hotbar
  const slots = NEW_HUD ? hud.querySelector('.hb-slots') : document.querySelector('#hud .slots');
  slots.innerHTML = '';
  const bar = {};
  const mkSlot = (key, label, cls = '') => {
    const element = el('div', 'slot ' + cls);
    element.dataset.bar = key;
    element.innerHTML = `<div class="ic"></div><div class="cd"></div><span class="key">${label}</span><span class="qty"></span>`;
    slots.appendChild(element);
    bar[key] = element;
    element.addEventListener('pointerenter', event => {
      let s;
      if (key === 'lmb') {
        s = null;
      } else if (ACTIVE[S.me?.bar?.[key]]) {
        s = S.me.bar[key];
      } else {
        s = null;
      }
      if (key === 'lmb') {
        showTextTip(
          '<div class="tskill"><div class="tn">Attack</div><div class="ta">Basic weapon attack. Left-click an enemy.</div></div>',
          event,
        );
      } else if (s) {
        showTextTip(skillTip(s), event);
      } else if (BAR_KEYS.includes(key)) {
        showTextTip(
          '<div class="tskill"><div class="ta">Empty — drag a learned skill here from the Skills window (K)</div></div>',
          event,
        );
      }
    });
    element.addEventListener('pointerleave', hideTip);
    return element;
  };
  mkSlot('lmb', 'LMB');
  mkSlot('rmb', 'RMB');
  for (const slot of ['k1', 'k2', 'k3', 'k4', 'k5']) {
    mkSlot(slot, '');
  }
  slots.appendChild(el('div', 'sep'));
  mkSlot('q', '', 'pot');
  mkSlot('e', '', 'pot');
  mkSlot('space', 'Space', 'roll');
  const showKeys = () => {
    for (const { id } of KEY_SLOTS) {
      bar[id].querySelector('.key').textContent = slotKeyLabel(id);
    }
  };
  showKeys();
  onKeysChange(showKeys);
  // how much of the potion is still restoring (drains over POTION_TIME)
  for (const [k, c] of [
    ['q', 'hp'],
    ['e', 'mp'],
  ]) {
    const element = document.createElement('i');
    element.className = 'restore ' + c;
    bar[k].appendChild(element);
  }
  bar.q.querySelector('.ic').innerHTML = icon('hp_potion');
  bar.e.querySelector('.ic').innerHTML = icon('mp_potion');
  bar.space.querySelector('.ic').innerHTML = NEW_HUD ? hudIc('roll').replace('hic', 'skart') : icon('roll');
  bar.q.onclick = () => send({ t: 'potion', kind: 'hp' });
  bar.e.onclick = () => send({ t: 'potion', kind: 'mp' });

  // ---------------- drag & drop (inventory, equipment, vendor, ground, hotbar)
  const ghost = el('div', 'ghost');
  document.body.appendChild(ghost);
  // the item in a bag, worn or stash cell element
  const cellItem = element => {
    if (element.dataset.c === 'eq') return S.me.equip[element.dataset.i];
    return element.dataset.c === 'st'
      ? S.me.stash?.[+element.dataset.t]?.[+element.dataset.i]
      : S.me.inv[+element.dataset.i];
  };
  function startDrag(event, payload, html) {
    const sx = event.clientX;
    const sy = event.clientY;
    let live = false;
    const stone = payload.item?.slot === 'stone';
    // a stone: the gear it can work on
    const mark = on => {
      if (stone) {
        markStones(payload.item.base, on);
        return;
      }
      wInv.querySelectorAll('.eq').forEach(element => {
        const item = payload.item;
        const fits = on && item && item.slot === element.dataset.i;
        element.classList.toggle('can', !!fits && canEquip(item, S.me.cls, S.me.level));
        element.classList.toggle('cant', !!fits && !canEquip(item, S.me.cls, S.me.level));
      });
    };
    // Dark fantasy: an item keeps the size of the cell it was picked up from, held where it was grabbed
    const r = THEME.id === 'dark' && payload.item && event.currentTarget?.getBoundingClientRect?.();
    const ox = r ? sx - r.left : 22 * uiScale();
    const oy = r ? sy - r.top : 22 * uiScale();
    const mv = event => {
      if (!live && Math.hypot(event.clientX - sx, event.clientY - sy) > 5) {
        live = true;
        ghost.innerHTML = html;
        ghost.style.width = r ? toUi(r.width) + 'px' : '';
        ghost.style.height = r ? toUi(r.height) + 'px' : '';
        ghost.style.display = 'block';
        hideTip();
        S.drag = payload;
        mark(true);
      }
      if (live) moveTo(ghost, toUi(event.clientX - ox), toUi(event.clientY - oy));
    };
    const up = event => {
      removeEventListener('pointermove', mv);
      removeEventListener('pointerup', up);
      if (!live) {
        payload.onClick?.(event);
        return;
      }
      ghost.style.display = 'none';
      S.drag = null;
      mark(false);
      const t = document.elementFromPoint(event.clientX, event.clientY);
      const cell = t?.closest('[data-c],[data-bar],[data-drop]');
      if (payload.skill) {
        if (cell?.dataset.bar && BAR_KEYS.includes(cell.dataset.bar)) {
          send({ t: 'bind', key: cell.dataset.bar, s: payload.skill });
        }
        return;
      }
      if (payload.barKey) {
        if (cell?.dataset.bar && BAR_KEYS.includes(cell.dataset.bar)) {
          send({ t: 'bind', key: cell.dataset.bar, s: S.me.bar[payload.barKey] });
        } else if (!cell) send({ t: 'bind', key: payload.barKey, s: null });
        return;
      }
      const to =
        cell?.dataset.c &&
        (cell.dataset.c === 'st'
          ? { c: 'st', t: +cell.dataset.t, i: +cell.dataset.i }
          : { c: cell.dataset.c, i: cell.dataset.c === 'inv' ? +cell.dataset.i : cell.dataset.i });
      const onto = to && cellItem(cell);
      // a Sealstone: choose the affix to keep first
      if (stone && payload.item.base === 'seal' && onto && !isStack(onto)) {
        sealPicker(payload.from, to, onto, event);
      } else if (to) {
        send({ t: 'inv', op: 'move', a: payload.from, b: to });
        if (stone && onto && stoneFits(payload.item.base, onto)) hitAt(to, payload.item.base);
      } else if (cell?.dataset.drop === 'anvil' && payload.item && !stone) {
        // onto Oswin's anvil
        S.forge = { uid: payload.item.uid, res: null };
        render();
      } else if (cell?.dataset.drop?.startsWith('look-') && payload.item) {
        // onto Sabine's slots
        if (glamour.place(cell.dataset.drop.slice(5), payload.item)) render();
      } else if (cell?.dataset.drop === 'vendor' && payload.from.c === 'inv' && S.vendor) {
        confirmSell(payload.item, payload.from, event);
      } else if (cell?.dataset.drop === 'sellzone' && payload.from.c === 'inv' && payload.item) {
        confirmSell(payload.item, payload.from, event);
      } else if (cell?.dataset.drop?.startsWith('trade') && payload.from.c === 'inv' && isGem(payload.item)) {
        // the gem trader's slots
        const k = +cell.dataset.drop.slice(5);
        if (!TR.pick.includes(payload.item.uid)) {
          TR.pick[k] = payload.item.uid;
          TR.last = null;
          render();
        }
      } else if (cell?.dataset.drop === 'ptrade' && payload.from.c === 'inv' && S.trade) {
        // onto your half of a trade
        send({ t: 'trade', op: 'put', i: payload.from.i });
      } else if (cell?.dataset.drop === 'mksell' && payload.from.c === 'inv' && S.mk) {
        // onto the market's Sell tab
        mkPick(payload.from.i);
      } else if (payload.from.c === 'inv' && payload.item && droppedOnShop(t)) {
        confirmSell(payload.item, payload.from, event);
      } else if (t?.id === 'game') send({ t: 'inv', op: 'drop', a: payload.from });
    };
    addEventListener('pointermove', mv);
    addEventListener('pointerup', up);
  }
  // hotbar: drag a bound skill to rebind or off the bar to clear
  for (const barKey of BAR_KEYS) {
    bar[barKey].addEventListener('pointerdown', event => {
      const s = S.me?.bar?.[barKey];
      if (s && event.button === 0) {
        startDrag(event, { barKey: barKey }, `<div class="slotg">${skillIcon(s)}</div>`);
      }
    });
  }

  // weapons and shields show the icon rendered from their Blender model (look follows the item tier); the rest keep
  // drawn icons
  const potIcon = (base, tier) => icon(base + (tier > 1 ? tier : '')); // bottle sizes: small, medium, large
  const art = item => {
    if (item.slot === 'book') {
      return `<span class="bookic"><i>${skillIcon(bookSkill(item))}</i></span>`;
    }
    if (item.slot === 'potion') return potIcon(item.base, potionTier(item));
    if (item.slot === 'stone') {
      return `<img src="/img/items/${item.base}stone.png" alt="" draggable="false">`;
    }
    if (isGem(item)) {
      return `<img src="/img/items/${item.base}.png" alt="" draggable="false"><i class="grade">${gemGradeName(
        item,
      )}</i>`;
    }
    if (isSocketItem(item)) {
      return `<img src="/img/items/${item.base}.png" alt="" draggable="false">`;
    }
    /* skill gems (their grade in the corner) and gem sockets (shared/gems.js) */ const u = itemPictureUrl(
      item,
      S.me?.cls,
    );
    return u ? `<img src="${u}" alt="" draggable="false">` : icon(item.base);
  };
  // the item's quality, bottom right
  const qBadge = item => {
    const q = itemQuality(item);
    return q == null ? '' : `<i class="iq q-${qualityTier(q)}">${q}%</i>`;
  };
  const cellHtml = item =>
    item
      ? `<div class="it r${item.rarity}${
          item.slot === 'stone' || item.slot === 'socket' || item.slot === 'book' ? ' stone' : isGem(item) ? ' gem' : ''
        }"${
          item.slot === 'stone'
            ? ` style="--sc:${STONES[item.base]?.col}"`
            : isGem(item)
            ? ` style="--sc:${GEMS[gemId(item)].col}"`
            : item.slot === 'socket'
            ? ` style="--sc:${SOCKETS[item.base]?.col}"`
            : item.slot === 'book'
            ? ` style="--sc:${BOOK_COL}"`
            : ''
        }>${art(item)}${item.qty > 1 ? `<b>${item.qty}</b>` : qBadge(item)}${
          upOf(item) ? `<u class="up">+${upOf(item)}</u>` : ''
        }${lockBadgeHtml(item)}</div>`
      : '';
  function bindItemCell(d, item, from, mode) {
    if (!item) return;
    d.addEventListener('pointerenter', event =>
      showItemTip(
        item,
        event,
        S.vendor && S.vendor.kind !== 'stash' && S.venTab !== 'forge' && from.c === 'inv' ? 'sell' : mode,
      ),
    );
    d.addEventListener('pointermove', placeTip);
    d.addEventListener('pointerleave', hideTip);
    let onClick;
    if (!AUTO_CMP && from.c === 'inv' && (isGem(item) || isSocketItem(item))) {
      onClick = event => {
        hideTip();
        gemMenu(item, event, from);
      };
    } else if (!AUTO_CMP && from.c === 'inv' && item.slot === 'book') {
      onClick = event => {
        hideTip();
        bookMenu(item, event, from);
      };
    } else if (!AUTO_CMP && from.c === 'inv' && item.slot === 'stone') {
      onClick = event => {
        hideTip();
        stoneMenu(item, event, from);
      };
    } else if (!AUTO_CMP && from.c === 'inv' && !isStack(item)) {
      onClick = event => {
        hideTip();
        itemMenu(item, mode, d, event, null, from);
      };
    } else if (!AUTO_CMP && from.c === 'eq') {
      onClick = event => {
        hideTip();
        wornMenu(item, event, from);
      };
    } else if (!AUTO_CMP && from.c === 'st' && !isStack(item)) {
      onClick = event => {
        hideTip();
        stashMenu(item, event, from);
      };
    } else {
      onClick = null;
    }
    d.addEventListener('pointerdown', event => {
      if (event.button === 0) startDrag(event, { from, item: item, onClick }, cellHtml(item));
    });
    d.addEventListener('contextmenu', event => {
      event.preventDefault();
      closeMenu();
      unpin();
      hideTip();
      // trading: into your offer
      if (S.trade && from.c === 'inv') {
        send({ t: 'trade', op: 'put', i: from.i });
      } else if (S.mk && from.c === 'inv') {
        // the market open: to sell it
        mkPick(from.i);
      } else if (S.vendor && S.venTab === 'forge') {
        // forge open: right-click puts it on the anvil
        if (item.slot !== 'stone') {
          S.forge = { uid: item.uid, res: null };
          render();
        }
      } else if (S.vendor?.kind === 'looks') {
        // the glamourer: into her window
        if (glamour.pick(item)) render();
      } else if (from.c === 'eq') {
        send({ t: 'inv', op: 'unequip', slot: from.i });
      } else if (from.c === 'st') {
        // the stash: into the bag
        send({ t: 'inv', op: 'withdraw', tab: from.t, i: from.i });
      } else if (S.vendor?.kind === 'stash') {
        // at the stash: the bag into the open tab
        send({ t: 'inv', op: 'deposit', i: from.i, tab: S.stTab | 0 });
      } else if (S.vendor) send({ t: 'inv', op: 'sell', v: S.vendor.id, i: from.i });
      else send({ t: 'inv', op: 'equip', i: from.i });
    });
  }

  // ---------------- character / inventory window
  const SLOT_LABEL = {
    weapon: 'Weapon',
    offhand: 'Shield',
    helmet: 'Helmet',
    body: 'Body',
    gloves: 'Gloves',
    boots: 'Boots',
    legs: 'Legs',
    amulet: 'Necklace',
    ring: 'Ring',
    belt: 'Belt',
  };
  // live 3D figure in the middle of the character window (kept between re-renders)
  let preview = null;
  const figBox = el('div', 'figure');
  figBox.innerHTML = '<div class="fig-hint">drag to turn</div>';

  // drawn finer when the interface is zoomed up, so the figure stays sharp
  function sharpenPreview() {
    preview?.setPixelRatio(Math.min(3, Math.min(devicePixelRatio, 2) * uiScale()));
  }
  addEventListener('resize', sharpenPreview);
  function updatePreview(me) {
    if (!getMe) return;
    if (!preview) {
      try {
        preview = NEW_HUD ? createPreview(260, 345, { stage: 'woodland' }) : createPreview(196, 300);
        sharpenPreview();
        figBox.prepend(preview.el);
      } catch (error) {
        console.warn('Character preview unavailable', error);
        return;
      }
    }
    const who = getMe();
    if (who?.look) preview.setLook(who.look);
    const { weapon, offhand } = me.equip;
    const armour = ['helmet', 'body', 'gloves', 'boots', 'legs'].map(slot => armourCode(me.equip[slot]));
    preview.setEquip(
      weapon?.base,
      offhand?.base === 'shield',
      armour,
      armourCode(weapon),
      armourCode(offhand),
      weapon?.leg || weapon?.set || null,
      forgeGlints(me.equip),
    );
    preview.start();
  }
  function renderInv() {
    const me = S.me;
    const element = wInv.querySelector('.gwb');
    if (!me) return;
    const stats = me.stats;
    const who = getMe?.() || {};
    const slotIc = {
      weapon: me.cls === 'archer' ? 'bow' : 'sword1',
      offhand: 'shield',
      helmet: 'helmet',
      body: 'body',
      gloves: 'gloves',
      boots: 'boots',
      legs: 'legs',
      amulet: 'amulet',
      ring: 'ring',
      belt: 'belt',
    };
    const eq = (s, cls = '') => {
      const item = me.equip[s];
      const na = s === 'offhand' && me.cls === 'archer';
      return `<div class="eq eq-${s} ${cls}${item ? ' full' : ''}${
        na ? ' na' : ''
      }" data-c="eq" data-i="${s}"><i class="eqbg">${icon(slotIc[s])}</i><span>${
        na ? 'Warrior only' : SLOT_LABEL[s]
      }</span>${cellHtml(item)}</div>`;
    };
    element.innerHTML = `<div class="who"><b>${esc(who.name || '')}</b><small>Level ${me.level} ${
      CLASSES[me.cls].name
    }</small></div>
      <div class="paper">
        <div class="pcol">${eq('helmet')}${eq('weapon', 'tall')}${eq('gloves')}${eq('legs')}${eq('boots')}</div>
        <div class="figure"></div>
        <div class="pcol">${eq('amulet')}${eq('body', 'tall')}${eq('belt')}${eq('offhand')}</div>
      </div>
      <div class="stats">
        <div><span>Life</span><b>${me.hp ?? ''} / ${stats.maxHp}</b></div><div><span>Mana</span><b>${me.mp ?? ''} / ${
      stats.maxMp
    }</b></div>
        <div><span>Damage</span><b>${stats.dmgMin}–${stats.dmgMax}</b></div><div><span>Attacks/s</span><b>${
      stats.aps
    }</b></div>
        <div><span>Armour</span><b>${stats.armor}</b></div><div><span>Crit</span><b>${stats.crit}% ×${
      stats.critMulti
    }%</b></div>
        <div><span>Move speed</span><b>${stats.ms}</b></div><div><span>Stamina</span><b>${stats.maxSt} (+${
      stats.stRegen
    }/s)</b></div><div><span>Block</span><b>${stats.block}%</b></div>
        <div><span>Item rarity</span><b>+${stats.mf}%</b></div><div><span>Gold found</span><b>+${stats.gf}%</b></div>
      </div>
      <div class="bag">${Array.from(
        { length: INV_SIZE },
        (_, i) => `<div class="cell" data-c="inv" data-i="${i}">${cellHtml(me.inv[i])}</div>`,
      ).join('')}</div>
      ${goldLine(me)}`;
    element.querySelector('.figure').replaceWith(figBox);
    updatePreview(me);
    element
      .querySelectorAll('.eq')
      .forEach(element =>
        bindItemCell(element, me.equip[element.dataset.i], { c: 'eq', i: element.dataset.i }, 'equipped'),
      );
    element
      .querySelectorAll('.cell')
      .forEach(element =>
        bindItemCell(element, me.inv[+element.dataset.i], { c: 'inv', i: +element.dataset.i }, 'inv'),
      );
  }

  // ---------------- Dark fantasy character window: portrait header, Character / Inventory tabs,
  // paper doll with the live figure, offence and defence stats, and a filterable, searchable, sortable bag.
  const CW = { tab: 'char', filter: 'all', search: '', sort: 'default', built: false };
  const FILTERS = [
    ['all', 'All', null],
    ['weapon', 'Weapons', 'sword1'],
    ['body', 'Body armour', 'body'],
    ['helmet', 'Helmets', 'helmet'],
    ['gloves', 'Gloves', 'gloves'],
    ['boots', 'Boots', 'boots'],
    ['legs', 'Trousers', 'legs'],
    ['offhand', 'Shields', 'shield'],
    ['amulet', 'Necklaces and rings', 'amulet'],
    ['belt', 'Belts', 'belt'],
    ['potion', 'Potions and stones', 'hp_potion'],
  ];
  const SLOT_ORDER = [
    'weapon',
    'offhand',
    'helmet',
    'body',
    'gloves',
    'boots',
    'legs',
    'amulet',
    'ring',
    'belt',
    'potion',
    'stone',
  ];
  let portraitTimer = 0;
  // ---------------- the character window, Dark fantasy (the top from the design concept): one window, no tabs.
  // The header (class emblem, name, level and class), the equipment round the live figure with each slot named and a
  // Character stats bar that folds the numbers out; under them the inventory as it was (gold and materials, filters,
  // the bag).
  function toggleSide() {
    // hidden beside the forge: show it again
    if (wInv.classList.contains('fw-hold')) {
      wInv.classList.remove('fw-hold');
      if (wInv.classList.contains('side-open')) return syncSideBar();
    }
    const o = !wInv.classList.contains('side-open');
    wInv.classList.toggle('side-open', o);
    try {
      localStorage.setItem('rh-cwside', o ? '1' : '0');
    } catch {}
    syncSideBar();
    fitSide();
  }
  // the stats panel takes two columns when there's room for them left of the Character window, one when there isn't
  // (checked on each redraw, while the window is dragged and when the browser window changes size)
  function fitSide() {
    if (!wInv.classList.contains('cw2w') || !wInv.classList.contains('side-open')) return;
    const available = toUi(wInv.getBoundingClientRect().left);
    wInv.classList.toggle('cs-wide', available >= 662);
    wInv.classList.toggle('stats-inset', available < 372);
  }
  addEventListener('resize', () => {
    if (S.open.inv) fitSide();
  });
  const syncSideBar = () =>
    wInv
      .querySelector('.cw2-sbar')
      ?.classList.toggle('open', wInv.classList.contains('side-open') && !wInv.classList.contains('fw-hold'));
  function buildCharWindow() {
    if (!wInv.querySelector('.cw-side')) {
      wInv.insertAdjacentHTML('beforeend', '<div class="cw-side"><div class="cs2-sheet"></div></div>');
      try {
        wInv.classList.toggle('side-open', localStorage.getItem('rh-cwside') === '1');
      } catch {
        wInv.classList.remove('side-open');
      }
      const sideEl = wInv.querySelector('.cw-side');
      let tipK = null;
      sideEl.addEventListener('pointermove', event => {
        const element = event.target.closest?.('[data-st]');
        const k = element?.dataset.st || null;
        if (k !== tipK) {
          tipK = k;
          if (k) showTextTip(statTip(k), event);
          else hideTip();
        } else if (k) placeTip(event);
      });
      sideEl.addEventListener('pointerleave', () => {
        tipK = null;
        hideTip();
      });
      sideEl.addEventListener('click', event => {
        if (event.target.closest('.cs2-x')) return toggleSide();
        const element = event.target.closest('.cs2-view');
        if (!element) return;
        const item = SLOTS.map(slot => S.me?.equip?.[slot]).find(x => x?.uid == element.dataset.uid);
        if (!item) return;
        const bounds = element.getBoundingClientRect();
        unpin();
        showItemTip(item, { clientX: bounds.right, clientY: bounds.top }, 'equipped', false);
        tip.insertAdjacentHTML('beforeend', '<div class="thint">Click anywhere or press Esc to close</div>');
        placeTip({ clientX: bounds.right, clientY: bounds.top - 40 });
        pinned = true;
        tip.classList.add('pinned');
        event.stopPropagation();
      });
    }
    wInv.classList.add('cw2w');
    const head = wInv.querySelector('.gwh span');
    head.innerHTML = `<i class="cw-emb"></i><i class="cw-wreath">${ui(MI.laurel)}</i>
      <div class="cw-who"><b class="nm"></b><small class="lc"></small></div>`;
    wInv.querySelector('.gwb').innerHTML = `
      <section class="cw2-char">
        <div class="cw2-doll"><div class="cw2-col l"></div><div class="figure"></div><div class="cw2-col r"></div></div>
        <button class="cw2-sbar">${ui(MI.swords)}<span>Character stats</span>${ui(MI.chev)}</button>
      </section>
      <div class="cw-inv">
        <div class="cw-invhead">${ui(
          MI.bag,
        )}<span class="h">Inventory</span><span class="cnt" data-tip="bag"></span><span class="gold" data-tip="gold">${icon(
      'gold',
    )}<b></b></span><span class="mat" data-tip="scrap">${icon(
      'scrap',
    )}<b></b></span><span class="mat g" data-tip="gstone">${icon('gstone')}<b></b></span></div>
        <div class="cw-tools"><div class="cw-filters">${FILTERS.map(
          ([k, label, ic]) =>
            `<button data-f="${k}" title="${label}">${ic ? icon(ic) : ui(MI.grid) + '<span>All</span>'}</button>`,
        ).join('')}</div>
          <label class="cw-search">${ui(MI.search)}<input type="text" placeholder="Search…" spellcheck="false"></label>
          <select class="cw-sort"><option value="default">Sort: Bag</option><option value="type">Sort: Type</option><option value="rarity">Sort: Rarity</option><option value="level">Sort: Level</option><option value="quality">Sort: Quality</option></select></div>
        <div class="bag cw-bag"></div>
      </div>`;
    const element = wInv.querySelector('.gwb');
    element.querySelectorAll('.cw-filters button').forEach(
      element =>
        (element.onclick = () => {
          CW.filter = element.dataset.f;
          renderInvDark();
        }),
    );
    element.querySelector('.cw-search input').oninput = event => {
      CW.search = event.target.value.trim().toLowerCase();
      renderBag();
    };
    element.querySelector('.cw-sort').onchange = event => {
      CW.sort = event.target.value;
      renderBag();
    };
    element.querySelector('.cw2-sbar').onclick = toggleSide;
    // what each currency in the inventory's header is, on hover: gold, Iron Scrap, Golden Stones and the bag's space
    wInv.querySelectorAll('[data-tip]').forEach(element => {
      element.addEventListener('pointerenter', event => showTextTip(currencyTip(element.dataset.tip), event));
      element.addEventListener('pointermove', placeTip);
      element.addEventListener('pointerleave', hideTip);
    });
    CW.built = true;
  }
  const fmtN = n => (n || 0).toLocaleString('en-US');
  function currencyTip(k) {
    const me = S.me || {};
    const mats = me.mats || {};
    const used = (me.inv || []).filter(Boolean).length;
    const T = {
      gold: [
        '#f2d24a',
        'Gold',
        `You have <b>${fmtN(me.gold)}</b>.`,
        "Spent at the vendors, on forging and rerolling at Oswin's, and on stash tabs. Creatures, chests, Rift Stones and quests give it, and selling gear.",
      ],
      scrap: [
        '#e8e0d0',
        MATS.scrap.name,
        `You have <b>${fmtN(mats.scrap)}</b>.`,
        `${MATS.scrap.desc} Get more by salvaging gear at Oswin's (the Salvage tab); bosses, guardians, Rift Stones and chests drop it too.`,
      ],
      gstone: [
        '#f2c84a',
        MATS.gstone.name + 's',
        `You have <b>${fmtN(mats.gstone)}</b>.`,
        `${MATS.gstone.desc} Salvaging Unique and Legendary gear can give one; bosses, Rift Stones and iron-bound chests drop them.`,
      ],
      bag: [
        '#e8c890',
        'Bag',
        `<b>${used}</b> of ${INV_SIZE} cells used.`,
        "Potions and crafting stones stack in one cell; gold and materials take no space. Your house's stash holds more.",
      ],
    }[k];
    if (!T) return '';
    return `<div class="tn" style="color:${T[0]}">${esc(T[1])}</div><div class="tq">${
      T[2]
    }</div><div class="tsep"></div><div class="ta cur-tip">${T[3]}</div>`;
  }
  const statRow = (ic, label, val) => `<div><i>${ic}</i><span>${label}</span><b>${val}</b></div>`;
  function renderBag() {
    const me = S.me;
    const bag = wInv.querySelector('.cw-bag');
    if (!me || !bag) return;
    const match = item =>
      item &&
      (CW.filter === 'all' ||
        item.slot === CW.filter ||
        (CW.filter === 'potion' && (item.slot === 'stone' || item.slot === 'book')) ||
        (CW.filter === 'amulet' && item.slot === 'ring')) &&
      (!CW.search ||
        item.name.toLowerCase().includes(CW.search) ||
        (BASES[item.base]?.label || '').toLowerCase().includes(CW.search));
    let order = Array.from({ length: INV_SIZE }, (_, i) => i);
    if (CW.filter !== 'all' || CW.search || CW.sort !== 'default') {
      const hits = order.filter(i => match(me.inv[i]));
      const key = {
        type: i => SLOT_ORDER.indexOf(me.inv[i].slot) * 1000 - me.inv[i].lvl,
        rarity: i => -me.inv[i].rarity * 1000 - me.inv[i].lvl,
        level: i => -me.inv[i].lvl * 10 - me.inv[i].rarity,
        quality: i => -(itemQuality(me.inv[i]) ?? -1) * 100 - me.inv[i].rarity,
        default: i => i,
      }[CW.sort];
      hits.sort((a, b2) => key(a) - key(b2) || a - b2);
      order = [...hits, ...order.filter(i => !me.inv[i])]; // empty slots stay usable as drop targets
    }
    bag.innerHTML = order
      .map(i => `<div class="cell" data-c="inv" data-i="${i}">${cellHtml(me.inv[i])}</div>`)
      .join('');
    bag
      .querySelectorAll('.cell')
      .forEach(element =>
        bindItemCell(element, me.inv[+element.dataset.i], { c: 'inv', i: +element.dataset.i }, 'inv'),
      );
    const used = me.inv.filter(Boolean).length;
    wInv.querySelector('.cw-invhead .cnt').innerHTML = `${ui(MI.bag)} ${used} / ${INV_SIZE}`;
  }
  function renderInvDark() {
    const me = S.me;
    if (!me) return;
    if (!CW.built) buildCharWindow();
    const who = getMe?.() || {};
    const element = wInv.querySelector('.gwb');
    const archer = me.cls === 'archer';
    wInv.querySelector('.cw-emb').innerHTML = icon(archer ? 'bow' : 'sword1');
    wInv.querySelector('.cw-who .nm').textContent = who.name || '';
    wInv.querySelector('.cw-who .lc').textContent = `Level ${me.level} · ${CLASSES[me.cls].name}`;
    {
      const element = wInv.querySelector('.cw-invhead');
      element.querySelector('.gold b').textContent = fmtN(me.gold);
      element.querySelector('[data-tip=scrap] b').textContent = fmtN(me.mats?.scrap);
      element.querySelector('[data-tip=gstone] b').textContent = fmtN(me.mats?.gstone);
    }
    element
      .querySelectorAll('.cw-filters button')
      .forEach(element => element.classList.toggle('sel', element.dataset.f === CW.filter));
    // the equipment, named, round the figure (a shield only for warriors)
    const slotIc = {
      weapon: archer ? 'bow' : 'sword1',
      offhand: 'shield',
      helmet: 'helmet',
      body: 'body',
      gloves: 'gloves',
      boots: 'boots',
      legs: 'legs',
      amulet: 'amulet',
      ring: 'ring',
      belt: 'belt',
    };
    const label = {
      weapon: archer ? (me.equip.weapon?.base === 'crossbow' ? 'Crossbow' : 'Bow') : 'Weapon',
      offhand: 'Shield',
      helmet: archer ? 'Hood' : 'Helmet',
      body: 'Armour',
      gloves: archer ? 'Gloves' : 'Gauntlets',
      boots: 'Boots',
      legs: archer ? 'Trousers' : 'Legs',
      amulet: 'Necklace',
      ring: 'Ring',
      belt: 'Belt',
    };
    const eq = sl => {
      const item = me.equip[sl];
      return `<div class="cw2-slot"><span>${label[sl]}</span><div class="eq eq-${sl}${
        item ? ' full r' + (item.rarity | 0) : ''
      }" data-c="eq" data-i="${sl}"><i class="eqbg">${icon(slotIc[sl])}</i>${cellHtml(item)}</div></div>`;
    };
    const weapons = archer ? eq('weapon') : `<div class="cw2-pair">${eq('weapon')}${eq('offhand')}</div>`;
    element.querySelector('.cw2-col.l').innerHTML = eq('helmet') + weapons + eq('gloves') + eq('boots');
    const right = element.querySelector('.cw2-col.r');
    const jewellery = eq('amulet') + eq('ring');
    const torso = eq('body') + eq('belt');
    right.innerHTML = `<div class="cw2-pair">${jewellery}</div>` + torso + eq('legs');
    const figure = element.querySelector('.cw2-doll .figure');
    if (figure && figure !== figBox) figure.replaceWith(figBox);
    if (!figBox.querySelector('.fig-hint2')) {
      figBox.querySelector('.fig-hint')?.remove();
      const arrow = ui(MI.rotate);
      figBox.insertAdjacentHTML('beforeend', `<div class="fig-hint2">${arrow}Drag to rotate${arrow}</div>`);
    }
    updatePreview(me);
    element
      .querySelectorAll('.cw2-doll .eq')
      .forEach(element =>
        bindItemCell(element, me.equip[element.dataset.i], { c: 'eq', i: element.dataset.i }, 'equipped'),
      );
    const side = wInv.querySelector('.cs2-sheet');
    const crest = wInv.querySelector('.gwh .cw-emb').outerHTML + wInv.querySelector('.gwh .cw-wreath').outerHTML;
    renderStats(side, me, { name: who.name, crest, art, esc });
    fitSide();
    syncSideBar();
    clearInterval(portraitTimer);
    renderBag();
  }

  // ---------------- vendor window
  const DARK_SMITH = () => THEME.id === 'dark' && S.vendor?.id === 'smith';
  // Oswin's and Mira's windows, Dark fantasy (one look for both)
  const DARK_SHOP = () => THEME.id === 'dark' && !!S.vendor && S.vendor.kind !== 'stash';
  function openVendor(v) {
    if (v.kind === 'market') return openMarket();
    S.vendor = v;
    S.venTab = 'shop';
    const element = wVen.querySelector('.gwh span');
    // the bag beside it
    if (v.kind === 'stash') {
      CW.tab = 'inv';
      S.stTab = Math.min(S.stTab | 0, (S.me?.stash?.length || 1) - 1);
      S.stBuy = false;
    }
    // the shop starts on All, the first item chosen
    if (v.kind !== 'stash') {
      SH.filter = 'all';
      SH.sel = null;
      SH.sellUid = null;
    }
    wVen.classList.toggle('smith-hdr', THEME.id === 'dark' && v.id === 'smith'); // Oswin's banner header (the art)
    // and Mira's, the same way without tabs
    wVen.classList.toggle('herb-hdr', THEME.id === 'dark' && v.id === 'herbalist');
    if (THEME.id === 'dark' && v.kind !== 'stash') {
      element.innerHTML = `<i class="fl"></i><span class="ttl">${
        v.kind === 'board'
          ? `<i class="crest">${ui(MI.laurel)}</i>`
          : v.id === 'smith'
          ? `<i class="crest">${ui(MI.crest)}</i>`
          : v.id === 'herbalist' && THEME.id === 'dark'
          ? `<i class="crest">${ui(MI.drop)}</i>`
          : ''
      }<b>${esc(v.name)}</b><small>${
        v.kind === 'board'
          ? 'Contracts of the day'
          : v.kind === 'way'
          ? 'Waystone · travel between the lit stones'
          : v.kind === 'potions'
          ? 'Potions and remedies'
          : v.kind === 'books'
          ? 'Skill books · test stock'
          : v.kind === 'gems'
          ? 'Gem trader · three gems for one'
          : 'Equipment workshop'
      }</small></span><i class="fl"></i>`;
    } else {
      element.textContent = v.name;
    }
    wVen.classList.add('open');
    place(wVen);
    front(wVen);
    if (!S.open.inv && v.kind !== 'way') toggle('inv');
    S.open.skills = false;
    wSk.classList.remove('open');
    render();
  }
  // Oswin's Dark fantasy header: his banner behind the title, and the Shop / Forge / Salvage tabs inside it
  function syncSmithHeader() {
    const element = wVen.querySelector('.gwh');
    let ht = element.querySelector('.htabs');
    wVen.classList.toggle('herb-hdr', THEME.id === 'dark' && S.vendor?.id === 'herbalist');
    if (!DARK_SMITH()) {
      wVen.classList.remove('smith-hdr');
      ht?.remove();
      return;
    }
    wVen.classList.add('smith-hdr');
    if (!ht) {
      element.insertAdjacentHTML('beforeend', '<div class="vtabs htabs"></div>');
      ht = element.querySelector('.htabs');
    }
    ht.innerHTML = tabBtns();
    bindVenTabs(ht);
  }
  function renderVendor() {
    if (!S.vendor || !S.me) return;
    const element = wVen.querySelector('.gwb');
    const me = S.me;
    const wide = DARK_SHOP(); // every Dark fantasy shop tab is wide: the shop, the forge and salvage
    wVen.classList.toggle('smith-dk', DARK_SHOP());
    wVen.classList.toggle('fw-wide', wide);
    const hold = wide || S.vendor.kind === 'stash'; // the stash, like the wide forge, would sit under the Stats panel
    // the wide forge would sit under the Stats panel: tuck it away (its tab brings it back)
    if (hold !== wVen._wide) {
      wVen._wide = hold;
      wInv.classList.toggle('fw-hold', hold);
      syncSideBar();
    }
    wVen.classList.toggle('stash-w', S.vendor.kind === 'stash');
    syncSmithHeader();
    if (S.vendor.kind === 'stash') return renderStash(element, me);
    // the gem trader
    if (S.vendor.kind === 'gems') return renderTrader(element, me);
    // the bounty board
    if (S.vendor.kind === 'board') return renderBoard(element, me);
    if (S.vendor.kind === 'way') return renderWays(element, me);
    // Sabine the Glamourer (src/ui/glamour.js)   // a waystone
    if (S.vendor.kind === 'looks') return glamour.render(element, me);
    if (S.vendor.id === 'smith' && S.venTab === 'forge') return renderForge(element, me);
    if (S.vendor.id === 'smith' && S.venTab === 'salvage') return renderSalvage(element, me);
    if (DARK_SHOP()) return renderShopDark(element, me);
    let list;
    if (S.vendor.kind === 'books') {
      list = bookStock();
    } else if (S.vendor.kind === 'potions') {
      list = POTION_TIERS.flatMap((potionTier, index) =>
        ['hp_potion', 'mp_potion'].map(b => genPotion(b, 1, index + 1)),
      );
    } else {
      // Small, Medium, Large: [hp, mp] each
      list = me.vendor;
    }
    element.innerHTML = `<div class="vhint">${
      S.vendor.kind === 'potions'
        ? `Potions and remedies. Your belt holds ${beltCap(S.me?.equip, 'hp_potion')} healing and ${beltCap(
            S.me?.equip,
            'mp_potion',
          )} mana potions; a bigger bottle becomes your size, and the potions you find come in it.`
        : `Stock changes every time you gain a level.${
            AUTO_CMP ? '' : ' Click an item to buy it or compare it with yours.'
          }`
    } ${
      AUTO_CMP || S.vendor.kind === 'potions' ? 'Click to buy · right-click' : 'Right-click'
    } or drag your items here to sell.</div>
      <div class="vgrid" data-drop="vendor">${
        list
          .map((item, index) => {
            const lock = item.slot === 'potion' && me.level < item.lvl;
            return `<div class="vcell${lock ? ' locked' : ''}" data-i="${index}">${cellHtml(item)}${
              lock ? `<i class="lockv">Lv ${item.lvl}</i>` : ''
            }<em class="${me.gold >= buyPrice(item) && !lock ? '' : 'bad'}">${buyPrice(item)}</em></div>`;
          })
          .join('') || '<div class="vhint">Sold out — come back after your next level.</div>'
      }</div>
      ${goldLine(me)}`;
    if (S.vendor.id === 'smith') {
      element.insertAdjacentHTML('afterbegin', venTabs());
      bindVenTabs(element);
    }
    element.querySelectorAll('.vcell').forEach(element => {
      const item = list[+element.dataset.i];
      element.addEventListener('pointerenter', event => showItemTip(item, event, 'buy'));
      element.addEventListener('pointermove', placeTip);
      element.addEventListener('pointerleave', hideTip);
      const buy = () => send({ t: 'inv', op: 'buy', v: S.vendor.id, i: +element.dataset.i });
      // Dark fantasy: gear opens the menu (Buy, Compare with current); potions are bought straight away
      element.addEventListener('click', event => {
        if (AUTO_CMP || item.slot === 'potion') return buy();
        hideTip();
        itemMenu(item, 'buy', element, event, {
          label: `Buy for ${buyPrice(item)} gold`,
          ok: S.me.gold >= buyPrice(item),
          fn: buy,
        });
      });
    });
  }

  // ---------------- the shops, Dark fantasy (from the design concept; Oswin's gear and Mira's potions):
  // "Merchant stock" on the left (filters, cards with price), a sell area under it (drop an item from the bag to see
  // what it's worth, then Sell), and the chosen item on the right: its picture, rarity and slot, quality, a table of
  // its numbers against what you wear in that slot, its affixes, and Buy. Buying gear names the item's uid as well as
  // its place in the stock, so a stock that changed meanwhile can't sell you the wrong one.
  const SH = { filter: 'all', sel: null, sellUid: null };
  const SH_F = {
    gear: [
      ['all', 'All', null],
      ['weapon', 'Weapons', 'sword1'],
      ['armour', 'Armour', 'shield'],
      ['acc', 'Accessories', 'amulet'],
    ],
    potions: [
      ['all', 'All', null],
      ['hp', 'Healing', 'hp_potion'],
      ['mp', 'Mana', 'mp_potion'],
    ],
  };
  const shopKind = item => {
    if (item.slot === 'book') return ACTIVE[bookSkill(item)]?.cls;
    if (item.slot === 'potion') return item.base === 'hp_potion' ? 'hp' : 'mp';
    if (item.slot === 'gem' || item.slot === 'socket') return 'gem';
    if (item.slot === 'weapon') return 'weapon';
    return item.slot === 'amulet' || item.slot === 'ring' || item.slot === 'belt' ? 'acc' : 'armour';
  };
  const SLOT_NAME = {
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
  // the selected item against what you wear in its slot: [icon, label, worn, this, difference, decimals]
  function shopRows(item, cur) {
    const a = forged(item);
    const c = cur ? forged(cur) : null;
    const rows = [];
    const base = BASES[item.base] || {};
    if (item.stats?.dmgMin != null) {
      const avg = x => (x.dmgMin + x.dmgMax) / 2;
      rows.push([
        icon('sword1'),
        'Damage',
        c?.dmgMin != null ? `${c.dmgMin}–${c.dmgMax}` : '—',
        `${a.dmgMin}–${a.dmgMax}`,
        c?.dmgMin != null ? Math.round(avg(a) - avg(c)) : null,
        0,
      ]);
      rows.push([
        ui(MI.bolt),
        'Attacks/s',
        cur?.stats?.aps != null ? cur.stats.aps.toFixed(2) : '—',
        item.stats.aps.toFixed(2),
        cur?.stats?.aps != null ? item.stats.aps - cur.stats.aps : null,
        2,
      ]);
    }
    if (base.armor) {
      rows.push([icon('shield'), 'Armour', c?.armor ?? '—', a.armor, c?.armor != null ? a.armor - c.armor : null, 0]);
    }
    if (base.block) {
      rows.push([
        icon('shield'),
        'Block',
        cur?.stats?.block != null ? cur.stats.block + '%' : '—',
        base.block + '%',
        cur?.stats?.block != null ? base.block - cur.stats.block : null,
        0,
      ]);
    }
    // a necklace's or ring's own
    if (a.imp) {
      for (const [k, l, ic] of [
        ['life', 'Life', MI.heart],
        ['mana', 'Mana', MI.drop],
      ]) {
        rows.push([ui(ic), l, c?.imp ? c.imp[k] : '—', a.imp[k], c?.imp ? a.imp[k] - c.imp[k] : null, 0]);
      }
    }
    const q = itemQuality(item);
    const cq = cur ? itemQuality(cur) : null;
    if (q != null) {
      rows.push([ui(MI.star), 'Quality', cq != null ? cq + '%' : '—', q + '%', cq != null ? q - cq : null, 0]);
    }
    return rows;
  }
  const delta = (d, dec) => {
    if (d == null) return '';
    return Math.abs(d) < 1e-9
      ? '<i class="d0">±0</i>'
      : `<i class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(dec)}</i>`;
  };
  // the gem trader's window (shared/world.js VENDORS kind 'gems'; the trade: Sim.gemOp 'trade', shared/gems.js
  // tradeGems): three slots filled from the bag (click one for the picker, or drag a gem onto it; click a filled one to
  // take the gem out), what you will get, and the Trade button; the gem that came back shows in the result box until
  // the next pick
  const TR = { pick: [null, null, null], last: null };
  // the bounty board (shared/bounty.js): the day's contracts to take on the left, yours to claim on the right
  function renderBoard(element, me) {
    const bounty = me.bounty || { posted: [], taken: [], done: 0 };
    const left = Math.max(0, Math.round((me.dawn || 0) - (Date.now() - (me.dawnAt || 0)) / 1000));
    const mins = Math.ceil(left / 60);
    const chips = c => {
      const R = c.rw;
      return [
        `<span class="bb-chip gold">${icon('gold')}${R.gold} gold</span>`,
        `<span class="bb-chip xp">${R.xp} xp</span>`,
        R.scrap && `<span class="bb-chip">${R.scrap} Iron Scrap</span>`,
        R.gstone && `<span class="bb-chip gold">${R.gstone} Golden Stone</span>`,
        R.gear &&
          `<span class="bb-chip rare">A Rare piece of ${
            me.cls === 'archer' ? "an archer's" : "a warrior's"
          } gear</span>`,
      ]
        .filter(Boolean)
        .join('');
    };
    const card = (c, mine) => `<div class="bb-card ${c.t}${c.done ? ' done' : ''}"><div class="bb-head"><b>${esc(
      c.title,
    )}</b><small>posted by ${esc(c.by)}</small></div>
      <div class="bb-task">${esc(contractText(c))}</div>${
      c.t !== 'hunt' && c.where
        ? `<div class="bb-where">${esc(c.where)}</div>`
        : c.t === 'hunt' && mine && !c.done
        ? `<div class="bb-where">${me.hunt ? 'Marked on your map' : 'Out there somewhere'}</div>`
        : ''
    }
      <div class="bb-rw">${chips(c)}</div>
      ${
        mine
          ? `<div class="bb-prog"><span><u style="width:${Math.min(100, ((c.got || 0) / c.n) * 100).toFixed(
              0,
            )}%"></u></span><em>${
              c.done ? 'Fulfilled' : c.t === 'hunt' ? 'At large' : `${c.got || 0} / ${c.n}`
            }</em></div>
        <div class="bb-btns">${
          c.done ? `<button class="bb-go" data-op="claim" data-id="${c.id}">Claim the reward</button>` : ''
        }<button class="bb-drop" data-op="drop" data-id="${c.id}">Abandon</button></div>`
          : `<div class="bb-btns"><button class="bb-go" data-op="take" data-id="${c.id}"${
              bounty.taken.length >= BOUNTY.take ? ' disabled' : ''
            }>Take the contract</button></div>`
      }</div>`;
    element.innerHTML = `<div class="sh-main board"><div class="sh-left">
      <div class="sh-top"><h3>Contracts of the day</h3><span>New contracts at dawn${
        left ? ` · in ${mins} min` : ''
      } · ${bounty.done || 0} fulfilled so far</span></div>
      <div class="bb-cols"><div class="bb-col"><h4>Posted</h4>${
        bounty.posted.map(c => card(c, false)).join('') ||
        '<p class="bb-none">Nothing left on the board today. Come back at dawn.</p>'
      }</div>
      <div class="bb-col"><h4>Yours · ${bounty.taken.length} / ${BOUNTY.take}</h4>${
      bounty.taken.map(c => card(c, true)).join('') ||
      '<p class="bb-none">Take a contract, go out of the gate, and come back for the pay.</p>'
    }</div></div>
      <p class="sh-fine">A contract you have taken stays yours past dawn; the ones you leave are replaced. A hunt's creature is marked on your map until it is dead; if someone else kills it, it comes back. Rewards are paid here.</p>
    </div></div>${goldLine(me)}`;
    element
      .querySelectorAll('[data-op]')
      .forEach(
        element => (element.onclick = () => send({ t: 'bounty', op: element.dataset.op, id: element.dataset.id })),
      );
  }
  // a waystone's window (shared/waystones.js): every stone, the lit ones to travel to, the rest named only once lit
  function renderWays(element, me) {
    const lit = litWays(me);
    const here = S.vendor.w;
    element.innerHTML = `<div class="sh-main board"><div class="sh-left">
      <div class="sh-top"><h3>Waystones</h3><span>Travel to the town or any stone you have lit. You wake at the nearest lit stone when you fall.</span></div>
      <div class="way-list">${WAYSTONES.map(waystone => {
        const on = lit.includes(waystone);
        return `<div class="bb-card way${on ? '' : ' done'}"><div class="bb-head"><b>${
          on ? esc(waystone.name) : 'An unlit stone'
        }</b><small>${waystone.id === here ? 'You are here' : on ? 'Lit' : 'Walk up to it to light it'}</small></div>
          ${
            on && waystone.id !== here
              ? `<div class="bb-btns"><button class="bb-go" data-way="${waystone.id}">Travel</button></div>`
              : ''
          }</div>`;
      }).join('')}</div>
    </div></div>`;
    element.querySelectorAll('[data-way]').forEach(
      element =>
        (element.onclick = () => {
          send({ t: 'way', to: element.dataset.way });
          closeAll();
        }),
    );
  }
  function renderTrader(element, me) {
    const inv = me.inv || [];
    const picks = TR.pick.map(uid => (uid && inv.find(x => x?.uid === uid)) || null);
    TR.pick = picks.map(x => x?.uid || null);
    const full = picks.every(Boolean);
    const grade = full ? Math.min(...picks.map(x => x.g || 1)) : null;
    const outKinds = new Set(picks.filter(Boolean).map(gemId));
    const pool = liveGems().filter(k => !outKinds.has(k));
    const slot = (item, k) =>
      `<div class="tr-slot${item ? ' full' : ''}" data-k="${k}" data-drop="trade${k}" title="${
        item ? 'Click to take it out' : 'Click to choose a gem from your bag'
      }">${
        item
          ? `${art(item)}<b style="color:${GEMS[gemId(item)].col}">${esc(itemName(item))} ${gemGradeName(item)}</b>${
              gemLive(gemId(item)) ? '' : '<small>set aside</small>'
            }`
          : `<i class="tr-q">${k + 1}</i><span>Click to choose a gem, or drag one here</span>`
      }</div>`;
    let out;
    if (full) {
      out = `<img src="/img/items/socket2.png" alt="" draggable="false"><b>A gem of grade ${
        GRADES[grade - 1]
      }</b><small>one of ${pool.length} kinds, at random</small>`;
    } else if (TR.last) {
      out = `<img src="/img/items/${TR.last.base}.png" alt="" draggable="false"><b style="color:${
        GEMS[gemId(TR.last)]?.col || '#f0e2bc'
      }">${esc(TR.last.name)} ${GRADES[(TR.last.g || 1) - 1]}</b><small>yours now, in your bag</small>`;
    } else {
      out = '<i class="tr-q">?</i><span>Your new gem</span>';
    }
    element.innerHTML = `<div class="sh-main trader"><div class="sh-left">
      <div class="sh-top"><h3>Three gems for one</h3><span>Any three skill gems from your bag, of any kind or grade, the set-aside ones too. You get one gem back: a kind in play chosen at random, never one of the three, at the lowest of their grades.</span></div>
      <div class="tr-row">${picks
        .map(slot)
        .join('<i class="tr-plus">+</i>')}<i class="tr-arrow">→</i><div class="tr-out${
      full ? ' ready' : TR.last ? ' got' : ''
    }">${out}</div></div>
      <button class="tr-go"${full ? '' : ' disabled'}>${full ? 'Trade the three' : 'Choose three gems'}</button>
      <p class="sh-fine">${
        full
          ? `It could be ${pool
              .map(k => `<b style="color:${GEMS[k].col}">${GEMS[k].name}</b>`)
              .join(', ')}. The three are gone for good.`
          : 'The gems you hand in are gone for good. A set-aside gem does nothing in a skill, so those are the ones to trade.'
      }</p>
    </div></div>${goldLine(me)}`;
    element.querySelectorAll('.tr-slot').forEach(
      element =>
        (element.onclick = event => {
          const k = +element.dataset.k;
          if (TR.pick[k]) {
            TR.pick[k] = null;
            render();
          } else {
            traderPicker(k, event);
          }
        }),
    );
    const go = element.querySelector('.tr-go');
    if (go && full) {
      go.onclick = () => {
        const i = picks.map(x => inv.indexOf(x));
        TR.pick = [null, null, null];
        send({ t: 'gem', op: 'trade', v: S.vendor.id, i });
      };
    }
  }
  function traderPicker(k, e) {
    const me = S.me || {};
    const taken = new Set(TR.pick.filter(Boolean));
    const opts = (me.inv || [])
      .map((item, index) => [item, index])
      .filter(([item]) => isGem(item) && !taken.has(item.uid));
    imenu.innerHTML =
      `<div class="imhead">A gem for the trade</div>` +
      (opts.length
        ? opts
            .map(
              ([item, i]) =>
                `<button data-i="${i}" class="gp"><img src="/img/items/${item.base}.png" alt=""><span><b style="color:${
                  GEMS[gemId(item)].col
                }">${esc(itemName(item))} ${gemGradeName(item)}</b><small>${
                  gemLive(gemId(item)) ? esc(gemWhere(gemId(item))) : 'Set aside: it does nothing in a skill'
                }</small></span></button>`,
            )
            .join('')
        : '<button disabled>No gems left in your bag</button>');
    imenu.querySelectorAll('[data-i]').forEach(
      element =>
        (element.onclick = () => {
          closeMenu();
          TR.pick[k] = me.inv[+element.dataset.i].uid;
          TR.last = null;
          render();
        }),
    );
    imenu.classList.add('gems');
    placeMenu(e);
  }
  function tradeResult(e) {
    TR.last = e.to;
    TR.pick = [null, null, null];
    render();
  }
  function renderShopDark(element, me) {
    const previous = element.querySelector('.sh-grid');
    const stockKey = S.vendor.id + ':' + SH.filter;
    const sameStock = previous?.dataset.stock === stockKey;
    const scroll = sameStock ? previous.scrollTop : 0;
    const details =
      sameStock && previous.dataset.selected === String(SH.sel) ? element.querySelector('.sh-det')?.scrollTop || 0 : 0;
    // Mira's six bottles and, on a dev server (S.dev, from the welcome message), her test stock of gem sockets and
    // skill gems, DEV_PRICE gold each (shared/gems.js devStock) the scribe (kind books, dev servers only): one of every
    // skill book, by class
    const pots = S.vendor.kind === 'potions';
    const books = S.vendor.kind === 'books';
    let list;
    if (books) {
      list = bookStock();
    } else if (pots) {
      list = [
        ...POTION_TIERS.flatMap((potionTier, index) => ['hp_potion', 'mp_potion'].map(x => genPotion(x, 1, index + 1))),
        ...(S.dev ? devStock() : []),
      ];
    } else {
      list = me.vendor || [];
    }
    const isTest = item => item.slot === 'gem' || item.slot === 'socket' || item.slot === 'book';
    const shopName = item => (item.slot === 'gem' ? `${itemName(item)} ${gemGradeName(item)}` : itemName(item));
    let F;
    if (books) {
      F = [
        ['all', 'All', null],
        ['warrior', 'Warrior', null],
        ['archer', 'Archer', null],
      ];
    } else if (pots) {
      if (S.dev) {
        F = [...SH_F.potions, ['gem', 'Gems', null]];
      } else {
        F = SH_F.potions;
      }
    } else {
      F = SH_F.gear;
    }
    const shown = list
      .map((item, index) => ({ it: item, i: index }))
      .filter(x => SH.filter === 'all' || shopKind(x.it) === SH.filter);
    // potions are chosen by place (they're made fresh), gear by uid (the stock changes)
    const key = x => (pots || books ? x.i : x.it.uid);
    let sel = shown.find(x => key(x) === SH.sel) || shown[0] || null;
    SH.sel = sel ? key(sel) : null;
    const locked = item => {
      if (item.slot === 'potion') return me.level < item.lvl;
      return isTest(item) ? false : !canEquip(item, me.cls, me.level);
    };
    const card = x => {
      const item = x.it;
      const price = buyPrice(item);
      const lk = item.slot === 'potion' && me.level < item.lvl;
      return `<div class="sh-card${sel && key(sel) === key(x) ? ' on' : ''}${lk ? ' locked' : ''}" data-i="${
        x.i
      }"><div class="sh-ic">${art(item)}</div><div class="sh-tx"><b style="color:${
        item.slot === 'potion' ? '#e8dcc0' : RARITY[item.rarity | 0].color
      }">${esc(shopName(item))}</b>
        <span class="pr${me.gold >= price ? '' : ' bad'}">${icon('gold')}${price.toLocaleString('en-US')}</span>${
        lk
          ? `<em class="lv">Level ${item.lvl}</em>`
          : locked(item)
          ? `<em class="lv">${
              item.lvl > me.level ? 'Level ' + item.lvl : item.cls !== 'any' ? CLASSES[item.cls]?.name + ' only' : ''
            }</em>`
          : ''
      }</div></div>`;
    };
    // the sell area: an item dropped there (still in the bag) shows its price, then Sell
    const sellIt = SH.sellUid && me.inv.find(x => x?.uid === SH.sellUid);
    if (!sellIt) SH.sellUid = null;
    const sellBox = sellIt
      ? `<div class="sh-sell has" data-drop="sellzone"><div class="sh-ic">${art(
          sellIt,
        )}</div><div class="sh-st"><b style="color:${
          sellIt.slot === 'potion' ? '#e8dcc0' : RARITY[sellIt.rarity | 0].color
        }">${esc(itemName(sellIt))}</b>
        <span>${
          isLocked(sellIt)
            ? 'Locked: unlock it in your bag to sell it.'
            : sellIt.slot === 'stone' || sellIt.slot === 'socket'
            ? `${sellIt.slot === 'stone' ? 'Crafting stones' : 'Gem sockets'} can't be sold.`
            : `Sells for ${icon('gold')}<b>${sellPrice(sellIt).toLocaleString('en-US')}</b> gold`
        }</span></div><div class="sh-sb">${
          sellIt.slot === 'stone' || sellIt.slot === 'socket' || isLocked(sellIt)
            ? ''
            : '<button class="sh-sellgo">Sell</button>'
        }<button class="sh-sellx" title="Put it back">✕</button></div></div>`
      : `<div class="sh-sell" data-drop="sellzone"><img class="pouch" src="/img/shop/pouch.webp" alt="" draggable="false"><div class="sh-st"><b>Sell ${
          pots || books ? 'items' : 'equipment'
        }</b><span>Drag an item from your bag onto the shop to sell it. Right-click one to sell it at once.</span></div></div>`;
    // the chosen item
    let side = '<div class="sh-none">Choose an item to see it here.</div>';
    if (sel) {
      const item = sel.it;
      const price = buyPrice(item);
      const test = isTest(item);
      const cur = item.slot !== 'potion' && !test ? me.equip?.[item.slot] : null;
      const q = test ? null : itemQuality(item);
      const lk = locked(item);
      let lines;
      if (item.slot === 'potion') {
        lines = [];
      } else if (test) {
        if (item.slot === 'book') {
          lines = itemLines(item);
        } else {
          lines = [{ t: item.slot === 'gem' ? gemDesc(item) : SOCKETS[item.base]?.desc || '' }];
        }
      } else {
        lines = itemLines(item).filter(l => !l.base);
      }
      const rows = item.slot === 'potion' || test ? [] : shopRows(item, cur);
      const potInfo =
        item.slot === 'potion'
          ? `<p class="sh-pot">${esc(itemLines(item)[0].t)}.</p><p class="sh-pot dim">Your belt holds ${beltCap(
              me.equip,
              item.base,
            )} ${
              item.base === 'hp_potion' ? 'healing' : 'mana'
            } potions. Buying a bigger bottle makes it your size: the potions you find come in it too.${
              me.ptier?.[item.base] ? ` Your size now: <b>${POTION_TIERS[me.ptier[item.base] - 1].size}</b>.` : ''
            }</p>`
          : '';
      let why;
      if (item.slot === 'potion') {
        if (lk) {
          why = `Bottles this size from level ${item.lvl}.`;
        } else {
          why = '';
        }
      } else if (item.cls !== 'any' && item.cls !== me.cls) {
        why = `${CLASSES[item.cls]?.name} only: you can't wear it.`;
      } else if (item.lvl > me.level) {
        why = `Requires level ${item.lvl}.`;
      } else {
        why = '';
      }
      side = `<div class="sh-show${pots ? ' herb' : ''}"><div class="sh-big">${art(item)}</div></div>
        <div class="sh-det"><div class="sh-head"><div><h3 style="color:${
          item.slot === 'potion' ? '#f0e2bc' : RARITY[item.rarity | 0].color
        }">${esc(shopName(item))}</h3>
          <p class="sh-kind">${
            item.slot === 'potion'
              ? 'Potion'
              : item.slot === 'gem'
              ? `Skill gem · Grade ${gemGradeName(item)} · Test stock`
              : item.slot === 'socket'
              ? 'Gem socket · Test stock'
              : item.slot === 'book'
              ? `Skill book · ${CLASSES[ACTIVE[bookSkill(item)]?.cls]?.name || ''} · Test stock`
              : `<span style="color:${RARITY[item.rarity | 0].color}">${
                  item.set ? 'Set' : RARITY[item.rarity | 0].name
                }</span> · ${SLOT_NAME[item.slot] || ''} · Level ${item.lvl}`
          }</p></div>${q != null ? `<span class="sh-q">Quality ${q}%</span>` : ''}</div>
          ${
            rows.length
              ? `<table class="sh-cmp"><tr><th>Stat</th><th>Equipped</th><th>Selected</th></tr>${rows
                  .map(
                    ([ic, l, w, v, d, dec]) =>
                      `<tr><td>${ic}${l}</td><td>${w}</td><td><b>${v}</b>${delta(d, dec)}</td></tr>`,
                  )
                  .join('')}</table>`
              : ''
          }
          ${
            lines.length
              ? `<div class="sh-aff">${lines
                  .map(line =>
                    line.special
                      ? `<div class="tleg">${esc(line.t)}</div>`
                      : `<div${line.el ? ` style="color:${(ELEMENTS[line.el] || WAYS[line.el]).col}"` : ''}>${tierTag(
                          line.tier,
                        )}${esc(line.t)}</div>`,
                  )
                  .join('')}</div>`
              : ''
          }${potInfo}
          ${why ? `<p class="sh-why">${why}</p>` : ''}
          <div class="sh-price"><span>Price</span><b class="${me.gold >= price ? '' : 'bad'}">${icon(
        'gold',
      )}${price.toLocaleString('en-US')}</b></div>
          <button class="sh-buy"${me.gold >= price && !(item.slot === 'potion' && lk) ? '' : ' disabled'}>${
        me.gold >= price ? `Buy for ${price.toLocaleString('en-US')} gold` : 'Not enough gold'
      }</button>
          <p class="sh-fine">${
            item.slot === 'potion'
              ? 'It goes on your belt.'
              : item.slot === 'book'
              ? 'It goes into your bag. Right-click it there, or use Read a book in Skills (K). Sold only on a dev server, for testing.'
              : test
              ? 'It goes into your bag. Open Skills (K) and click a socket under a skill to use it. Sold only on a dev server, for testing.'
              : 'It goes into your bag. New stock when you gain a level.'
          }</p></div>`;
    }
    element.innerHTML =
      (S.vendor.id === 'smith' ? venTabs() : '') +
      `<div class="sh-main">
      <div class="sh-left">
        <div class="sh-top"><h3>Merchant stock</h3><span>${
          books
            ? `Every skill book, ${DEV_PRICE} gold each · test stock`
            : pots
            ? S.dev
              ? `Small, Medium and Large bottles · test stock: both sockets and the ${
                  liveGems().length
                } gems in play, ${DEV_PRICE} gold each`
              : 'Small, Medium and Large bottles'
            : 'New stock when you gain a level'
        }</span></div>
        <div class="sh-filt">${F.map(
          ([k, t, ic]) =>
            `<button data-f="${k}" class="${SH.filter === k ? 'sel' : ''}">${ic ? icon(ic) : ''}${t}</button>`,
        ).join('')}</div>
        <div class="sh-grid">${
          shown.map(card).join('') ||
          `<p class="sh-empty">${
            list.length ? 'Nothing of that kind in stock.' : 'Sold out — come back after your next level.'
          }</p>`
        }</div>
        ${sellBox}
      </div>
      <div class="sh-right">${side}</div></div>
      ${goldLine(me)}`;
    if (S.vendor.id === 'smith') bindVenTabs(element);
    const grid = element.querySelector('.sh-grid');
    grid.dataset.stock = stockKey;
    grid.dataset.selected = String(SH.sel);
    grid.scrollTop = scroll;
    const detailPane = element.querySelector('.sh-det');
    if (detailPane) detailPane.scrollTop = details;
    element.querySelectorAll('.sh-filt button').forEach(
      x =>
        (x.onclick = () => {
          SH.filter = x.dataset.f;
          SH.sel = null;
          render();
        }),
    );
    element.querySelectorAll('.sh-card').forEach(element => {
      const x = list[+element.dataset.i];
      const k = pots || books ? +element.dataset.i : x.uid;
      element.addEventListener('pointerenter', event => showItemTip(x, event, 'buy'));
      element.addEventListener('pointermove', placeTip);
      element.addEventListener('pointerleave', hideTip);
      element.addEventListener('click', () => {
        SH.sel = k;
        render();
      });
    });
    const buyB = element.querySelector('.sh-buy');
    if (buyB && sel) {
      buyB.onclick = () =>
        send({ t: 'inv', op: 'buy', v: S.vendor.id, i: sel.i, ...(pots || books ? {} : { uid: sel.it.uid }) });
    }
    const sg = element.querySelector('.sh-sellgo');
    if (sg) {
      sg.onclick = () => {
        const index = me.inv.findIndex(x => x?.uid === SH.sellUid);
        SH.sellUid = null;
        if (index >= 0) send({ t: 'inv', op: 'sell', v: S.vendor.id, i: index });
      };
    }
    const sx = element.querySelector('.sh-sellx');
    if (sx) {
      sx.onclick = () => {
        SH.sellUid = null;
        render();
      };
    }
  }

  // ---------------- the stash (rules in shared/items.js and Sim): tabs of STASH_SIZE cells, shared by an
  // account's characters. Drag between it and the bag, or right-click to send an item across. More tabs cost gold.
  function renderStash(element, me) {
    const tabs = me.stash || [new Array(STASH_SIZE).fill(null)];
    const t = (S.stTab = Math.max(0, Math.min(S.stTab | 0, tabs.length - 1)));
    const cells = tabs[t] || [];
    const cost = STASH_TAB_COST[tabs.length];
    const more = tabs.length < STASH_TABS;
    const used = cells.filter(Boolean).length;
    element.innerHTML = `<div class="vtabs st-tabs">${tabs
      .map(
        (tab, index) =>
          `<button data-t="${index}" class="${index === t ? 'sel' : ''}" title="${
            tab.filter(Boolean).length
          } / ${STASH_SIZE}">${index + 1}</button>`,
      )
      .join('')}
        ${
          more
            ? `<button class="st-buy${S.stBuy ? ' ask' : ''}${me.gold < cost ? ' bad' : ''}" title="Buy another tab">${
                S.stBuy
                  ? `Buy for ${cost.toLocaleString('en-US')}?`
                  : `+ ${icon('gold')}${cost.toLocaleString('en-US')}`
              }</button>`
            : ''
        }</div>
      <div class="vhint">Shared by all your characters. Drag items across, or right-click to send one to the bag or back. Potions stay on your belt. <b>${used} / ${STASH_SIZE}</b></div>
      <div class="bag stash">${cells
        .map((cell, index) => `<div class="cell" data-c="st" data-t="${t}" data-i="${index}">${cellHtml(cell)}</div>`)
        .join('')}</div>
      ${goldLine(me)}`;
    element.querySelectorAll('.st-tabs button[data-t]').forEach(
      x =>
        (x.onclick = () => {
          S.stTab = +x.dataset.t;
          S.stBuy = false;
          render();
        }),
    );
    // a second click to pay
    const buy = element.querySelector('.st-buy');
    if (buy) {
      buy.onclick = () => {
        if (!S.stBuy) {
          S.stBuy = true;
          render();
          return;
        }
        S.stBuy = false;
        send({ t: 'inv', op: 'stashTab' });
      };
    }
    element
      .querySelectorAll('.cell')
      .forEach(element =>
        bindItemCell(element, cells[+element.dataset.i], { c: 'st', t, i: +element.dataset.i }, 'stash'),
      );
  }

  // ---------------- the forge (a tab at Oswin the Smith; rules in shared/items.js FORGE, the roll on the server)
  const tabBtns = () =>
    `<button data-t="shop" class="${
      S.venTab !== 'forge' && S.venTab !== 'salvage' ? 'sel' : ''
    }">Shop</button><button data-t="forge" class="${
      S.venTab === 'forge' ? 'sel' : ''
    }">Forge</button><button data-t="salvage" class="${S.venTab === 'salvage' ? 'sel' : ''}">Salvage</button>`;
  // Oswin's Dark fantasy window has them in its header (syncSmithHeader)
  const venTabs = () => (DARK_SMITH() ? '' : `<div class="vtabs">${tabBtns()}</div>`);
  // gold and salvage materials, shown together under the bag, the shop and the forge
  const goldLine = me =>
    DARK_SHOP()
      ? `<div class="goldline fw-foot"><span>${icon('gold')}<b>${(me.gold || 0).toLocaleString(
          'en-US',
        )}</b> Gold</span><i></i><span class="mats" title="${MATS.scrap.desc}">${icon('scrap')}<b>${(
          me.mats?.scrap || 0
        ).toLocaleString('en-US')}</b> ${MATS.scrap.name}</span><i></i><span class="mats g" title="${
          MATS.gstone.desc
        }">${icon('gstone')}<b>${me.mats?.gstone || 0}</b> ${MATS.gstone.name}${
          (me.mats?.gstone || 0) === 1 ? '' : 's'
        }</span></div>`
      : `<div class="goldline">${icon('gold')}<b>${me.gold}</b> gold<span class="mats" title="${
          MATS.scrap.desc
        }">${icon('scrap')}<b>${me.mats?.scrap || 0}</b> ${MATS.scrap.name}</span><span class="mats g" title="${
          MATS.gstone.desc
        }">${icon('gstone')}<b>${me.mats?.gstone || 0}</b> ${MATS.gstone.name}${
          (me.mats?.gstone || 0) === 1 ? '' : 's'
        }</span></div>`;
  const bindVenTabs = b =>
    b.querySelectorAll('.vtabs button').forEach(element =>
      element.addEventListener('click', () => {
        S.venTab = element.dataset.t;
        hideTip();
        render();
      }),
    );
  const findItem = uid => {
    const me = S.me;
    for (const slot of SLOTS) {
      if (me.equip[slot]?.uid === uid) return { it: me.equip[slot], at: { c: 'eq', i: slot } };
    }
    const index = me.inv.findIndex(x => x?.uid === uid);
    return index >= 0 ? { it: me.inv[index], at: { c: 'inv', i: index } } : null;
  };
  // ---------------- salvage (a tab at Oswin's; rules in shared/items.js salvageYield, done on the server)
  // the gear in your bag, each with what it gives; click to break it down (Unique and Legendary ask twice); or all
  // Normal and Rare at once
  // ---------------- the Salvage tab, Dark fantasy (from the design concept): choose items on the left
  // (filters by rarity, Select Normal & Rare, Clear), see on the right what they'd give, then Salvage (a second click
  // to confirm: they're destroyed). The server takes [bag index, uid] pairs (Sim invOp 'salvageList'), so a changed bag
  // can't cost the wrong item. Worn gear isn't in the bag, so it's never offered.
  const SV = { sel: new Set(), filter: 'all', confirm: false, confirmT: 0 };
  const SV_F = [
    ['all', 'All'],
    ['0', 'Normal'],
    ['1', 'Rare'],
    ['2', 'Unique'],
    ['3', 'Legendary'],
  ];
  function renderSalvageDark(element, me) {
    const list = me.inv.map((item, index) => ({ it: item, i: index })).filter(x => canSalvage(x.it));
    // salvaged, sold or moved away
    for (const uid of [...SV.sel]) {
      if (!list.some(x => x.it.uid === uid)) SV.sel.delete(uid);
    }
    const shown = SV.filter === 'all' ? list : list.filter(x => (x.it.rarity | 0) === +SV.filter);
    const picked = list.filter(x => SV.sel.has(x.it.uid));
    const scrap = picked.reduce((a, x) => a + salvageYield(x.it).scrap, 0);
    const sure = picked.reduce((a, x) => a + salvageYield(x.it).gstone, 0);
    const maybe = picked.map(x => salvageYield(x.it).chance).filter(c => c > 0);
    const pct = maybe.length ? Math.round((maybe.reduce((a, c) => a + c, 0) / maybe.length) * 100) : 0;
    const gtext =
      !sure && !maybe.length
        ? '<span class="dim">None from the selected gear</span>'
        : `${sure ? `<b>+${sure}</b>` : ''}${
            maybe.length
              ? `<span class="dim">${sure ? ' and ' : ''}${
                  maybe.length === 1
                    ? `a ${pct}% chance of ${sure ? 'one more' : 'one'}`
                    : `up to ${maybe.length} more, ${pct}% chance each`
                }</span>`
              : ''
          }`;
    const n = picked.length;
    const res = S.salvRes;
    const flow = picked.slice(0, 3);
    const rest = n - flow.length;
    // all Normal and Rare chosen: the button deselects them
    const easy = list.filter(x => x.it.rarity <= 1);
    const allEasy = easy.length > 0 && easy.every(x => SV.sel.has(x.it.uid));
    const card = ({ it: item, i }) => {
      const q = itemQuality(item);
      const on = SV.sel.has(item.uid);
      return `<div class="sv-card r${item.rarity | 0}${on ? ' on' : ''}" data-i="${i}">${
        on ? '<i class="ck">✓</i>' : ''
      }<div class="sv-ic">${art(item)}</div><b style="color:${RARITY[item.rarity | 0].color}">${esc(
        itemName(item),
      )}</b>${q != null ? `<small>${q}%</small>` : ''}</div>`;
    };
    element.innerHTML =
      venTabs() +
      `<div class="sv-main">
      <div class="sv-pick">
        <h3>Choose equipment</h3><p class="sv-sub">Select items to see what salvaging them gives.</p>
        <div class="sv-filt">${SV_F.map(
          ([k, t]) => `<button data-f="${k}" class="f${k}${SV.filter === k ? ' sel' : ''}">${t}</button>`,
        ).join('')}</div>
        <p class="sv-note">${icon('shield')}Equipped items are excluded.</p>
        <div class="sv-grid">${
          shown.map(card).join('') ||
          `<p class="sv-empty">${
            list.length ? 'No items of that rarity in your bag.' : 'Nothing to salvage in your bag.'
          }</p>`
        }</div>
        <div class="sv-btns"><button class="sv-easy"${easy.length ? '' : ' disabled'}>${
        allEasy ? 'Deselect' : 'Select'
      } Normal &amp; Rare</button><button class="sv-clear"${n ? '' : ' disabled'}>Clear selection</button></div>
      </div>
      <div class="sv-side">
        <div class="sv-scene"><div class="sv-flow">${flow
          .map(x => `<div class="sv-fi r${x.it.rarity | 0}">${art(x.it)}</div>`)
          .join('')}${rest > 0 ? `<div class="sv-fi more">+${rest}</div>` : ''}${
        n ? '' : '<div class="sv-fi none"></div>'
      }<i class="sv-arrow">➜</i><div class="sv-fi out">${icon('scrap')}</div></div></div>
        <div class="sv-prev">
          <h3>Salvage preview</h3><p class="sv-sub">${
            n ? `${n} item${n > 1 ? 's' : ''} selected.` : 'No items selected.'
          }</p>
          <div class="sv-row">${icon('scrap')}<span>${
        MATS.scrap.name
      }</span><b>+${scrap}</b><em class="tag">Guaranteed</em></div>
          <div class="sv-row">${icon('gstone')}<span>${MATS.gstone.name}s</span><span class="gv">${
        n ? gtext : '<span class="dim">—</span>'
      }</span></div>
          ${n ? `<div class="sv-warn">⚠ Selected items will be permanently destroyed.</div>` : ''}
          <button class="sv-go${SV.confirm ? ' ask' : ''}"${n ? '' : ' disabled'}>${icon('scrap')}${
        SV.confirm ? `Confirm: destroy ${n} item${n > 1 ? 's' : ''}` : `Salvage ${n || ''} item${n === 1 ? '' : 's'}`
      }</button>
          ${
            res
              ? `<p class="sv-done">Salvaged ${res.n} item${res.n > 1 ? 's' : ''}: <b>+${res.scrap} ${
                  MATS.scrap.name
                }</b>${
                  res.gstone ? `, <b class="g">+${res.gstone} ${MATS.gstone.name}${res.gstone > 1 ? 's' : ''}</b>` : ''
                }</p>`
              : `<p class="sv-fine">${
                  !n
                    ? 'Choose items on the left.'
                    : SV.confirm
                    ? 'Click again to destroy them for good.'
                    : 'Review, then confirm before salvaging.'
                }</p>`
          }
        </div>
      </div></div>
      ${goldLine(me)}`;
    bindVenTabs(element);
    element.querySelectorAll('.sv-filt button').forEach(
      x =>
        (x.onclick = () => {
          SV.filter = x.dataset.f;
          render();
        }),
    );
    element.querySelectorAll('.sv-card').forEach(element => {
      const item = me.inv[+element.dataset.i];
      element.addEventListener('pointerenter', event => showItemTip(item, event, 'inv'));
      element.addEventListener('pointermove', placeTip);
      element.addEventListener('pointerleave', hideTip);
      element.addEventListener('click', () => {
        if (SV.sel.has(item.uid)) SV.sel.delete(item.uid);
        else SV.sel.add(item.uid);
        SV.confirm = false;
        S.salvRes = null;
        render();
      });
    });
    element.querySelector('.sv-easy').onclick = () => {
      for (const x of easy) {
        if (allEasy) SV.sel.delete(x.it.uid);
        else SV.sel.add(x.it.uid);
      }
      SV.confirm = false;
      S.salvRes = null;
      render();
    };
    element.querySelector('.sv-clear').onclick = () => {
      SV.sel.clear();
      SV.confirm = false;
      render();
    };
    element.querySelector('.sv-go').onclick = () => {
      if (!n) return;
      hideTip();
      if (!SV.confirm) {
        SV.confirm = true;
        clearTimeout(SV.confirmT);
        SV.confirmT = setTimeout(() => {
          SV.confirm = false;
          render();
        }, 4000);
        render();
        return;
      }
      clearTimeout(SV.confirmT);
      SV.confirm = false;
      send({ t: 'inv', op: 'salvageList', list: picked.map(x => [x.i, x.it.uid]) });
    };
  }
  function renderSalvage(element, me) {
    if (DARK_SMITH()) return renderSalvageDark(element, me);
    const list = me.inv.map((item, index) => ({ it: item, i: index })).filter(x => canSalvage(x.it));
    const easy = list.filter(x => x.it.rarity <= 1);
    const sum = easy.reduce((a, x) => a + salvageYield(x.it).scrap, 0);
    const res = S.salvRes;
    element.innerHTML =
      venTabs() +
      `<div class="vhint">Oswin breaks gear down into <b>${
        MATS.scrap.name
      }</b>; Unique and Legendary gear can also give up a <b>${
        MATS.gstone.name
      }</b>. Forging needs them. Equipped gear is never touched.</div>
      <div class="vgrid salv">${
        list
          .map(({ it: item, i }) => {
            const y = salvageYield(item);
            const ask = S.salvAsk === item.uid;
            return `<div class="vcell${ask ? ' ask' : ''}" data-i="${i}">${cellHtml(item)}<em class="sy">${y.scrap}${
              y.gstone || y.chance
                ? `<i>+${y.gstone ? y.gstone : ''}${
                    y.chance ? `${y.gstone ? '+' : ''}${Math.round(y.chance * 100)}%` : ''
                  }</i>`
                : ''
            }</em>${ask ? '<i class="sask">Again to salvage</i>' : ''}</div>`;
          })
          .join('') || '<div class="vhint">Nothing to salvage in your bag.</div>'
      }</div>
      <button class="sall"${easy.length ? '' : ' disabled'}>${
        S.salvAll
          ? `Click again: salvage ${easy.length} item${easy.length > 1 ? 's' : ''}`
          : `Salvage all Normal and Rare (${easy.length}) · ${icon('scrap')} ${sum}`
      }</button>
      ${
        res
          ? `<div class="fres ok">Salvaged ${res.n} item${res.n > 1 ? 's' : ''}: +${res.scrap} ${MATS.scrap.name}${
              res.gstone ? `, +${res.gstone} ${MATS.gstone.name}${res.gstone > 1 ? 's' : ''}` : ''
            }</div>`
          : ''
      }
      ${goldLine(me)}`;
    bindVenTabs(element);
    element.querySelectorAll('.vgrid.salv .vcell').forEach(element => {
      const i = +element.dataset.i;
      const item = me.inv[i];
      element.addEventListener('pointerenter', event => showItemTip(item, event, 'inv'));
      element.addEventListener('pointermove', placeTip);
      element.addEventListener('pointerleave', hideTip);
      element.addEventListener('click', () => {
        hideTip();
        if (item.rarity >= 2 && S.salvAsk !== item.uid) {
          S.salvAsk = item.uid;
          render();
          return;
        }
        S.salvAsk = null;
        send({ t: 'inv', op: 'salvage', i });
      });
    });
    element.querySelector('.sall').addEventListener('click', () => {
      if (!S.salvAll) {
        S.salvAll = true;
        render();
        setTimeout(() => {
          S.salvAll = false;
          render();
        }, 3000);
        return;
      }
      S.salvAll = false;
      send({ t: 'inv', op: 'salvageAll' });
    });
  }
  function renderForge(element, me) {
    const F = S.forge && findItem(S.forge.uid);
    const item = F?.it;
    const res = S.forge?.res;
    let card = '<div class="fhint">Drag an item here, or right-click one in your bag.</div>';
    if (item) {
      const up = upOf(item);
      const max = up >= FORGE.max;
      const cur = forged(item);
      const nxt = forged(item, Math.min(FORGE.max, up + 1));
      const cost = forgeCost(item);
      const ch = forgeChance(item);
      const need = forgeMats(item);
      const mats = me.mats || { scrap: 0, gstone: 0 };
      const enough = me.gold >= cost && mats.scrap >= need.scrap && mats.gstone >= need.gstone;
      const rows = [];
      if (cur.dmgMin != null) {
        rows.push(['Damage', `${cur.dmgMin}–${cur.dmgMax}`, `${nxt.dmgMin}–${nxt.dmgMax}`]);
      }
      if (cur.armor != null) rows.push(['Armour', cur.armor, nxt.armor]);
      if (cur.imp) {
        rows.push(['Life', cur.imp.life, nxt.imp.life], ['Mana', cur.imp.mana, nxt.imp.mana]);
      }
      if (isJewel(item)) {
        for (const key in item.mods) {
          rows.push([
            STAT_LABEL[key] ? STAT_LABEL[key]('#').replace(/^\+#\s*%?\s*|^\+#\s*/, '') : key,
            cur.mods[key],
            nxt.mods[key],
          ]);
        }
      }
      card =
        `<div class="fname" style="color:${RARITY[item.rarity].color}">${esc(itemName(item))}</div>` +
        (max
          ? '<div class="fmax">Fully forged. Oswin has nothing more to give it.</div>'
          : `<div class="fstep"><b>+${up}</b> → <b class="g">+${up + 1}</b></div>
           <table class="fstats">${rows
             .map(([k, a, n]) => `<tr><td>${esc(String(k))}</td><td>${a}</td><td class="g">${n}</td></tr>`)
             .join('')}</table>
           <div class="frisk"><span>Chance to succeed</span><b class="${
             ch >= 70 ? 'g' : ch >= 45 ? 'y' : 'r'
           }">${ch}%</b></div>
           <div class="frisk"><span>If it fails</span><b class="r">${
             up > 0 ? `falls back to +${up - 1}` : 'stays +0'
           }</b></div>
           <div class="fneed"><span class="${me.gold >= cost ? '' : 'r'}">${icon('gold')}${cost}</span><span class="${
              mats.scrap >= need.scrap ? '' : 'r'
            }">${icon('scrap')}${need.scrap} <small>(${mats.scrap})</small></span>${
              need.gstone
                ? `<span class="${mats.gstone >= need.gstone ? '' : 'r'}">${icon('gstone')}${need.gstone} <small>(${
                    mats.gstone
                  })</small></span>`
                : ''
            }</div>
           <button class="fgo"${enough ? '' : ' disabled'}>Upgrade</button>${
              enough
                ? ''
                : `<div class="fhint">${
                    mats.scrap < need.scrap || mats.gstone < need.gstone
                      ? 'Salvage gear (the Salvage tab) for Iron Scrap; Golden Stones come from Unique gear, bosses, Rift Stones and iron-bound chests.'
                      : 'Not enough gold.'
                  }</div>`
            }`);
      // reroll: every affix gets a new value within its range; the dearer the better the item already is
      const q = itemQuality(item);
      if (canReroll(item)) {
        const rc = rerollCost(item);
        card += `<div class="freroll"><div class="frisk"><span>Quality</span><b class="q-${qualityTier(
          q,
        )}">${q}%</b></div>
          <div class="fhint">Reroll gives every bonus a new random value within its range. It can go up or down.</div>
          <button class="frr"${me.gold >= rc ? '' : ' disabled'}>Reroll values · ${icon('gold')} ${rc}</button></div>`;
      }
    }
    let resHtml;
    if (res?.reroll) {
      resHtml = `<div class="fres ${res.to >= res.from ? 'ok' : 'bad'}">Rerolled: quality ${res.from}% → ${
        res.to
      }%</div>`;
    } else if (res) {
      resHtml = `<div class="fres ${res.ok ? 'ok' : 'bad'}">${
        res.ok ? `Success! ${esc(res.name)}` : `The forging failed — ${up0(res)}`
      }</div>`;
    } else {
      resHtml = '';
    }
    if (THEME.id === 'dark') {
      element.innerHTML =
        venTabs() +
        `<div class="fw-main">
        <div class="fw-scene"><i class="fw-glow"></i>
          <div class="anvil fw-slot${item ? ' full' : ''}" data-drop="anvil">${item ? cellHtml(item) : FW_ANVIL}</div>
          <div class="fw-plate">${
            item
              ? `<h3 class="nm" style="color:${RARITY[item.rarity].color}">${esc(
                  itemName(item),
                )}</h3><div class="fw-dvd"><i></i></div><p>Right-click the anvil to take it off, or drag another item here.</p>`
              : '<h3>Drag an item here</h3><div class="fw-dvd"><i></i></div><p>Drop equipment from your inventory to inspect upgrades, or right-click it in your bag.</p>'
          }</div></div>
        <div class="fw-card">${
          item
            ? `<div class="fcard">${resHtml}${card}</div>`
            : `<div class="fw-ready">${FW_READY}<h3>Ready when you are</h3><div class="fw-dvd"><i></i></div><p>Place an item on the anvil to view its stats, upgrade costs and success chance.</p></div>`
        }</div>
      </div>` +
        goldLine(me);
    } else {
      element.innerHTML =
        venTabs() +
        `<div class="forge"><div class="anvil" data-drop="anvil">${
          item ? cellHtml(item) : '<i class="aslot"></i>'
        }</div><div class="fcard">${card}</div></div>` +
        (res?.reroll
          ? `<div class="fres ${res.to >= res.from ? 'ok' : 'bad'}">Rerolled: quality ${res.from}% → ${res.to}%</div>`
          : res
          ? `<div class="fres ${res.ok ? 'ok' : 'bad'}">${
              res.ok ? `Success! ${esc(res.name)}` : `The forging failed — ${up0(res)}`
            }</div>`
          : '') +
        goldLine(me);
    }
    bindVenTabs(element);
    const a = element.querySelector('.anvil');
    if (item) {
      a.addEventListener('pointerenter', event =>
        showItemTip(item, event, F.at.c === 'eq' ? 'equipped' : THEME.id === 'dark' ? 'anvil' : 'inv'),
      );
      a.addEventListener('pointermove', placeTip);
      a.addEventListener('pointerleave', hideTip);
      // right-click the anvil: take it off
      a.addEventListener('contextmenu', event => {
        event.preventDefault();
        hideTip();
        S.forge = null;
        render();
      });
    }
    element.querySelector('.fgo')?.addEventListener('click', () => {
      const item = findItem(S.forge.uid);
      if (item) send({ t: 'inv', op: 'forge', a: item.at });
    });
    element.querySelector('.frr')?.addEventListener('click', () => {
      const item = findItem(S.forge.uid);
      if (item) send({ t: 'inv', op: 'reroll', a: item.at });
    });
  }
  // the anvil drawn in the slot and over "Ready when you are" (the scene itself is the painting,
  // public/img/forge/workshop.webp)
  const FW_ANVIL = `<svg class="fw-ic" viewBox="0 0 64 64"><path d="M8 30h30q10 0 18-6v6q-6 8-18 8h-2v6l6 8H18l6-8v-6h-4q-10 0-12-8z" fill="currentColor"/><path d="M36 10l14 14-5 5L31 15z" fill="currentColor"/><path d="M41 25L26 40" stroke="currentColor" stroke-width="4" stroke-linecap="round"/><path d="M14 22l-4-5M20 18l-1-6M8 27l-6-2" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/></svg>`;
  const FW_READY = `<svg class="fw-ric" viewBox="0 0 120 90"><path d="M60 4v14M40 12l7 10M80 12l-7 10" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="M12 38h66q16 0 30-10v10q-10 14-30 14h-4v10l10 14H38l10-14V52h-8q-24 0-28-14z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/></svg>`;
  const up0 = r => (r.up === r.from ? `${esc(r.name)} is unchanged` : `it fell back to +${r.up}`);

  // ---------------- active skill tree
  // what a skill does at a rank: its damage (or buff) and its area
  const gemsOf = s => gemMods(S.me?.gems?.[s], s); // the skill's gems' modifiers (shared/gems.js)
  const skillParts = (s, rk) => {
    const skill = ACTIVE[s];
    const G = gemsOf(s);
    const rank = rankPower(rk);
    const rad = skillRadius(s, rank) == null ? null : +(skillRadius(s, rank) * G.area).toFixed(2);
    const parts = skill.mult
      ? [
          `${Math.round(skillMult(s, rank) * G.dmg * 100)}% weapon damage${skill.hits ? ` ×${skill.hits}` : ''}${
            skill.arrows ? ` per arrow (${skill.arrows + G.proj})` : G.proj ? ' per arrow (2)' : ''
          }${skill.kind === 'swarm' ? ' a bite' : ''}`,
        ]
      : Object.entries(skill.buff || {}).map(([k, v]) => STAT_LABEL[k](Math.round(v * (1 + skill.per * (rank - 1)))));
    // (a Plague Swarm: how long it hunts, not its reach)
    if (skill.kind === 'swarm') {
      parts.push(`hunts ${+(skill.zone.dur * G.zoneDur).toFixed(1)} s`);
    } else if (rad != null) parts.push(`radius ${rad} m`);
    // the warrior's
    if (skill.stun) parts.push(`stuns ${+(skill.stun * (1 + (G.concussion || 0))).toFixed(1)} s`);
    if (skill.execute) {
      parts.push(`double under ${Math.round((skill.execute.below + (G.headsman || 0)) * 100)}% life`);
    }
    if (skill.kind === 'charge') parts.push(`charges up to ${skill.range} m`);
    if (skill.leech) parts.push(`heals ${Math.round(skill.leech * 100)}% of hits`);
    return parts;
  };
  // a skill's rank in words: 3 / 10, M4 / M10, Perfect
  const rankText = r => {
    if (r >= P_RANK) return 'Perfect';
    return r >= M_RANK ? `${rankName(r)} / M10` : `${r} / 10`;
  };
  const rankBadge = r => (r >= M_RANK ? `<i class="rk-badge${r >= P_RANK ? ' p' : ''}">${rankName(r)}</i>` : '');
  // a short film of the skill on a training field (public/vid/skills, tools/film-skills.mjs), fetched only when its
  // tooltip opens
  const skillFilm = s =>
    `<div class="tvid"><video src="/vid/skills/${s}.webm" autoplay muted loop playsinline onerror="this.parentNode.remove()"></video></div>`;
  const skillTip = (s, film = false) => {
    const skill = ACTIVE[s];
    const r = S.me?.skills?.[s] || 0;
    const now = skillParts(s, Math.max(1, r));
    // the next rank (or the first, if not learned yet): only what changes, as "now → next"
    let next = '';
    if (r < maxRank(s)) {
      const after = skillParts(s, r + 1);
      const diff = r
        ? after.map((v, index) => (v !== now[index] ? `${now[index]} → <b>${v}</b>` : null)).filter(Boolean)
        : after;
      if (diff.length) {
        next = `<div class="tsep"></div><div class="tnext"><span>${
          !r
            ? 'At rank 1'
            : r >= M_RANK
            ? `At ${rankName(r + 1)} (skill book, ${bookChance(r)}% chance)`
            : `At ${r === 10 ? 'M1 (mastered)' : 'rank ' + (r + 1)}`
        }</span>${diff.join('<br>')}</div>`;
      }
    }
    // (what the gem does on this skill)
    const G = gemsOf(s);
    const gemLine =
      G === NO_GEMS
        ? ''
        : `<div class="tsep"></div><div class="tgem">${(S.me.gems[s] || [])
            .filter(item => item && gemLive(gemId(item)))
            .map(
              item =>
                `<b style="color:${GEMS[gemId(item)].col}">${esc(itemName(item))} ${gemGradeName(item)}</b>: ${esc(
                  gemDescFor(item, ACTIVE[s], s),
                )}`,
            )
            .join('<br>')}</div>`;
    return `<div class="tskill">${film ? skillFilm(s) : ''}<div class="tn">${skill.name}${rankBadge(
      r,
    )}</div><div class="tr">Rank ${rankText(r)} · ${Math.round(skill.mana * G.mana)} mana${
      skill.cd ? ` · ${+(skill.cd * G.cd).toFixed(1)}s cooldown` : ''
    }</div>${gemLine}<div class="tsep"></div><div class="ta">${skill.desc}</div><div class="tb">${now.join(
      ' · ',
    )}</div>${next}</div>`;
  }; // .tskill: the skill tips' larger text (style.css)
  // ---- the buff bar (show an active buff's icon at the top of the screen; hovering it says what it gives
  // and for how long). From me.buffs (sim.js snapshot: s, t left, d its full length, st what it gives, n stacks, from
  // an ally's Beacon). One tile per buff, made when it starts and dropped when it ends; each snapshot only moves its
  // clock and its text
  const BUFF_EXTRA = {
    frenzy: {
      name: 'Frenzy',
      img: '/img/items/gem_frenzy.png',
      desc: 'A Frenzy gem: each hit of the skill stacks attack speed for a few seconds.',
    },
    ouro: { name: 'Ouroboros', icon: 'ring', desc: 'The serpent ring: your skills cost no mana while it lasts.' },
  };
  const buffBar = document.createElement('div');
  buffBar.id = 'buffbar';
  document.body.appendChild(buffBar);
  const BB = { tiles: new Map(), hover: null, ev: null };
  const buffName = b => ACTIVE[b.s]?.name || BUFF_EXTRA[b.s]?.name || b.s;
  const buffTipHtml = b => {
    const skill = ACTIVE[b.s];
    const X = BUFF_EXTRA[b.s];
    const lines = Object.entries(b.st || {})
      .filter(([, v]) => v)
      .map(([k, v]) => (STAT_LABEL[k] ? STAT_LABEL[k](v) : `${k} ${v > 0 ? '+' : ''}${v}`));
    if (skill?.leech) {
      lines.push(`Hits heal you for ${Math.round(skill.leech * 100)}% of their damage`);
    }
    if (skill?.ward) lines.push('A coat of ice over you');
    const left = Math.max(0, b.t);
    const full = b.d || BB.tiles.get(b.s)?.max || left;
    return `<div class="tskill"><div class="tn">${esc(buffName(b))}${
      b.n > 1 ? ` ×${b.n}` : ''
    }</div><div class="tr">${left.toFixed(1)} s left${full > left + 0.05 ? ` of ${full.toFixed(0)} s` : ''}${
      b.from ? " · from an ally's Beacon" : ''
    }</div>
      ${lines.length ? `<div class="tsep"></div><div class="tb">${lines.join('<br>')}</div>` : ''}${
      skill?.desc || X?.desc ? `<div class="tsep"></div><div class="ta">${skill?.desc || X.desc}</div>` : ''
    }</div>`;
  };
  function renderBuffs(list) {
    list = Array.isArray(list) ? list : [];
    const seen = new Set();
    for (const b of list) {
      seen.add(b.s);
      let tile = BB.tiles.get(b.s);
      if (!tile) {
        const element = document.createElement('div');
        element.className = 'bb2';
        const X = BUFF_EXTRA[b.s];
        element.innerHTML = `<div class="bb2-ic">${
          ACTIVE[b.s] ? skillIcon(b.s) : X?.img ? `<img src="${X.img}" alt="">` : ui(MI[X?.icon] || MI.star)
        }</div><i class="bb2-sweep"></i><b class="bb2-n"></b><span class="bb2-t"></span>`;
        element.addEventListener('pointerenter', event => {
          BB.hover = b.s;
          BB.ev = event;
          const cur = S.me?.buffs?.find(x => x.s === BB.hover);
          if (cur) showTextTip(buffTipHtml(cur), event);
        });
        element.addEventListener('pointermove', event => {
          BB.ev = event;
          placeTip(event);
        });
        element.addEventListener('pointerleave', () => {
          BB.hover = null;
          hideTip();
        });
        buffBar.appendChild(element);
        tile = { el: element, max: 0 };
        BB.tiles.set(b.s, tile);
      }
      tile.max = Math.max(tile.max, b.d || b.t);
      const left = Math.max(0, b.t);
      const frac = tile.max > 0 ? Math.min(1, left / tile.max) : 1;
      tile.el.style.setProperty('--left', (frac * 360).toFixed(1) + 'deg');
      tile.el.classList.toggle('ending', left < 3);
      tile.el.querySelector('.bb2-t').textContent = left >= 10 ? Math.round(left) + 's' : left.toFixed(1) + 's';
      tile.el.querySelector('.bb2-n').textContent = b.n > 1 ? b.n : '';
      // the tooltip's clock runs while it's open
      if (BB.hover === b.s && BB.ev) showTextTip(buffTipHtml(b), BB.ev);
    }
    for (const [s, T] of BB.tiles) {
      if (!seen.has(s)) {
        T.el.remove();
        BB.tiles.delete(s);
        if (BB.hover === s) {
          BB.hover = null;
          hideTip();
        }
      }
    }
  }
  function renderSkills() {
    const me = S.me;
    const element = wSk.querySelector('.gwb');
    if (!me) return;
    const list = Object.entries(ACTIVE)
      .filter(([, A]) => A.cls === me.cls)
      .sort((a, b2) => a[1].tier - b2[1].tier || a[1].col - b2[1].col);
    element.innerHTML = `<div class="pts">Skill points: <b>${
      me.skillPts
    }</b> <small>· one per level · drag a learned skill onto the bar</small></div><div class="stree">${list
      .map(([s, A]) => {
        const skill = me.skills[s] || 0;
        const nextReq = rankReq(s, skill + 1);
        const can = me.skillPts > 0 && skill < POINT_RANKS && me.level >= nextReq;
        return `<div class="scard ${skill ? 'known' : ''} ${me.level < A.req ? 'locked' : ''}" style="grid-row:${
          A.tier + 1
        };grid-column:${A.col + 1}" data-s="${s}">
        <div class="sic">${skillIcon(s)}</div><div class="sname">${A.name}</div><div class="srank">${rankText(
          skill,
        )}</div>
        <div class="sreq">${
          skill < POINT_RANKS ? `Next rank: level ${nextReq}` : skill < P_RANK ? 'Skill books raise it' : 'Perfect'
        }</div><button class="splus" ${can ? '' : 'disabled'}>+</button></div>`;
      })
      .join('')}</div>`;
    element.querySelectorAll('.scard').forEach(element => {
      const s = element.dataset.s;
      element.addEventListener('pointerenter', event => showTextTip(skillTip(s, true), event));
      element.addEventListener('pointermove', placeTip);
      element.addEventListener('pointerleave', hideTip);
      element.querySelector('.splus').onclick = event => {
        event.stopPropagation();
        send({ t: 'learn', s });
      };
      element.querySelector('.sic').addEventListener('pointerdown', event => {
        if (me.skills[s]) startDrag(event, { skill: s }, `<div class="slotg">${skillIcon(s)}</div>`);
      });
    });
  }

  // ---------------- passive tree (SVG)
  function renderPassives() {
    const me = S.me;
    const element = wPa.querySelector('.gwb');
    if (!me) return;
    const have = new Set(me.passives);
    const lines = [];
    const nodes = [];
    for (const [id, passive] of Object.entries(PASSIVES)) {
      for (const link of passive.links) {
        if (id < link) {
          const m = PASSIVES[link];
          const on = have.has(id) && have.has(link);
          const half = have.has(id) || have.has(link);
          lines.push(
            `<line x1="${passive.x}" y1="${passive.y}" x2="${m.x}" y2="${m.y}" class="${
              on ? 'on' : half ? 'half' : ''
            }"/>`,
          );
        }
      }
    }
    for (const [id, passive] of Object.entries(PASSIVES)) {
      const got = have.has(id);
      const av = !got && me.passivePts > 0 && canAllocate(have, id);
      let r;
      if (id === 'root') {
        r = 16;
      } else if (passive.kind === 'keystone') {
        r = 18;
      } else if (passive.kind === 'notable') {
        r = 15;
      } else if (passive.bridge) {
        r = 8;
      } else {
        r = 10;
      }
      nodes.push(
        `<circle data-id="${id}" cx="${passive.x}" cy="${passive.y}" r="${id === 'root' ? MEDALLION : r}" class="pn ${
          got ? 'got' : ''
        } ${av ? 'av' : ''} ${passive.kind === 'notable' || passive.kind === 'keystone' ? 'note' : ''} b${
          passive.region ?? 'x'
        }"/>`,
      );
    }
    element.innerHTML = `<div class="pts">Passive points: <b>${
      me.passivePts
    }</b> <small>· one per level · start at the medallion and grow outward — choose your path</small></div>
      <svg class="ptree" viewBox="${-TREE_W} ${-TREE_H} ${TREE_W * 2} ${TREE_H * 2}">${REGIONS.map(region => {
      const a = (region.ang * Math.PI) / 180;
      return `<text x="${Math.cos(a) * 1000 * 1.4}" y="${Math.sin(a) * 1000 + 5}">${region.name}</text>`;
    }).join('')}${lines.join('')}${nodes.join('')}</svg>`;
    element.querySelectorAll('.pn').forEach(element => {
      const id = element.dataset.id;
      const passive = PASSIVES[id];
      element.addEventListener('pointerenter', event =>
        showTextTip(
          `<div class="tn">${passive.name}</div>${
            Object.entries(passive.stats)
              .map(([k, v]) => `<div class="ta">${STAT_LABEL[k] ? STAT_LABEL[k](v) : k}</div>`)
              .join('') || '<div class="ta">Your starting point.</div>'
          }${
            have.has(id)
              ? '<div class="thint">Allocated</div>'
              : canAllocate(have, id)
              ? me.passivePts
                ? '<div class="thint">Click to allocate</div>'
                : '<div class="thint">No points left — level up</div>'
              : '<div class="thint">Connect to it from an allocated node</div>'
          }`,
          event,
        ),
      );
      element.addEventListener('pointermove', placeTip);
      element.addEventListener('pointerleave', hideTip);
      element.addEventListener('click', () => {
        if (canAllocate(have, id) && me.passivePts > 0) send({ t: 'passive', id });
      });
    });
  }

  // ---------------- Dark fantasy skills window: Skills / Passive Tree / Loadout tabs in one frame
  // The passive tree (v4; shared/passive-tree.js): a map you drag and zoom, drawn like Path of Exile 2's: one class
  // medallion in the middle (the class's painted figure over the dark cave painting), thin gold-brown roads across a
  // dark field, little notable clusters with a soft glow of their region's colour behind them, framed hexagon keystones
  // at the edges. What you have glows gold; hovering any node lights the shortest road to it (dashed) and says what it
  // costs.
  const NODE_GLYPHS = [
    [['dmgPct', 'flatDmg', 'leapDmg'], 'swords'],
    [['crit', 'critMulti', 'meleeCritMulti'], 'star'],
    [['asPct', 'bowAs', 'meleeAs'], 'bolt'],
    [['msPct', 'stamina', 'stRegen', 'rollCostPct'], 'boot'],
    [['life', 'lifePct', 'regen', 'lifeOnHit'], 'heart'],
    [['armor', 'armorPct', 'block', 'shieldArmorPct', 'stunOnHit'], 'shield'],
    [['mf'], 'gem'],
    [['gf', 'hpPots'], 'coin'],
    [['mana', 'manaRegen', 'cdr'], 'drop'],
    [['fireRes', 'frostRes'], 'snow'],
    [
      [
        'fireDmg',
        'lightDmg',
        'psnDmg',
        'frostDmg',
        'statusDur',
        'ignDur',
        'chillEff',
        'psnCap',
        'chains',
        'psnOnHit',
        'shockOnHit',
        'pierceCh',
        'quakeArea',
      ],
      'flame',
    ],
    [['str', 'dex', 'int'], 'laurel'],
  ];
  const glyphFor = n => {
    if (n.kind === 'keystone') return MI.crest;
    if (n.kind === 'attr') return MI.laurel;
    for (const [keys, g] of NODE_GLYPHS) {
      if (keys.some(key => n.stats?.[key])) return MI[g];
    }
    return MI.star;
  };
  const colOfN = n => ALL_REGIONS[n?.region]?.col || '#c9a24e';
  const ATTR_NAME = { str: 'Strength', dex: 'Dexterity', int: 'Intelligence' };
  const isBad = (k, v) => v < 0 && k !== 'rollCostPct' && k !== 'manaCostPct'; // (cheaper rolls and skills are good)
  const KIND_NAME = {
    small: '',
    hub: 'Crossroads',
    attr: 'Attribute',
    notable: 'Notable',
    mech: 'Playstyle',
    keystone: 'Keystone',
    root: '',
  };
  // the class's figure on its medallion (our own painted skill art)
  const MEDAL_ART = { warrior: '/img/skills/heavy.webp', archer: '/img/skills/vault.webp' };
  // a link's gentle curve, the same every time (hashed from its ends)
  const bend = (a, b) => {
    let h = 7;
    for (const c of a + b) {
      h = (h * 31 + c.charCodeAt(0)) | 0;
    }
    return (((h >>> 0) % 100) / 100 - 0.5) * 0.22;
  };
  const linkD = (n, m, a, b) => {
    const k = bend(a, b);
    const dx = m.x - n.x;
    const dy = m.y - n.y;
    return `M${n.x} ${n.y} Q${((n.x + m.x) / 2 - dy * k).toFixed(1)} ${((n.y + m.y) / 2 + dx * k).toFixed(1)} ${m.x} ${
      m.y
    }`;
  };
  // where a road leaves the medallion's rim (links from the root are drawn from there)
  const rimOf = n => {
    const distance = Math.hypot(n.x, n.y) || 1;
    return { x: +((n.x / distance) * MEDALLION).toFixed(1), y: +((n.y / distance) * MEDALLION).toFixed(1) };
  };
  function treeSvg(me, mini = false) {
    const have = new Set(me.passives);
    const links = [];
    const glow = [];
    const nodes = [];
    const q = PT.q.trim().toLowerCase();
    const pick = me.attrPick || {};
    const label = (id, n) =>
      Object.entries(nodeStats(id, pick[id]))
        .map(([k, v]) => (STAT_LABEL[k] ? STAT_LABEL[k](v) : k))
        .join(' ');
    const matches = (id, n) =>
      !q ||
      n.name.toLowerCase().includes(q) ||
      label(id, n).toLowerCase().includes(q) ||
      (n.desc || '').toLowerCase().includes(q);
    const dimmed = (id, n) => n.kind !== 'root' && (PT.hide.has(n.region) || !matches(id, n));
    for (const [id, passive] of Object.entries(PASSIVES)) {
      for (const link of passive.links) {
        if (id < link || link === 'root') {
          if (id === 'root' && link !== 'root') continue;
          const m = PASSIVES[link];
          const a = link === 'root' ? rimOf(passive) : passive;
          const b = link === 'root' ? passive : m;
          const on = have.has(id) && have.has(link);
          const half = !on && (have.has(id) || have.has(link));
          const d = link === 'root' ? `M${a.x} ${a.y} L${b.x} ${b.y}` : linkD(passive, m, id, link);
          const dim = dimmed(id, passive) && dimmed(link, m);
          if (on) glow.push(`<path d="${d}" class="pg-on"/>`);
          links.push(`<path d="${d}" class="pl ${on ? 'on' : half ? 'half' : ''} ${dim ? 'dim' : ''}"/>`);
        }
      }
    }
    const halos = [];
    for (const [id, passive] of Object.entries(PASSIVES)) {
      if (passive.kind === 'root') continue;
      const got = have.has(id);
      const av = !got && canAllocate(have, id);
      const x = passive.x;
      const y = passive.y;
      const allRegion = ALL_REGIONS[passive.region];
      if (passive.kind === 'notable' || passive.kind === 'keystone' || passive.kind === 'mech') {
        halos.push(
          `<circle cx="${x}" cy="${y}" r="${passive.kind === 'keystone' ? 120 : 82}" fill="url(#ptg${
            passive.region
          })" class="halo2 ${got ? 'on' : ''} ${dimmed(id, passive) ? 'dim' : ''}"/>`,
        );
      }
      const body = passiveNode(id, pick);
      nodes.push(
        `<g data-id="${id}" class="pn ${passive.kind} ${got ? 'got' : av ? 'av' : 'locked'} ${
          PT.sel === id ? 'sel' : ''
        } ${dimmed(id, passive) ? 'dim' : ''}" style="--bc:${allRegion?.col || '#c9a24e'}">${body}</g>`,
      );
    }
    const M = MEDALLION;
    const knobs = PASSIVES.root.links
      .map(link => {
        const r = rimOf(PASSIVES[link]);
        return `<g transform="translate(${r.x} ${r.y})"><circle r="10" class="kb"/><circle r="4" class="kb2"/></g>`;
      })
      .join('');
    const extent = TREE_H + 78;
    const labels = mini
      ? ''
      : REGIONS.map(region => {
          const a = (region.ang * Math.PI) / 180;
          const x = Math.cos(a) * 1040 * 1.5;
          const y = Math.sin(a) * 1040;
          const cx = Math.max(-TREE_W + 170, Math.min(TREE_W - 170, x));
          const cy = y + 12;
          return `<text x="${cx.toFixed(0)}" y="${cy.toFixed(0)}" class="rlbl" style="fill:${
            region.col
          }">${region.name.toUpperCase()}</text>`;
        }).join('');
    return `<svg class="ptree v4" viewBox="${-TREE_W} ${-extent} ${TREE_W * 2} ${
      extent * 2
    }" preserveAspectRatio="xMidYMid meet">
      <defs>${ALL_REGIONS.map(
        (allRegion, index) =>
          `<radialGradient id="ptg${index}"><stop offset="0" stop-color="${allRegion.col}" stop-opacity=".34"/><stop offset=".5" stop-color="${allRegion.col}" stop-opacity=".1"/><stop offset="1" stop-color="${allRegion.col}" stop-opacity="0"/></radialGradient>`,
      ).join('')}
        <radialGradient id="ptlight"><stop stop-color="#ffe29a"/><stop offset="1" stop-color="#ffa626" stop-opacity="0"/></radialGradient>
        <pattern id="ptstars" width="233" height="197" patternUnits="userSpaceOnUse">
          <path d="M23 23h1 M87 124h1 M194 65h1 M141 177h1 M54 82h1" stroke="#dddfff" stroke-opacity=".24" stroke-width="2.4" stroke-linecap="round"/>
        </pattern>
        <radialGradient id="ptvig"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".85"/></radialGradient>
        <clipPath id="ptclip"><circle r="${M - 4}"/></clipPath></defs>
      <rect x="${-TREE_W}" y="${-extent}" width="${TREE_W * 2}" height="${extent * 2}" fill="url(#ptstars)"/>
      <g class="orbits">${[225, 480, 750, 955]
        .map(radius => `<ellipse rx="${radius * 1.5}" ry="${radius}"/>`)
        .join('')}</g>
      <g class="halos">${halos.join('')}</g>${labels}
      <g class="links">${glow.join('')}${links.join('')}</g>
      <g class="medal"><circle r="${M + 10}" class="m0"/><g clip-path="url(#ptclip)">
        <image href="${MEDAL_ART[me.cls] || MEDAL_ART.archer}" x="${-M * 0.86}" y="${-M * 0.9}" width="${
      M * 1.72
    }" height="${M * 1.72}"/><circle r="${M}" fill="url(#ptvig)"/></g>
        <circle r="${M}" class="m1"/><circle r="${M + 6}" class="m2"/>${knobs}</g>
      <g class="route"></g><g class="nodes">${nodes.join('')}</g></svg>`;
  }
  // a node's tooltip and its route when hovered; a click (not a drag) selects it for the panel beside the map
  function nodeTip(me, id) {
    const passive = PASSIVES[id];
    const have = new Set(me.passives);
    const allRegion = ALL_REGIONS[passive.region];
    const pick = me.attrPick?.[id];
    const got = have.has(id);
    let stats;
    if (passive.kind === 'attr') {
      if (got) {
        stats = `<div class="ta">+${ATTR_PICK} ${ATTR_NAME[pick || passive.attr]}</div>`;
      } else {
        stats = `<div class="ta">+${ATTR_PICK} to Strength, Dexterity or Intelligence: your choice</div>`;
      }
    } else {
      stats = Object.entries(passive.stats)
        .map(
          ([k, v]) =>
            `<div class="ta ${isBad(k, v) ? 'neg' : ''}">${(STAT_LABEL[k] ? STAT_LABEL[k](v) : k + ' ' + v).replace(
              '+-',
              '−',
            )}</div>`,
        )
        .join('');
    }
    const route = got ? [] : routeTo(have, id) || [];
    const cost = route.length;
    let hint;
    if (got) {
      hint = 'Allocated';
    } else if (!cost) {
      hint = '';
    } else if (cost === 1) {
      if (me.passivePts) {
        hint = 'Click to choose it';
      } else {
        hint = 'No points left: level up';
      }
    } else {
      hint = `Route: <b>${cost}</b> points · you have <b>${me.passivePts}</b>`;
    }
    return `<div class="tn" style="color:${allRegion?.col || '#e8c46a'}">${passive.name}</div><div class="tr">${[
      allRegion?.name,
      KIND_NAME[passive.kind],
    ]
      .filter(Boolean)
      .join(' · ')}</div>${passive.desc ? `<div class="tleg">${passive.desc}</div>` : ''}${stats}${
      hint ? `<div class="thint">${hint}</div>` : ''
    }`;
  }
  function showRoute(container, me, id) {
    const element = container.querySelector('.route');
    if (!element) return;
    const have = new Set(me.passives);
    const route = have.has(id) ? null : routeTo(have, id);
    container.querySelectorAll('.pn.rt').forEach(element => element.classList.remove('rt'));
    if (!route || route.length < 2) {
      element.innerHTML = '';
      return;
    }
    let prev = PASSIVES[route[0]].links.find(link => have.has(link));
    let d = '';
    for (const r of route) {
      const a = prev === 'root' ? rimOf(PASSIVES[r]) : PASSIVES[prev];
      const passive = PASSIVES[r];
      d += prev === 'root' ? `M${a.x} ${a.y} L${passive.x} ${passive.y} ` : linkD(a, passive, prev, r) + ' ';
      prev = r;
      container.querySelector(`.pn[data-id="${r}"]`)?.classList.add('rt');
    }
    element.innerHTML = `<path d="${d}" class="rpath"/>`;
  }
  function bindTree(container, me) {
    container.querySelectorAll('.pn').forEach(element => {
      const id = element.dataset.id;
      element.addEventListener('pointerenter', event => {
        showTextTip(nodeTip(me, id), event);
        showRoute(container, me, id);
      });
      element.addEventListener('pointermove', placeTip);
      element.addEventListener('pointerleave', () => {
        hideTip();
        showRoute(container, me, null);
      });
    });
    container.onNode = id => {
      PT.sel = id;
      if (SK.tab !== 'passive') SK.tab = 'passive';
      hideTip();
      renderSkillsDark();
    };
  }
  // the panel beside the map: the selected node, what it gives, its cost and route, and what you can do with it
  const KIND_TEXT = {
    small: 'A small step along the road.',
    hub: 'A crossroads: roads meet here, so it opens several ways on.',
    attr: `Raw ability: +${ATTR_PICK} to the attribute you choose. Strength feeds armour and melee damage, Dexterity bows, attack speed and crits, Intelligence mana and the elements.`,
    notable: 'A notable: a large bonus worth building towards.',
    keystone: 'A keystone: a defining bonus with a cost.',
    mech: 'A playstyle node: it changes how you fight, not just how hard.',
  };
  function detailHtml(me) {
    const have = new Set(me.passives);
    const id = PT.sel;
    const n = id && PASSIVES[id];
    if (!n || n.kind === 'root') {
      return `<div class="pt-empty">${ui(
        MI.tree,
      )}<h3>Choose a Passive</h3><p>Hover any node to see the road to it and what it costs; click it to see it here.</p><p class="pt-pts">${
        me.passivePts
      } point${me.passivePts === 1 ? '' : 's'} available</p>
      <div class="pt-legend2"><div><i class="got"></i><b>Allocated</b><small>Yours (glows gold)</small></div><div><i class="av"></i><b>Available</b><small>Next to your path: one point</small></div><div><i class="lk">${ui(
        MI.lock,
      )}</i><b>Further out</b><small>Take the whole road at once</small></div></div></div>`;
    }
    const allRegion = ALL_REGIONS[n.region];
    const col = allRegion?.col || '#e8c46a';
    const got = have.has(id);
    const route = got ? [] : routeTo(have, id) || [];
    const cost = route.length;
    const pick = me.attrPick?.[id];
    const lines =
      n.kind === 'attr'
        ? `<div class="pt-line"><i>${ui(MI.laurel)}</i>${
            got ? `+${ATTR_PICK} ${ATTR_NAME[pick || n.attr]}` : `+${ATTR_PICK} to the attribute you choose`
          }</div>`
        : Object.entries(n.stats)
            .map(
              ([k, v]) =>
                `<div class="pt-line ${isBad(k, v) ? 'neg' : ''}"><i>${ui(
                  glyphFor({ kind: 'small', stats: { [k]: v } }),
                )}</i>${(STAT_LABEL[k] ? STAT_LABEL[k](v) : k + ' ' + v).replace('+-', '−')}</div>`,
            )
            .join('');
    let st;
    if (got) {
      st = 'allocated';
    } else if (cost === 1) {
      st = 'available';
    } else {
      st = 'locked';
    }
    const enough = cost && cost <= me.passivePts;
    let takeBtns;
    if (got) {
      takeBtns = '';
    } else if (n.kind === 'attr') {
      takeBtns = `<div class="pt-attrs">${['str', 'dex', 'int']
        .map(a => `<button class="pt-alloc pt-attr" data-a="${a}" ${enough ? '' : 'disabled'}>${ATTR_NAME[a]}</button>`)
        .join('')}</div>`;
    } else {
      takeBtns = `<button class="pt-alloc" ${enough ? '' : 'disabled'}>${
        cost === 1 ? 'Allocate point' : `Allocate route (${cost} points)`
      }</button>`;
    }
    let refund;
    if (got && canRefund(have, id)) {
      refund = `<button class="pt-refund">Refund · ${refundCost(me)} gold</button><div class="pt-link">${ui(
        MI.coin,
      )}Refunds: in town, one node at a time.</div>`;
    } else if (got) {
      refund = `<div class="pt-link">${ui(MI.move)}Part of your path: other nodes you have hang on it.</div>`;
    } else {
      refund = '';
    }
    const nextIds = n.links.filter(link => !have.has(link) && link !== 'root').slice(0, 3);
    const next = nextIds
      .map(nextId => {
        const passive = PASSIVES[nextId];
        const [k, v] = Object.entries(passive.stats)[0] || [];
        return `<button class="pt-next" data-id="${nextId}"><i><img src="${passiveIcon(
          nextId,
          me.attrPick,
        )}" alt=""></i><span><b>${passive.name}</b><small>${
          passive.kind === 'attr'
            ? `+${ATTR_PICK} attribute`
            : k
            ? (STAT_LABEL[k] ? STAT_LABEL[k](v) : k).replace('+-', '−')
            : ''
        }</small></span>${ui(MI.lock)}</button>`;
      })
      .join('');
    return `<div class="pt-name" style="color:${col}">${n.name}</div>
      <div class="pt-tile" style="--bc:${col}"><img src="${passiveIcon(id, me.attrPick)}" alt=""></div>
      <div class="pt-kind"><span style="color:${col}">${(allRegion?.name || '').toUpperCase()}</span>${
      KIND_NAME[n.kind] ? ' · ' + KIND_NAME[n.kind].toUpperCase() : ''
    }</div>
      <div class="pt-orn"></div>
      <p class="pt-desc">${n.desc || KIND_TEXT[n.kind] || ''}</p>
      ${lines}
      <div class="pt-state ${st}">${got ? 'ALLOCATED' : cost === 1 ? 'AVAILABLE' : 'FURTHER OUT'}</div>
      ${
        got
          ? ''
          : `<div class="pt-cost">${
              cost === 1 ? 'Cost: <b>1</b> passive point' : `Route: <b>${cost}</b> passive points`
            } · you have <b>${me.passivePts}</b></div>`
      }
      ${takeBtns}${refund}
      ${!got && cost > 1 ? `<div class="pt-link">${ui(MI.move)}Takes every node on the lit road to it.</div>` : ''}
      ${next ? `<div class="pt-nexth">Next from here</div>${next}` : ''}`;
  }
  // the map's left column: region filters and your attributes
  const sideHtml = me => `<div class="h">Regions</div><div class="pt-filters">${ALL_REGIONS.map(
    (allRegion, index) =>
      `<label style="--bc:${allRegion.col}"><i class="rdot"></i><span>${
        allRegion.name
      }</span><input type="checkbox" data-b="${index}" ${PT.hide.has(index) ? '' : 'checked'}></label>`,
  ).join('')}</div>
    <div class="h">Attributes</div><div class="pt-attrline"><span class="s">Str ${
      me.stats?.str ?? '–'
    }</span><span class="d">Dex ${me.stats?.dex ?? '–'}</span><span class="i">Int ${me.stats?.int ?? '–'}</span></div>`;
  // dragging and the wheel move and zoom the tree; the view is kept between renders
  // (v4: the big map opens a little zoomed in on the medallion; ⌂ shows it all)
  const TV_K = 1.45;
  const TV = { x: 0, y: 0, k: TV_K };
  const PT = { sel: null, hide: new Set(), q: '' }; // the passive tree's selected node, hidden branches and search text
  function makeTreeView(container, svgHtml, big) {
    // (the big map keeps its view between renders; the small one always shows it all)
    const V = big ? TV : { x: 0, y: 0, k: 1 };
    container.innerHTML = `<div class="ptv ${
      big ? 'big' : ''
    }"><div class="ptv-cam">${svgHtml}</div><div class="ptv-ctl"><button data-z="in" title="Zoom in">+</button><button data-z="out" title="Zoom out">−</button><button data-z="fit" title="Fit">⌂</button>${
      big
        ? `<button data-z="full" title="Full screen (Esc closes)">${
            wSk.classList.contains('pt-full') ? '⤡' : '⛶'
          }</button>`
        : ''
    }</div><div class="ptv-hint">drag to move · wheel to zoom</div></div>`;
    const cam = container.querySelector('.ptv-cam');
    const box = container.querySelector('.ptv');
    const apply = () => {
      cam.style.transform = `translate(${V.x}px, ${V.y}px) scale(${V.k})`;
    };
    const zoomAt = (factor, screenX, screenY) => {
      // what is under that spot on the screen stays there
      const zoomed = Math.max(0.6, Math.min(7, V.k * factor));
      const bounds = box.getBoundingClientRect();
      const px = toUi(screenX - bounds.left - bounds.width / 2);
      const py = toUi(screenY - bounds.top - bounds.height / 2);
      V.x = px - (px - V.x) * (zoomed / V.k);
      V.y = py - (py - V.y) * (zoomed / V.k);
      V.k = zoomed;
      apply();
    };
    apply();
    box.addEventListener(
      'wheel',
      event => {
        event.preventDefault();
        zoomAt(event.deltaY < 0 ? 1.15 : 1 / 1.15, event.clientX, event.clientY);
      },
      { passive: false },
    );
    let drag = null;
    let downNode = null;
    box.addEventListener('pointerdown', event => {
      if (event.button !== 0 || event.target.closest('.ptv-ctl')) return;
      downNode = event.target.closest('.pn')?.dataset.id || null;
      drag = { x: event.clientX, y: event.clientY, ox: V.x, oy: V.y };
      container.dragged = false;
      box.setPointerCapture(event.pointerId);
    });
    box.addEventListener('pointermove', event => {
      if (!drag) return;
      const dx = toUi(event.clientX - drag.x);
      const dy = toUi(event.clientY - drag.y);
      if (Math.hypot(dx, dy) > 4) container.dragged = true;
      V.x = drag.ox + dx;
      V.y = drag.oy + dy;
      apply();
    });
    const end = e => {
      const pick = drag && !container.dragged ? downNode : null;
      drag = null;
      downNode = null;
      setTimeout(() => {
        container.dragged = false;
      }, 0);
      if (pick && e.type === 'pointerup') container.onNode?.(pick);
    };
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
    container.querySelectorAll('.ptv-ctl button').forEach(
      element =>
        (element.onclick = () => {
          const bounds = box.getBoundingClientRect();
          const cx = bounds.left + bounds.width / 2;
          const cy = bounds.top + bounds.height / 2;
          // the whole window fills the screen
          if (element.dataset.z === 'full') {
            wSk.classList.toggle('pt-full');
            V.x = 0;
            V.y = 0;
            V.k = TV_K;
            renderSkillsDark();
          } else if (element.dataset.z === 'fit') {
            V.x = 0;
            V.y = 0;
            V.k = 1;
            apply();
          } else {
            zoomAt(element.dataset.z === 'in' ? 1.3 : 1 / 1.3, cx, cy);
          }
        }),
    );
  }
  // hotbar loadouts: three saved sets of the skills on RMB and the five skill keys, per character, kept in this browser
  const LKEY = () => 'rh-loadouts:' + (getMe?.()?.name || 'default');
  const loadL = () => {
    try {
      return JSON.parse(localStorage.getItem(LKEY())) || { active: 0, sets: [null, null, null] };
    } catch {
      return { active: 0, sets: [null, null, null] };
    }
  };
  const saveL = L => {
    try {
      localStorage.setItem(LKEY(), JSON.stringify(L));
    } catch {}
  };
  function useLoadout(n) {
    const me = S.me;
    if (!me) return;
    const L = loadL();
    L.sets[L.active] = { ...me.bar }; // remember what was on the bar
    const next = L.sets[n];
    if (next) {
      for (const barKey of BAR_KEYS) {
        send({ t: 'bind', key: barKey, s: null });
      }
      for (const barKey of BAR_KEYS) {
        if (next[barKey] && me.skills[next[barKey]]) send({ t: 'bind', key: barKey, s: next[barKey] });
      }
    }
    L.active = n;
    saveL(L);
    renderSkillsDark();
  }
  function buildSkillsWindow() {
    wSk.querySelector('.gwh span').innerHTML = `<i class="sk-crest">${ui(MI.pvp)}</i><b class="sk-title">Ravenhold</b>
      <nav class="sk-tabs"><button data-t="skills">${ui(MI.swords)}Skills</button><button data-t="passive">${ui(
      MI.tree,
    )}Passive Tree</button><button data-t="paths">${ui(MI.crest)}Skill Tree</button><button data-t="loadout">${ui(
      MI.chest,
    )}Loadout</button></nav>
      <div class="sk-pts"><span class="p1">${ui(MI.swords)}<b>0</b> Skill Points</span><span class="p2">${ui(
      MI.tree,
    )}<b>0</b> Passive Points</span></div>`;
    wSk.querySelector(
      '.gwb',
    ).innerHTML = `<div class="sk-body"><aside class="sk-side"><div class="h">Class / Weapon</div><div class="sk-classes"></div><div class="pt-side"></div><div class="sk-banner"></div></aside>
      <section class="sk-main"><div class="sk-pane sk-skills"><div class="sk-col"><div class="sk-head">${ui(
        MI.swords,
      )}<h3>Skills</h3><p>Active combat abilities. Spend <b>Skill Points</b> to increase their rank.</p></div><div class="sk-grid"></div></div>
        <div class="sk-col sk-minitree"><div class="sk-head">${ui(
          MI.tree,
        )}<h3>Passive Tree Overview</h3><p>Long-term progression. Spend <b>Passive Points</b> to grow your build.</p></div><div class="sk-ovbox"><div class="sk-tree"></div><button class="sk-open" data-go="passive">${ui(
      MI.tree,
    )}Open Passive Tree</button></div><div class="sk-stcard"></div><div class="sk-legend" hidden>${ALL_REGIONS.map(
      allRegion => `<span><i style="background:${allRegion.col}"></i>${allRegion.name}</span>`,
    ).join('')}</div></div></div>
        <div class="sk-pane sk-passive"><div class="pt-top"><div class="sk-head">${ui(
          MI.tree,
        )}<h3>Passive Tree</h3><p>Start at your medallion and grow outward. Hover any node to see the road to it and its cost.</p></div><label class="pt-search">${ui(
      MI.search,
    )}<input type="text" placeholder="Find a passive…" maxlength="40"></label></div>
          <div class="pt-grid"><div class="pt-map"><div class="sk-tree big"></div><div class="pt-foot"><span class="pt-hint">${ui(
            MI.move,
          )} Drag to pan · Scroll to zoom</span><button class="pt-reset">Reset view</button><span class="pt-chips"><i class="got"></i>Allocated <i class="av"></i>Available <i class="lk"></i>Locked</span></div></div><aside class="pt-detail"></aside></div></div>
        <div class="sk-pane sk-paths"><div class="sk-pgrid"></div></div>
        <div class="sk-pane sk-loadout"><div class="sk-head">${ui(
          MI.chest,
        )}<h3>Loadouts</h3><p>Three saved hotbars. Switching swaps the skills on RMB and your five skill keys.</p></div><div class="sk-lrows"></div>
          <div class="sk-lfoot">${ui(
            MI.move,
          )}<span>Change assigned skills from the Skills tab: drag a skill onto the hotbar.</span><button class="sk-lgo">Open Skills</button></div></div>
        <div class="sk-foot">${ui(
          MI.chest,
        )}<b>Loadout</b><span>Drag a learned skill to your hotbar.</span><div class="sk-fskills"></div><em>Set</em><div class="sk-lbtns">${[
      0, 1, 2,
    ]
      .map(i => `<button data-l="${i}" title="Loadout ${i + 1}">${i + 1}</button>`)
      .join('')}</div></div>
      </section></div>`;
    wSk.querySelectorAll('.sk-tabs button').forEach(
      element =>
        (element.onclick = () => {
          SK.tab = element.dataset.t;
          renderSkillsDark();
        }),
    );
    wSk.querySelector('.sk-open').onclick = () => {
      SK.tab = 'passive';
      renderSkillsDark();
    };
    wSk.querySelector('.sk-lgo').onclick = () => {
      SK.tab = 'skills';
      renderSkillsDark();
    };
    wSk
      .querySelectorAll('.sk-lbtns button')
      .forEach(element => (element.onclick = () => useLoadout(+element.dataset.l)));
    SK.built = true;
  }
  // ten pips: ranks 1-10 in gold, then M1-M10 filling over them in red, all bright when perfect
  const rankPips = r =>
    `<div class="sk-dots${r >= P_RANK ? ' p' : r >= M_RANK ? ' m' : ''}">${Array.from(
      { length: 10 },
      (_, i) => `<i class="${r >= P_RANK ? 'p' : r >= M_RANK ? (i < r - 10 ? 'm' : 'on') : i < r ? 'on' : ''}"></i>`,
    ).join('')}</div>`;
  function skillCard(s, A, me, own) {
    const r = own ? me.skills[s] || 0 : 0;
    const locked = me.level < A.req;
    const nextReq = rankReq(s, r + 1);
    const can = own && me.skillPts > 0 && r < POINT_RANKS && me.level >= nextReq;
    const done = r >= P_RANK;
    // the button says what the next step is (the concept): Upgrade, ✱ Mastered ✱, or what's missing
    let btn;
    if (!own) {
      btn = `${ui(MI.lock)}${CLASSES[A.cls].name} skill`;
    } else if (locked) {
      btn = `${ui(MI.lock)}Level ${A.req}`;
    } else if (done) {
      btn = '✱ Perfect ✱';
    } else if (r >= M_RANK) {
      if (bookCount(me.inv, s)) {
        btn = `Read a book (${bookChance(r)}%)`;
      } else {
        btn = 'Needs a skill book';
      }
    } else if (can) {
      if (r === 10) {
        btn = 'Master it';
      } else if (r) {
        btn = 'Upgrade';
      } else {
        btn = 'Learn';
      }
    } else if (me.skillPts) {
      btn = `Rank ${r + 1} at level ${nextReq}`;
    } else {
      btn = 'No skill points';
    }
    return `<div class="sk-card ${r ? 'known' : ''} ${locked || !own ? 'locked' : ''} ${
      r >= M_RANK ? 'mast' : ''
    }" data-s="${s}">
      <div class="sk-ic c-${A.cls}">${skillIcon(s)}</div><div class="sk-name">${
      A.name
    }</div><div class="sk-rank">Rank ${rankText(r)}</div>
      ${rankPips(r)}${own && r ? gemRow(s, me) : ''}<div class="sk-desc">${A.desc}</div>
      <button class="sk-up ${done ? 'mast' : ''}" ${
      can || (own && !done && r >= M_RANK && bookCount(me.inv, s)) ? '' : 'disabled'
    }>${btn}</button></div>`;
  }
  // ---------------- the archer skill tree (the concept): Power Shot at the root feeding four element
  // banners; a row per tree level (Lv 2 ... Lv 20), a cell per element; your picks glow and are joined by a line; a
  // panel on the right shows the selected skill with its rank, what it does and what it needs. Click a cell to select
  // it; the panel's button unlocks it (one per level) or raises its rank. Rules unchanged (canPickPath,
  // shared/skills.js).
  const ST_COL = {
    fire: '#ff8a3a',
    lightning: '#9a8cff',
    poison: '#8ed048',
    frost: '#5ad2ff',
    bulwark: '#8ab8e0',
    fury: '#ff8a4a',
    quake: '#e0b060',
  }; // the banners' colours, brighter than ELEMENTS' (and the warrior's ways')
  const ST_TIER = { 2: 'Basic', 5: 'Adept', 8: 'Expert', 11: 'Veteran', 15: 'Master', 20: 'Ultimate' };
  const elGlyph = el => `<svg viewBox="27 25 21 23">${EL_MARK[el] || ''}</svg>`;
  function renderPaths(grid, me, view) {
    if (!ROOT_SKILL[view]) {
      grid.innerHTML = `<div class="pa-none">The ${CLASSES[view].name} skill tree is coming later.</div>`;
      return;
    }
    // (the warrior's ways; a third, Earthbreaker)
    const own = me.cls === view;
    const picks = own ? me.paths || {} : {};
    const els = pathEls(view);
    const root = ROOT_SKILL[view];
    const warrior = view === 'warrior';
    const count = el => PATH_LEVELS.filter(pathLevel => picks[pathLevel] === el).length;
    const canRank = s2 =>
      own &&
      me.skills[s2] &&
      me.skillPts > 0 &&
      me.skills[s2] < POINT_RANKS &&
      me.level >= rankReq(s2, me.skills[s2] + 1);
    const state = (l, el) => {
      if (picks[l] === el) return 'got';
      if (own && canPickPath(me, l, el)) return 'open';
      return picks[l] ? 'passed' : 'locked';
    };
    const lastPick = [...PATH_LEVELS].reverse().find(pathLevel => picks[pathLevel]);
    if (!SK.stSel || !ACTIVE[SK.stSel] || ACTIVE[SK.stSel].cls !== view) {
      SK.stSel = lastPick ? PATHS[lastPick][picks[lastPick]] : root;
    }
    const cell = (l, el) => {
      const s2 = PATHS[l][el];
      const st = state(l, el);
      const r = own ? me.skills[s2] || 0 : 0;
      return `<div class="st2-cell ${st}${SK.stSel === s2 ? ' sel' : ''}${
        canRank(s2) ? ' up' : ''
      }" data-s="${s2}" style="--ec:${ST_COL[el]}"><div class="st2-ic">${skillIcon(s2)}${
        st === 'locked' || st === 'passed' ? `<i class="st2-lock">${ui(MI.lock)}</i>` : ''
      }${canRank(s2) ? '<i class="st2-plus">+</i>' : ''}${rankBadge(r)}</div><div class="st2-tx"><b>${
        ACTIVE[s2].name
      }</b><span>${rankText(r)}</span></div></div>`;
    };
    const head = el => {
      const n = count(el);
      const m = n >= MASTERY_PICKS;
      return `<div class="st2-head${m ? ' mast' : ''}${n ? ' some' : ''}" data-el="${el}" style="--ec:${
        ST_COL[el]
      }"><i>${elGlyph(el)}</i><b>${pathName(el)}</b><span>${
        m ? 'Mastered' : `${n} / ${PATH_LEVELS.length} Learned`
      }</span></div>`;
    };
    const rootR = own ? me.skills[root] || 0 : 0;
    const open = PATH_LEVELS.reduce((a, l) => a + els.filter(element => state(l, element) === 'open').length, 0);
    const learned = PATH_LEVELS.filter(pathLevel => picks[pathLevel]).length;
    grid.innerHTML = `<div class="st2" style="--st2n:${els.length}"><div class="st2-main">
        <div class="st2-title"><i></i><h2>${CLASSES[view].name} Skill Tree</h2><i></i></div>
        <p class="st2-sub">${
          warrior
            ? 'Three ways for Warriors: the Bulwark, who holds the line on armour, life and stuns; the Fury, who ends fights on damage and speed; and the Earthbreaker, who splits the ground with slams, aftershocks and molten rock.'
            : 'A specialisation tree for Archers, harnessing Fire, Lightning, Poison and Frost through precise marksmanship.'
        }</p>
        <div class="st2-view"><div class="st2-fit"><div class="st2-cam"><svg class="st2-links"></svg>
          <div class="st2-root${SK.stSel === root ? ' sel' : ''}" data-s="${root}"><div class="st2-ic">${skillIcon(
      root,
    )}${rankBadge(rootR)}</div><b>${ACTIVE[root].name}</b><span>${rankText(rootR)}</span></div>
          <div class="st2-heads"><span></span>${els.map(head).join('')}</div>
          ${PATH_LEVELS.map(
            pathLevel =>
              `<div class="st2-row${
                own && me.level >= pathLevel ? ' on' : ''
              }"><div class="st2-lv">Lv ${pathLevel}</div>${els
                .map(element => cell(pathLevel, element))
                .join('')}</div>`,
          ).join('')}
        </div></div></div>
      </div><aside class="st2-detail"></aside></div>
      <div class="st2-foot"><span class="lg got"><i></i>Learned (${learned} / ${
      PATH_LEVELS.length
    })</span><span class="lg open"><i></i>Available (${open})</span><span class="lg lock"><i>${ui(
      MI.lock,
    )}</i>Locked</span>
        <span class="st2-zoom">Zoom <button data-z="-1">−</button><button data-z="1">+</button></span><button class="st2-rv">Reset view</button></div>`;
    // the links, drawn from where the boxes ended up: the root to each banner, and your path from pick to pick the view
    // fits the whole tree by default (the window sits above the hotbar, so short screens see it smaller); +/- zoom from
    // there
    const cam = grid.querySelector('.st2-cam');
    const svg = grid.querySelector('.st2-links');
    const viewEl = grid.querySelector('.st2-view');
    const natural = cam.offsetHeight;
    const fitK = Math.max(0.55, Math.min(1, (viewEl.clientHeight - 4) / natural));
    const stZoom = SK.stZoom ?? fitK;
    cam.style.transform = `scale(${stZoom})`;
    grid.querySelector('.st2-fit').style.height = Math.ceil(natural * stZoom) + 'px';
    const base = cam.getBoundingClientRect();
    const screenScale = stZoom * uiScale(); // the tree's own zoom, and the interface's
    const box = element => {
      const bounds = element.getBoundingClientRect();
      return {
        x: (bounds.left - base.left + bounds.width / 2) / screenScale,
        top: (bounds.top - base.top) / screenScale,
        bot: (bounds.bottom - base.top) / screenScale,
      };
    };
    const curve = (a, b) => `M${a.x} ${a.y} C${a.x} ${(a.y + b.y) / 2} ${b.x} ${(a.y + b.y) / 2} ${b.x} ${b.y}`;
    const R0 = box(grid.querySelector('.st2-root .st2-ic'));
    const lines = [];
    svg.setAttribute('viewBox', `0 0 ${cam.offsetWidth} ${cam.offsetHeight}`);
    svg.setAttribute('width', cam.offsetWidth);
    svg.setAttribute('height', cam.offsetHeight);
    for (const element of els) {
      const H = box(grid.querySelector(`.st2-head[data-el=${element}]`));
      lines.push(
        `<path d="${curve({ x: R0.x, y: R0.bot }, { x: H.x, y: H.top + 4 })}" class="lk${
          count(element) ? ' on' : ''
        }" style="--ec:${ST_COL[element]}"/>`,
      );
    }
    let prev = null;
    for (const pathLevel of PATH_LEVELS) {
      if (!picks[pathLevel]) break;
      const element = grid.querySelector(`.st2-cell[data-s="${PATHS[pathLevel][picks[pathLevel]]}"] .st2-ic`);
      const B = box(element);
      const from = prev || box(grid.querySelector(`.st2-head[data-el=${picks[pathLevel]}]`));
      lines.push(
        `<path d="${curve({ x: from.x, y: from.bot }, { x: B.x, y: B.top })}" class="pth" style="--ec:${
          ST_COL[picks[pathLevel]]
        }"/>`,
      );
      prev = B;
    }
    svg.innerHTML = lines.join('');
    // the detail panel for the selected skill
    const det = grid.querySelector('.st2-detail');
    const stSel = SK.stSel;
    const skill = ACTIVE[stSel];
    const path = skill.path;
    const el = skill.el;
    const col = el ? ST_COL[el] : '#e8c88a';
    const r = own ? me.skills[stSel] || 0 : 0;
    const books = own ? bookCount(me.inv, stSel) : 0;
    let st;
    if (stSel === root) {
      if (own) {
        st = 'got';
      } else {
        st = 'locked';
      }
    } else {
      st = state(path, el);
    }
    let btn;
    if (!own) {
      btn = `<button disabled>${ui(MI.lock)}${CLASSES[view].name}s only</button>`;
    } else if (st === 'got' && r >= P_RANK) {
      btn = `<button class="mast" disabled>${el ? elGlyph(el) : ''}Perfect</button>`;
    } else if (st === 'got' && r >= M_RANK) {
      btn = books
        ? `<button class="go" data-a="book">Read a book <small>(${bookChance(r)}% to reach ${rankName(
            r + 1,
          )})</small></button>`
        : `<button disabled>Needs a skill book</button>`;
    } else if (st === 'got' && canRank(stSel)) {
      btn = `<button class="go" data-a="rank">${ui(MI.up)}${
        r === 10 ? 'Master it: M1' : `Raise to rank ${r + 1}`
      } <small>(1 skill point)</small></button>`;
    } else if (st === 'got') {
      btn = `<button disabled>${
        me.skillPts ? `Next rank at level ${rankReq(stSel, r + 1)}` : 'No skill points: gain a level'
      }</button>`;
    } else if (st === 'open') {
      btn = `<button class="go" data-a="pick">${elGlyph(el)}Learn ${skill.name}</button>`;
    } else if (st === 'passed') btn = `<button disabled>You chose another skill at level ${path}</button>`;
    else btn = `<button disabled>${ui(MI.lock)}Locked</button>`;
    const req = [];
    if (path) {
      req.push([own && me.level >= path, `Level ${path}`]);
      const before = PATH_LEVELS.filter(x => x < path);
      if (before.length) {
        req.push([
          before.every(x => picks[x]),
          `A skill chosen at ${before.length > 1 ? `each of levels ${before.join(', ')}` : `level ${before[0]}`}`,
        ]);
      }
      if (path === 20) {
        req.push([
          PATH_LEVELS.filter(x => x < 20 && picks[x] === el).length >= CAPSTONE_PICKS,
          `${CAPSTONE_PICKS} ${pathName(el)} skills chosen`,
        ]);
      }
    }
    if (st === 'got' && r >= M_RANK && r < P_RANK) {
      req.push([
        books > 0,
        `Skill Book: ${skill.name} (${books} in your bag). Bosses and dungeon guardians drop books often; other enemies and chests rarely.`,
      ]);
    }
    if (st === 'got' && r < POINT_RANKS) {
      req.push([
        me.level >= rankReq(stSel, r + 1),
        `Level ${rankReq(stSel, r + 1)} for ${r === 10 ? 'M1' : `rank ${r + 1}`}`,
      ]);
      req.push([me.skillPts > 0, `A skill point (${me.skillPts} left)`]);
    }
    const M = el && MASTERY[el];
    const mastered = el && count(el) >= MASTERY_PICKS;
    const cost = own ? respecCost(me) : 0;
    const canReset = own && hasTreePicks(me);
    det.innerHTML = `<div class="st2-art" style="--ec:${col}">${skillIcon(stSel)}</div><h2>${
      skill.name
    }</h2><div class="st2-kind" style="--ec:${col}">${el ? elGlyph(el) + pathName(el) : CLASSES[view].name} <i>•</i> ${
      path ? ST_TIER[path] : 'Root'
    }</div>
      <div class="st2-rank" style="--ec:${col}">Rank ${rankText(r)}</div>${own && st === 'got' ? rankPips(r) : ''}${
      own && st === 'got' ? gemRow(stSel, me) : ''
    }<p class="st2-desc">${skill.desc}</p><div class="st2-btn" style="--ec:${col}">${btn}</div>
      ${
        req.length
          ? `<h4>Requirements</h4><ul class="st2-req">${req
              .map(([ok, t]) => `<li class="${ok ? 'ok' : ''}"><i>${ok ? '✓' : '✗'}</i>${t}</li>`)
              .join('')}</ul>`
          : ''
      }
      ${
        M
          ? `<div class="st2-mastery${mastered ? ' on' : ''}" style="--ec:${col}"><b>${M.name}</b><span>${
              M.desc
            }</span><small>${
              mastered
                ? 'Yours: you have mastered ' + pathName(el) + '.'
                : `Choose ${MASTERY_PICKS} ${pathName(el)} skills to master it (${count(el)} so far).`
            }</small></div>`
          : ''
      }
      ${
        canReset
          ? `<div class="st2-reset"><span>Reset the tree in town for <b>${cost} gold</b>; ranks above 1 come back as skill points, and what books raised is remembered: reach M1 again and it returns.</span><button ${
              me.gold < cost ? 'disabled title="Not enough gold"' : ''
            }>${SK.confirmReset ? 'Click again to reset' : 'Reset tree'}</button></div>`
          : ''
      }`;
    bindGemSlots(det);
    det.querySelector('.st2-btn .go')?.addEventListener('click', event => {
      const a = event.currentTarget.dataset.a;
      if (a === 'pick') {
        send({ t: 'path', lvl: path, el });
      } else if (a === 'book') send({ t: 'book', s: stSel });
      else send({ t: 'learn', s: stSel });
    });
    det.querySelector('.st2-reset button')?.addEventListener('click', () => {
      if (!SK.confirmReset) {
        SK.confirmReset = true;
        renderSkillsDark();
        setTimeout(() => {
          SK.confirmReset = false;
          renderSkillsDark();
        }, 3000);
        return;
      }
      SK.confirmReset = false;
      send({ t: 'respec' });
    });
    // cells: click to select; a learned skill's icon can be dragged to the hotbar
    grid.querySelectorAll('.st2-cell, .st2-root').forEach(element => {
      const id = element.dataset.s;
      element.addEventListener('click', () => {
        hideTip();
        SK.stSel = id;
        renderSkillsDark();
      });
      // what it does, with a short film of it
      element.addEventListener('pointerenter', event => showTextTip(skillTip(id, true), event));
      element.addEventListener('pointermove', placeTip);
      element.addEventListener('pointerleave', hideTip);
      element.querySelector('.st2-ic').addEventListener('pointerdown', event => {
        if (own && me.skills[id]) {
          startDrag(event, { skill: id }, `<div class="slotg">${skillIcon(id)}</div>`);
        }
      });
    });
    grid.querySelectorAll('.st2-zoom button').forEach(
      element =>
        (element.onclick = () => {
          SK.stZoom = Math.max(0.55, Math.min(1.4, stZoom + 0.1 * +element.dataset.z));
          renderSkillsDark();
        }),
    );
    // back to fitting the window
    grid.querySelector('.st2-rv').onclick = () => {
      SK.stZoom = null;
      renderSkillsDark();
    };
  }
  function renderSkillsDark() {
    const me = S.me;
    if (!me) return;
    if (!SK.built) buildSkillsWindow();
    const view = SK.viewCls || me.cls;
    const own = view === me.cls;
    wSk.querySelector('.sk-pts .p1 b').textContent = me.skillPts;
    wSk.querySelector('.sk-pts .p2 b').textContent = me.passivePts;
    wSk.querySelector('.sk-pts .p1').classList.toggle('has', me.skillPts > 0);
    wSk.querySelector('.sk-pts .p2').classList.toggle('has', me.passivePts > 0);
    wSk
      .querySelectorAll('.sk-tabs button')
      .forEach(element => element.classList.toggle('sel', element.dataset.t === SK.tab));
    wSk
      .querySelectorAll('.sk-pane')
      .forEach(element => (element.style.display = element.classList.contains('sk-' + SK.tab) ? '' : 'none'));
    // the skill tree takes the whole window (no class sidebar, its own footer)
    wSk.querySelector('.sk-body').classList.toggle('paths', SK.tab === 'paths');
    wSk.querySelector('.sk-body').classList.toggle('lo', SK.tab === 'loadout');
    wSk.querySelector('.pt-side').style.display = SK.tab === 'passive' ? '' : 'none';
    wSk.querySelector('.sk-banner').style.display = SK.tab === 'passive' ? 'none' : '';
    const L = loadL();
    wSk
      .querySelectorAll('.sk-lbtns button')
      .forEach(element => element.classList.toggle('sel', +element.dataset.l === L.active));
    {
      const fs = wSk.querySelector('.sk-fskills');
      const learned = Object.entries(ACTIVE)
        .filter(([s2, A]) => A.cls === me.cls && me.skills[s2])
        .sort((a, b2) => a[1].req - b2[1].req || (a[1].path || 0) - (b2[1].path || 0));
      fs.innerHTML = learned
        .map(
          ([s2, A], index) =>
            `<div class="sk-fs" data-s="${s2}" title="${A.name}: drag to the hotbar"><i>${index + 1}</i>${skillIcon(
              s2,
            )}</div>`,
        )
        .join('');
      fs.querySelectorAll('.sk-fs').forEach(element => {
        const s2 = element.dataset.s;
        element.addEventListener('pointerdown', event => {
          if (event.button === 0) {
            startDrag(event, { skill: s2 }, `<div class="slotg">${skillIcon(s2)}</div>`);
          }
        });
        element.addEventListener('pointerenter', event => showTextTip(skillTip(s2, true), event));
        element.addEventListener('pointermove', placeTip);
        element.addEventListener('pointerleave', hideTip);
      });
    }
    // class sidebar: your class, and the other class to look at
    const cls = wSk.querySelector('.sk-classes');
    cls.innerHTML = Object.entries(CLASSES)
      .map(
        ([k, C2]) =>
          `<button data-c="${k}" class="${k === view ? 'sel' : ''}">${icon(k === 'archer' ? 'bow' : 'sword1')}<span>${
            C2.name
          }${k === me.cls ? '<small>Your class</small>' : '<small>View only</small>'}</span></button>`,
      )
      .join('');
    cls.querySelectorAll('button').forEach(
      element =>
        (element.onclick = () => {
          SK.viewCls = element.dataset.c;
          renderSkillsDark();
        }),
    );
    if (SK.tab === 'skills') {
      const list = Object.entries(ACTIVE)
        .filter(([s2, A]) => A.cls === view && (!A.path || (own && me.skills[s2])))
        .sort((a, b2) => a[1].req - b2[1].req || a[1].tier - b2[1].tier || a[1].col - b2[1].col);
      // the Skill Tree card on the right (Dark fantasy): its picture is your latest tree skill (Power Shot before any)
      {
        const paths = me.paths || {};
        const last = [...PATH_LEVELS].reverse().find(pathLevel => paths[pathLevel]);
        const art = own && last ? PATHS[last][paths[last]] : ROOT_SKILL[view] || 'power';
        const wait = own ? pathsWaiting(me) : 0;
        const element = wSk.querySelector('.sk-stcard');
        element.innerHTML = ROOT_SKILL[view]
          ? `<div class="sk-start">${skillIcon(art)}</div><div class="sk-head">${ui(MI.crest)}<h3>Skill Tree</h3><p>${
              wait ? `<b>${wait} new skill${wait > 1 ? 's' : ''} to choose.</b> ` : ''
            }${
              view === 'warrior'
                ? 'Walk the Bulwark, the Fury or the Earthbreaker.'
                : 'Explore elemental specialisations.'
            }</p></div><button class="sk-open" data-go="paths">${ui(MI.crest)}Open Skill Tree</button>`
          : '';
        element.style.display = ROOT_SKILL[view] ? '' : 'none';
        element.querySelector('.sk-open')?.addEventListener('click', () => {
          SK.tab = 'paths';
          renderSkillsDark();
        });
      }
      // (the Skill Tree has its own card on the right now)
      const grid = wSk.querySelector('.sk-grid');
      grid.innerHTML = list.map(([s2, A]) => skillCard(s2, A, me, own)).join('');
      bindGemSlots(grid);
      grid.querySelectorAll('.sk-card[data-s]').forEach(element => {
        const s2 = element.dataset.s;
        element.addEventListener('pointerenter', event => showTextTip(skillTip(s2, true), event));
        element.addEventListener('pointermove', placeTip);
        element.addEventListener('pointerleave', hideTip);
        element.querySelector('.sk-up').onclick = event => {
          event.stopPropagation();
          send((me.skills[s2] || 0) >= M_RANK ? { t: 'book', s: s2 } : { t: 'learn', s: s2 });
        };
        element.querySelector('.sk-ic').addEventListener('pointerdown', event => {
          if (own && me.skills[s2]) {
            startDrag(event, { skill: s2 }, `<div class="slotg">${skillIcon(s2)}</div>`);
          }
        });
      });
      const element = wSk.querySelector('.sk-skills .sk-tree');
      makeTreeView(element, treeSvg(me, true), false);
      bindTree(element, me);
    } else if (SK.tab === 'passive') {
      const element = wSk.querySelector('.sk-passive .sk-tree');
      makeTreeView(element, treeSvg(me), true);
      bindTree(element, me);
      const side = wSk.querySelector('.pt-side');
      side.innerHTML = sideHtml(me);
      side.querySelectorAll('input').forEach(
        element =>
          (element.onchange = () => {
            if (element.checked) PT.hide.delete(+element.dataset.b);
            else PT.hide.add(+element.dataset.b);
            renderSkillsDark();
          }),
      );
      const inp = wSk.querySelector('.pt-search input');
      if (inp.value !== PT.q) inp.value = PT.q;
      // the map only, so typing keeps focus
      inp.oninput = () => {
        PT.q = inp.value;
        const element = wSk.querySelector('.sk-passive .sk-tree');
        makeTreeView(element, treeSvg(me), true);
        bindTree(element, me);
      };
      wSk.querySelector('.pt-reset').onclick = () => {
        TV.x = 0;
        TV.y = 0;
        TV.k = TV_K;
        wSk.querySelector('.sk-passive .ptv-cam').style.transform = `translate(0px, 0px) scale(${TV_K})`;
      };
      const det = wSk.querySelector('.pt-detail');
      det.innerHTML = detailHtml(me);
      det
        .querySelectorAll('.pt-alloc')
        .forEach(element =>
          element.addEventListener('click', () =>
            send({ t: 'passive', id: PT.sel, route: 1, ...(element.dataset.a && { attr: element.dataset.a }) }),
          ),
        ); // one node, or the whole road to it
      det.querySelector('.pt-refund')?.addEventListener('click', () => send({ t: 'unpassive', id: PT.sel }));
      det.querySelectorAll('.pt-next').forEach(
        element =>
          (element.onclick = () => {
            PT.sel = element.dataset.id;
            renderSkillsDark();
          }),
      );
    } else if (SK.tab === 'paths') {
      renderPaths(wSk.querySelector('.sk-pgrid'), me, view);
    } else {
      const rows = wSk.querySelector('.sk-lrows');
      L.sets[L.active] = { ...me.bar };
      rows.innerHTML = [0, 1, 2]
        .map(i => {
          const set = L.sets[i];
          return `<div class="sk-lrow ${i === L.active ? 'sel' : ''}"><div class="sk-lname"><b>Loadout ${i + 1}</b>${
            i === L.active ? '<small>✓ Active</small>' : ''
          }</div><div class="sk-lslots">${BAR_KEYS.map(
            barKey =>
              `<div class="sk-lslot"><span>${
                barKey === 'rmb' ? 'RMB' : esc(slotKeyLabel(barKey))
              }</span><div class="sk-lic">${set?.[barKey] ? skillIcon(set[barKey]) : ''}</div><em>${
                set?.[barKey] ? ACTIVE[set[barKey]]?.name || '' : 'Empty'
              }</em></div>`,
          ).join('')}</div>
          <button data-l="${i}" ${i === L.active ? 'disabled' : ''}>${
            i === L.active ? 'Equipped' : set ? 'Equip' : 'Use (empty)'
          }</button></div>`;
        })
        .join('');
      rows
        .querySelectorAll('button[data-l]')
        .forEach(element => (element.onclick = () => useLoadout(+element.dataset.l)));
    }
  }

  // ---------------- hotbar state
  function renderBar() {
    const me = S.me;
    if (!me) return;
    bar.lmb.querySelector('.ic').innerHTML = icon(me.stats.weapon || 'attack');
    for (const barKey of BAR_KEYS) {
      const s = ACTIVE[me.bar[barKey]] ? me.bar[barKey] : null;
      bar[barKey].querySelector('.ic').innerHTML = s ? skillIcon(s) : '';
      {
        const r = s ? me.skills?.[s] || 0 : 0;
        bar[barKey].classList.toggle('mastered', r >= M_RANK);
        bar[barKey].classList.toggle('perfect', r >= P_RANK);
      }
      bar[barKey].classList.toggle('empty', !s);
    }
    const count = b => me.inv.filter(x => x && x.base === b).reduce((a, x) => a + x.qty, 0);
    // the biggest bottle you carry; none left: the drained bottle of the size you last had (Dark fantasy; the art)
    for (const [btn, b] of [
      [bar.q, 'hp_potion'],
      [bar.e, 'mp_potion'],
    ]) {
      const t = Math.max(0, ...me.inv.filter(x => x && x.base === b).map(potionTier)) || me.ptier?.[b] || 1;
      const remaining = count(b);
      const capacity = beltCap(me.equip, b);
      btn.querySelector('.qty').textContent = NEW_HUD ? remaining : `${remaining}/${capacity}`;
      if (NEW_HUD) {
        btn.title = `${b === 'hp_potion' ? 'Healing' : 'Mana'} potions: ${remaining} / ${capacity}`;
      }
      const empty = !remaining && THEME.id === 'dark';
      const key = t + (empty ? 'e' : '');
      if (btn.dataset.tier !== key) {
        btn.dataset.tier = key;
        btn.querySelector('.ic').innerHTML = empty ? icon(b + (t > 1 ? t : '') + '_empty') : potIcon(b, t);
        btn.classList.toggle('pot-out', empty);
      }
    }
    const badge = (btn, n) => {
      const element = btn.querySelector('.badge');
      element.textContent = n || '';
      element.style.display = n ? 'block' : 'none';
    };
    badge(bSk, me.skillPts + pathsWaiting(me));
    badge(bPa, me.passivePts);
    badge(bInv, 0);
    if (NEW_HUD) {
      bPvp.classList.toggle('on', !!me.pvp);
      bPvp.querySelector('span').textContent = me.pvp ? 'PvP on' : 'PvP';
      bPvp.title = me.pvp ? 'PvP is on: other flagged players outside the walls can attack you' : 'Turn PvP on';
    } else {
      bPvp.innerHTML = `PvP <b>${me.pvp ? 'on' : 'off'}</b>`;
      bPvp.classList.toggle('on', !!me.pvp);
    }
  }
  function tickBar() {
    // every frame: cooldowns and mana
    const me = S.me;
    if (!me) return;
    for (const barKey of BAR_KEYS) {
      // The Ouroboros awake: skills are free
      const s = ACTIVE[me.bar[barKey]] ? me.bar[barKey] : null;
      const element = bar[barKey].querySelector('.cd');
      if (!s) {
        element.style.background = 'none';
        element.textContent = '';
        continue;
      }
      const skill = ACTIVE[s];
      const v = me.cds?.[s] || 0;
      element.style.background =
        v > 0 && skill.cd ? `conic-gradient(#000b ${(v / skill.cd) * 360}deg, transparent 0)` : 'none';
      element.textContent = v > 0.05 && skill.cd ? Math.ceil(v) : '';
      bar[barKey].classList.toggle('nomana', me.mp < skill.mana && !me.buffs?.some(buff => buff.s === 'ouro'));
    }
    // stamina (rolling spends it)
    if (me.mst) {
      const k = Math.max(0, Math.min(1, me.st / me.mst));
      const w = Math.round(k * 1000);
      if (w !== S.stamW && hud) {
        S.stamW = w;
        const stamina = hud.querySelector('.hb-stam');
        stamina.classList.toggle('full', w === 1000);
        stamina.querySelector('.fill').style.width = w / 10 + '%';
      }
      const low = me.st < STAMINA.roll;
      if (low !== S.stamLow) {
        S.stamLow = low;
        bar.space.classList.toggle('winded', low);
        hud?.querySelector('.hb-stam').classList.toggle('low', low);
      }
    }
    const element = bar.space.querySelector('.cd');
    const roll = me.roll || 0;
    element.style.background = roll > 0 ? `conic-gradient(#000b ${(roll / 1.1) * 360}deg, transparent 0)` : 'none';
    for (const k of ['q', 'e']) {
      const element = bar[k].querySelector('.cd');
      element.style.background =
        me.pot > 0 ? `conic-gradient(#000b ${(me.pot / 0.8) * 360}deg, transparent 0)` : 'none';
    }
    if (hud) {
      const key = (me.buffs || []).map(buff => buff.s + Math.ceil(buff.t)).join();
      if (key !== S.buffKey) {
        S.buffKey = key;
        hud.querySelector('.hb-buffs').innerHTML = (me.buffs || [])
          .map(buff =>
            buff.s === 'ouro'
              ? `<div class="hb-buff" title="The Ouroboros: skills cost no mana, Life and Mana per Hit doubled"><img class="skart" src="${legendIconUrl(
                  'ouroboros',
                )}" alt="" draggable="false"><b>${Math.ceil(buff.t)}</b></div>`
              : `<div class="hb-buff" title="${ACTIVE[buff.s]?.name || ''}">${skillIcon(buff.s)}<b>${Math.ceil(
                  buff.t,
                )}</b></div>`,
          )
          .join('');
      }
    }
  }
  // life, mana, level and xp on the bottom bar (called by the game every frame)
  let vitKey = '';
  // potions restoring: the lighter band on each bar flows towards the fill, the fill's edge glows while it grows, the
  // bar flashes when you drink, and the potion's button drains a small bar as the potion runs out. CSS only (transform
  // and opacity animations, switched on only while a potion is working).
  const pot = { hp: { left: 0, tot: 0 }, mp: { left: 0, tot: 0 } };
  function potionShow(k, left, element, slot) {
    const P = pot[k];
    // a potion drunk (or another on top)
    if (left > P.left + 0.5) {
      P.tot = left;
      element.classList.remove('quaff');
      void element.offsetWidth;
      element.classList.add('quaff');
    }
    P.left = left;
    element.classList.toggle('restoring', left > 0);
    slot.style.transform = `scaleX(${P.tot > 0 ? Math.min(1, left / P.tot).toFixed(3) : 0})`;
  }
  function setVitals(hp, mhp, mp, mmp, level, xp, xpn, hpp = 0, mpp = 0) {
    if (!hud) return;
    const k = [hp, mhp, mp, mmp, level, xp, xpn, hpp, mpp].join();
    if (k === vitKey) return;
    vitKey = k;
    potionShow('hp', hpp, hud.querySelector('.hb-life'), bar.q.querySelector('.restore'));
    potionShow('mp', mpp, hud.querySelector('.hb-mana'), bar.e.querySelector('.restore'));
    // (mmp 0: Blood Magic)   // potions restoring: a lighter band ahead of the fill
    const element = hud.querySelector('.hb-life .pend');
    const pm = hud.querySelector('.hb-mana .pend');
    const hk = Math.max(0, (hp / mhp) * 100);
    const mk = mmp > 0 ? Math.max(0, (mp / mmp) * 100) : 0;
    // (both bars fill from the left)
    element.style.left = hk + '%';
    element.style.width = Math.min(100 - hk, (hpp / mhp) * 100) + '%';
    pm.style.left = mk + '%';
    pm.style.right = 'auto';
    pm.style.width = Math.min(100 - mk, (mpp / mmp) * 100) + '%';
    hud.querySelector('.hb-life .fill').style.width = Math.max(0, (hp / mhp) * 100) + '%';
    hud.querySelector('.hb-life .v').textContent = `${Math.max(0, hp)} / ${mhp}`;
    hud.querySelector('.hb-mana .fill').style.width = (mmp > 0 ? Math.max(0, (mp / mmp) * 100) : 0) + '%';
    hud.querySelector('.hb-mana .v').textContent = `${mp} / ${mmp}`;
    myLv = level;
    hud.querySelector('.hb-xp .lv').textContent = 'Level ' + level;
    hud.querySelector('.hb-xp .fill').style.width = Math.min(100, (xp / xpn) * 100) + '%';
    hud.querySelector('.hb-xp .xt').textContent = `${xp.toLocaleString('en-US')} / ${xpn.toLocaleString('en-US')} XP`;
    hud.classList.toggle('low', hp / mhp < 0.3);
  }
  let tgtKey = '';
  let myLv = 1;
  // how a target's level compares with yours (fixed zone levels): grey far below (little experience), orange and red
  // above; the same gaps as the experience rules (XP_GAP, shared/sim/party.js)
  const lvClass = level => {
    if (level - myLv > 5) return 'lv-skull';
    if (level - myLv >= 3) return 'lv-hard';
    return myLv - level > 5 ? 'lv-low' : '';
  };
  function setTarget(t) {
    if (!hud) return;
    const k = t ? [t.name, t.lv, t.hp, t.mhp, myLv].join() : '';
    if (k === tgtKey) return;
    tgtKey = k;
    hud.querySelector('.hb-target').innerHTML = t
      ? `<div class="n">${esc(t.name)} <small class="${lvClass(t.lv)}">· level ${
          t.lv
        }</small></div><div class="hb-thp"><div style="width:${Math.max(
          0,
          (t.hp / t.mhp) * 100,
        )}%"></div><span>${Math.max(0, t.hp)} / ${t.mhp}</span></div>`
      : '';
  }

  // ---------------- trading with another player (shared/sim/trade.js): a window in two halves, your offer on
  // the left and theirs on the right, each with its gold and whether they've accepted. Put things in by right-clicking
  // them in your bag (opened beside it) or dragging them onto your half; click one in your half to take it back.
  let trWaitAt = 0;
  function setTrade(t) {
    const was = S.trade;
    S.trade = t;
    if (!t) {
      wTr.classList.remove('open');
      hideTip();
      if (was) {
        if (!wVen._wide) {
          wInv.classList.remove('fw-hold');
          syncSideBar();
        }
        render();
      }
      return;
    }
    trWaitAt = performance.now() + (t.wait || 0) * 1000;
    // (the Stats panel would sit over the trade: tucked away, as beside the forge)
    if (!was) {
      close('w-vendor');
      wInv.classList.add('fw-hold');
      syncSideBar();
      wTr.classList.add('open');
      place(wTr);
      front(wTr);
      CW.tab = 'inv';
      if (!S.open.inv) toggle('inv');
    }
    // Accept comes back on its own
    render();
    renderTrade();
    if (t.wait > 0) setTimeout(() => S.trade && renderTrade(), t.wait * 1000 + 30);
  }
  const TR_N = 12;
  function renderTrade() {
    const trade = S.trade;
    const element = wTr.querySelector('.gwb');
    if (!trade) return;
    wTr.querySelector('.gwh span').textContent = `Trade with ${trade.who}`;
    const grid = (items, mine) =>
      `<div class="tr-grid"${mine ? ' data-drop="ptrade"' : ''}>${Array.from(
        { length: TR_N },
        (_, i) =>
          `<div class="tr-c${items[i] ? ' full' : ''}"${mine ? ' data-drop="ptrade"' : ''} data-k="${i}">${cellHtml(
            items[i],
          )}</div>`,
      ).join('')}</div>`;
    const wait = trWaitAt > performance.now();
    const mine = trade.mine;
    const theirs = trade.theirs;
    // (a redraw mustn't eat what you're typing)
    const typing = document.activeElement?.closest?.('#w-trade .tr-gold') ? document.activeElement.value : null;
    element.innerHTML = `<div class="tr-halves">
      <section class="tr-side me${mine.ok ? ' ok' : ''}"><h4>You</h4>${grid(mine.items, true)}
        <label class="tr-gold"><i class="gold-ic">${icon('gold')}</i><input type="number" min="0" max="${
      S.me?.gold || 0
    }" value="${mine.gold}" step="1"><span>of ${S.me?.gold ?? 0}</span></label>
        <div class="tr-st">${mine.ok ? 'You have accepted' : 'Not accepted yet'}</div></section>
      <section class="tr-side them${theirs.ok ? ' ok' : ''}"><h4>${esc(trade.who)} <small>level ${
      trade.lv
    }</small></h4>${grid(theirs.items, false)}
        <div class="tr-gold"><i class="gold-ic">${icon('gold')}</i><b>${theirs.gold}</b><span>gold</span></div>
        <div class="tr-st">${theirs.ok ? `${esc(trade.who)} has accepted` : 'Not accepted yet'}</div></section></div>
      <p class="tr-hint">Right-click items in your bag, or drag them here. Click one in your half to take it back. Any change takes both acceptances back.</p>
      <div class="tr-foot"><button class="tr-ok"${wait ? ' disabled' : ''}>${
      mine.ok ? 'Waiting…' : wait ? 'Look it over…' : 'Accept'
    }</button><button class="tr-no">Cancel</button></div>`;
    element.querySelectorAll('.me .tr-c.full').forEach(element => {
      const item = mine.items[+element.dataset.k];
      element.addEventListener('pointerenter', event => showItemTip(item, event, 'inv'));
      element.addEventListener('pointermove', placeTip);
      element.addEventListener('pointerleave', hideTip);
      element.onclick = () => {
        hideTip();
        send({ t: 'trade', op: 'take', uid: item.uid });
      };
    });
    element.querySelectorAll('.them .tr-c.full').forEach(element => {
      const item = theirs.items[+element.dataset.k];
      element.addEventListener('pointerenter', event => showItemTip(item, event, 'inv'));
      element.addEventListener('pointermove', placeTip);
      element.addEventListener('pointerleave', hideTip);
    });
    const gi = element.querySelector('.tr-gold input');
    if (typing != null) {
      gi.value = typing;
      gi.focus();
    }
    gi.onchange = () => send({ t: 'trade', op: 'gold', n: Math.max(0, Math.floor(+gi.value || 0)) });
    // (typing a number moves no skills)
    gi.onkeydown = event => {
      event.stopPropagation();
      if (event.key === 'Enter') gi.blur();
    };
    element.querySelector('.tr-ok').onclick = () => send({ t: 'trade', op: 'ok', on: !mine.ok });
    element.querySelector('.tr-no').onclick = () => close('w-trade');
    // what you've offered stays in your bag until the exchange: dimmed there
    const off = new Set(mine.items.map(item => item.uid));
    wInv
      .querySelectorAll('[data-c="inv"]')
      .forEach(element => element.classList.toggle('intrade', off.has(cellItem(element)?.uid)));
  }

  // ---------------- the market board (server/market.js): Hesper Vane's, in the Exchange. Three tabs: the
  // Board (every listing, in any channel: a category, a lowest rarity, words, a sort, pages; Buy asks once more), Sell
  // (right-click or drag an item from your bag, set a price) and Yours (your listings to take down, and the gold and
  // items waiting for you, to collect). The server sends the view after every change (setMarket).
  const MK = {
    tab: 'board',
    sel: null,
    view: null,
    confirm: null,
    q: { cat: 'all', q: '', r: 0, sort: 'new', pg: 0 },
    price: '',
  };
  function openMarket() {
    if (S.trade) return;
    close('w-vendor');
    S.mk = true;
    MK.tab = 'board';
    MK.sel = null;
    MK.confirm = null;
    wInv.classList.add('fw-hold');
    syncSideBar();
    wMk.classList.add('open');
    place(wMk);
    front(wMk);
    CW.tab = 'inv';
    if (!S.open.inv) toggle('inv');
    send({ t: 'market', op: 'open' });
    renderMarket();
  }
  function setMarket(v) {
    MK.view = v;
    MK.q = { ...v.q };
    if (S.mk) renderMarket();
  }
  function mkPick(i) {
    const item = S.me?.inv?.[i];
    if (!item) return;
    MK.tab = 'sell';
    MK.sel = { i, uid: item.uid };
    MK.price = String(Math.max(1, sellPrice(item) * 3));
    hideTip();
    renderMarket();
  }
  const mkGold = n => `<i class="gold-ic">${icon('gold')}</i>${(+n).toLocaleString('en')}`;
  // the category buttons' little pictures (Dark fantasy): a laurel, crossed swords, a shield, a pendant, a pouch
  const MK_CAT_ICON = {
    all: '<path d="M10 20 C4 17 3 9 7.5 4 M14 20 C20 17 21 9 16.5 4"/><ellipse class="lf" cx="5.2" cy="7" rx="1.3" ry="2.6" transform="rotate(-35 5.2 7)"/><ellipse class="lf" cx="4" cy="11.5" rx="1.3" ry="2.6" transform="rotate(-70 4 11.5)"/><ellipse class="lf" cx="5.2" cy="16" rx="1.3" ry="2.6" transform="rotate(-110 5.2 16)"/><ellipse class="lf" cx="18.8" cy="7" rx="1.3" ry="2.6" transform="rotate(35 18.8 7)"/><ellipse class="lf" cx="20" cy="11.5" rx="1.3" ry="2.6" transform="rotate(70 20 11.5)"/><ellipse class="lf" cx="18.8" cy="16" rx="1.3" ry="2.6" transform="rotate(110 18.8 16)"/>',
    weapon: '<path d="M4 4 L17 17 M20 4 L7 17 M15 19 L19 15 M5 15 L9 19"/>',
    armour: '<path d="M12 3 L19 6 Q19 15 12 21 Q5 15 5 6 Z M12 7 V17 M8.5 10 H15.5"/>',
    jewel: '<path d="M5 3 Q12 12 19 3"/><path d="M12 11 L15 15 L12 20 L9 15 Z"/>',
    other: '<path d="M9 5 H15 L13.5 8 Q20 11 19 17 Q18 21 12 21 Q6 21 5 17 Q4 11 10.5 8 Z"/>',
  };
  const MK_CAT = [
    ['all', 'All'],
    ['weapon', 'Weapons'],
    ['armour', 'Armour'],
    ['jewel', 'Jewellery'],
    ['other', 'Other'],
  ];
  function renderMarket() {
    const element = wMk.querySelector('.gwb');
    const view = MK.view;
    const me = S.me;
    if (!S.mk || !me) return;
    if (!view) {
      element.innerHTML = '<p class="mk-wait">Hesper Vane opens her ledger…</p>';
      return;
    }
    const owedN = (view.owed.gold > 0 ? 1 : 0) + view.owed.items.length;
    const DK = THEME.id === 'dark';
    const slotName = item =>
      SLOT_NAME[item.slot] ||
      (item.slot === 'gem'
        ? 'Skill gem'
        : item.slot === 'book'
        ? 'Skill book'
        : item.slot === 'stone'
        ? 'Stone'
        : 'Item');
    // a listing: the item on its cloth, its name and level, (Dark fantasy) its quality and seller in columns, the
    // price, and Buy (Confirm), Manage (your own, on the board) or Take down
    const row = (l, act) => {
      const q = itemQuality(l.item);
      return DK
        ? `<div class="mk-row mk-t${l.mine ? ' mine' : ''}" data-id="${l.id}"><div class="mk-c">${cellHtml(
            l.item,
          )}</div>
      <div class="mk-n"><b style="color:${RARITY[l.item.rarity || 0]?.color || '#ddd'}">${esc(l.item.name)}</b><small>${
            l.item.lvl ? `Level ${l.item.lvl} · ` : ''
          }${slotName(l.item)}</small></div>
      <div class="mk-q2 ${q == null ? '' : 'q-' + qualityTier(q)}">${
            q == null ? '–' : q + '%'
          }</div><div class="mk-w">${l.mine ? '<i class="mk-you">You</i>' : esc(l.who)}</div>
      <div class="mk-p">${mkGold(l.price)}</div>${
            act === 'buy'
              ? l.mine
                ? '<button class="mk-b mng">Manage listing</button>'
                : `<button class="mk-b${MK.confirm === l.id ? ' ask' : ''}"${me.gold < l.price ? ' disabled' : ''}>${
                    MK.confirm === l.id ? 'Confirm' : 'Buy'
                  }</button>`
              : '<button class="mk-b down">Take down</button>'
          }</div>`
        : `<div class="mk-row${l.mine ? ' mine' : ''}" data-id="${l.id}"><div class="mk-c">${cellHtml(l.item)}</div>
      <div class="mk-n"><b style="color:${RARITY[l.item.rarity || 0]?.color || '#ddd'}">${esc(l.item.name)}</b><small>${
            l.item.lvl ? `Level ${l.item.lvl} · ` : ''
          }${slotName(l.item)}${act === 'buy' ? ` · ${l.mine ? 'yours' : esc(l.who)}` : ''}</small></div>
      <div class="mk-p">${mkGold(l.price)}</div>${
            act === 'buy'
              ? `<button class="mk-b"${l.mine || me.gold < l.price ? ' disabled' : ''}>${
                  MK.confirm === l.id ? 'Confirm' : 'Buy'
                }</button>`
              : `<button class="mk-b down">Take down</button>`
          }</div>`;
    };
    const thead = DK
      ? '<div class="mk-th"><span>Item</span><span>Quality</span><span>Seller</span><span>Price</span><span></span></div>'
      : '';
    const TABS = DK
      ? [
          ['board', 'Browse'],
          ['sell', 'Sell'],
          [
            'mine',
            `My listings <small>${view.mine.length}/${view.max}</small>${owedN ? '<i class="mk-dot"></i>' : ''}`,
          ],
        ]
      : [
          ['board', 'Board'],
          ['sell', 'Sell'],
          ['mine', `Yours <small>${view.mine.length}/${view.max}</small>${owedN ? '<i class="mk-dot"></i>' : ''}`],
        ];
    let h = `<div class="mk-tabs">${TABS.map(
      ([k, t]) => `<button data-tab="${k}" class="${MK.tab === k ? 'on' : ''}">${t}</button>`,
    ).join('')}<span class="mk-gold">${mkGold(me.gold)}${DK ? ' <small>Gold</small>' : ''}</span></div>`;
    if (MK.tab === 'board') {
      const q = MK.q;
      h += `<div class="mk-f"><div class="mk-cats">${MK_CAT.map(
        ([k, t]) =>
          `<button data-cat="${k}" class="${q.cat === k ? 'on' : ''}">${
            DK ? `<svg viewBox="0 0 24 24">${MK_CAT_ICON[k]}</svg>` : ''
          }${t}</button>`,
      ).join('')}</div>
        <div class="mk-f2">${
          DK
            ? '<i class="mk-mag"><svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="6.5"/><path d="M15 15 L21 21"/></svg></i>'
            : ''
        }<input class="mk-q" placeholder="${DK ? 'Search items or sellers' : 'Search names or sellers'}" value="${esc(
        q.q,
      )}" maxlength="40"><select class="mk-r">${RARITY.map(
        (rarity, index) =>
          `<option value="${index}"${q.r === index ? ' selected' : ''}>${
            index ? rarity.name + ' and better' : 'Any rarity'
          }</option>`,
      ).join('')}</select>
        <select class="mk-s">${[
          ['new', 'Newest'],
          ['cheap', 'Cheapest'],
          ['dear', 'Dearest'],
        ]
          .map(([k, t]) => `<option value="${k}"${q.sort === k ? ' selected' : ''}>${t}</option>`)
          .join('')}</select></div></div>
        ${thead}<div class="mk-list">${
        view.list.length
          ? view.list.map(l => row(l, 'buy')).join('')
          : `<p class="mk-none">${
              view.n
                ? ''
                : q.q || q.r || q.cat !== 'all'
                ? 'Nothing on the board matches.'
                : 'The board is empty. Be the first to sell something.'
            }</p>`
      }</div>
        ${
          DK
            ? `<div class="mk-pg mk-foot"><span>${view.n} listing${
                view.n === 1 ? '' : 's'
              }</span><span class="mk-pn"><button data-pg="-1"${q.pg <= 0 ? ' disabled' : ''}>‹</button>Page ${
                q.pg + 1
              } of ${view.pages}<button data-pg="1"${q.pg >= view.pages - 1 ? ' disabled' : ''}>›</button></span></div>`
            : `<div class="mk-pg"><button data-pg="-1"${q.pg <= 0 ? ' disabled' : ''}>‹</button><span>Page ${
                q.pg + 1
              } of ${view.pages} · ${view.n} for sale</span><button data-pg="1"${
                q.pg >= view.pages - 1 ? ' disabled' : ''
              }>›</button></div>`
        }`;
    } else if (MK.tab === 'sell') {
      const item = MK.sel && me.inv[MK.sel.i]?.uid === MK.sel.uid ? me.inv[MK.sel.i] : null;
      const pr = Math.floor(+MK.price || 0);
      h += `<div class="mk-sell" data-drop="mksell">${
        item
          ? `<div class="mk-si"><div class="mk-c big" data-drop="mksell">${cellHtml(item)}</div><div><b style="color:${
              RARITY[item.rarity || 0]?.color
            }">${esc(item.name)}</b><small>${item.lvl ? `Level ${item.lvl}` : ''}${
              canStash(item) ? '' : " · can't be sold here"
            }</small></div></div>
          <label class="mk-price">Price <input type="number" min="1" step="1" value="${esc(MK.price)}"> gold</label>
          <p class="mk-get">You receive <b>${mkGold(
            Math.floor(pr * (1 - view.cut)),
          )}</b> when it sells (Hesper Vane keeps ${Math.round(view.cut * 100)}%). Oswin would pay ${mkGold(
              sellPrice(item),
            )}.</p>
          <button class="mk-list-b"${
            !canStash(item) || pr < 1 || view.mine.length >= view.max ? ' disabled' : ''
          }>Put it on the board</button>`
          : `<p class="mk-hint" data-drop="mksell">Right-click an item in your bag, or drag it here, to sell it.<br>It waits on the board for ${view.days} days, for players in every channel, even while you're away. The gold waits for you here.</p>`
      }</div>`;
    } else {
      h += `<div class="mk-owed">${
        owedN
          ? `<h4>Waiting for you</h4><div class="mk-ow">${
              view.owed.gold ? `<span class="mk-og">${mkGold(view.owed.gold)}</span>` : ''
            }${view.owed.items
              .map((item, index) => `<div class="mk-c" data-ow="${index}">${cellHtml(item)}</div>`)
              .join('')}</div><button class="mk-col">Collect</button>`
          : '<p class="mk-none">Nothing waits for you.</p>'
      }</div>
        <h4 class="mk-h">On the board <small>${view.mine.length} of ${view.max}</small></h4>${
        view.mine.length ? thead : ''
      }<div class="mk-list">${
        view.mine.length
          ? view.mine.map(l => row(l, 'down')).join('')
          : '<p class="mk-none">You have nothing on the board.</p>'
      }</div>`;
    }
    const typing = document.activeElement?.closest?.('#w-market input')
      ? [document.activeElement.className, document.activeElement.value, document.activeElement.selectionStart]
      : null;
    element.innerHTML = h;
    if (typing) {
      const el =
        element.querySelector('input.' + typing[0].split(' ')[0]) ||
        (typing[0] === '' && element.querySelector('.mk-price input'));
      if (el) {
        el.value = typing[1];
        el.focus();
        try {
          el.setSelectionRange(typing[2], typing[2]);
        } catch {}
      }
    }
    const browse = () => {
      MK.confirm = null;
      send({ t: 'market', op: 'browse', q: MK.q });
    };
    element.querySelectorAll('.mk-tabs [data-tab]').forEach(
      element =>
        (element.onclick = () => {
          MK.tab = element.dataset.tab;
          MK.confirm = null;
          renderMarket();
        }),
    );
    element.querySelectorAll('[data-cat]').forEach(
      element =>
        (element.onclick = () => {
          MK.q = { ...MK.q, cat: element.dataset.cat, pg: 0 };
          browse();
        }),
    );
    element.querySelectorAll('[data-pg]').forEach(
      element =>
        (element.onclick = () => {
          MK.q = { ...MK.q, pg: MK.q.pg + +element.dataset.pg };
          browse();
        }),
    );
    const qi = element.querySelector('.mk-q');
    if (qi) {
      let tm = 0;
      qi.onkeydown = event => event.stopPropagation();
      qi.oninput = () => {
        clearTimeout(tm);
        tm = setTimeout(() => {
          MK.q = { ...MK.q, q: qi.value, pg: 0 };
          browse();
        }, 300);
      };
    }
    const rs = element.querySelector('.mk-r');
    if (rs) {
      rs.onchange = () => {
        MK.q = { ...MK.q, r: +rs.value, pg: 0 };
        browse();
      };
    }
    const ss = element.querySelector('.mk-s');
    if (ss) {
      ss.onchange = () => {
        MK.q = { ...MK.q, sort: ss.value, pg: 0 };
        browse();
      };
    }
    // Dark fantasy: the rarity and sort lists as the board's own dropdowns (a gold-edged button and a dark list, the
    // chosen line marked) instead of the browser's; the real select stays hidden underneath and still does the work
    if (DK) {
      for (const sel of element.querySelectorAll('.mk-f2 select')) {
        const dd = document.createElement('div');
        dd.className = 'mk-dd';
        const cur = () => sel.options[sel.selectedIndex]?.textContent || '';
        dd.innerHTML = `<button type="button" class="mk-ddb"><span>${esc(
          cur(),
        )}</span><svg viewBox="0 0 12 12"><path d="M2.5 4.5 L6 8 L9.5 4.5"/></svg></button><div class="mk-ddl">${[
          ...sel.options,
        ]
          .map(
            (option, index) =>
              `<button type="button" data-i="${index}" class="${index === sel.selectedIndex ? 'on' : ''}">${esc(
                option.textContent,
              )}</button>`,
          )
          .join('')}</div>`;
        sel.after(dd);
        sel.hidden = true;
        dd.querySelector('.mk-ddb').onclick = () => {
          for (const o of element.querySelectorAll('.mk-dd.open')) {
            if (o !== dd) o.classList.remove('open');
          }
          dd.classList.toggle('open');
        };
        dd.querySelectorAll('.mk-ddl button').forEach(
          element =>
            (element.onclick = () => {
              dd.classList.remove('open');
              if (+element.dataset.i === sel.selectedIndex) return;
              sel.selectedIndex = +element.dataset.i;
              sel.dispatchEvent(new Event('change'));
            }),
        );
      }
    }
    const all = [...view.list, ...view.mine];
    element.querySelectorAll('.mk-row').forEach(element => {
      const l = all.find(x => x.id === +element.dataset.id);
      if (!l) return;
      const c = element.querySelector('.mk-c');
      c.addEventListener('pointerenter', event => showItemTip(l.item, event, 'inv'));
      c.addEventListener('pointermove', placeTip);
      c.addEventListener('pointerleave', hideTip);
      element.querySelector('.mk-b').onclick = () => {
        if (l.mine && MK.tab === 'board') {
          MK.tab = 'mine';
          MK.confirm = null;
          renderMarket();
          return;
        }
        if (l.mine) {
          send({ t: 'market', op: 'cancel', id: l.id });
          return;
        }
        if (MK.confirm !== l.id) {
          MK.confirm = l.id;
          renderMarket();
          return;
        }
        MK.confirm = null;
        send({ t: 'market', op: 'buy', id: l.id, price: l.price });
      };
    });
    element.querySelectorAll('[data-ow]').forEach(element => {
      const item = view.owed.items[+element.dataset.ow];
      element.addEventListener('pointerenter', event => showItemTip(item, event, 'inv'));
      element.addEventListener('pointermove', placeTip);
      element.addEventListener('pointerleave', hideTip);
    });
    const sc = element.querySelector('.mk-si .mk-c');
    if (sc) {
      const item = me.inv[MK.sel.i];
      sc.addEventListener('pointerenter', event => showItemTip(item, event, 'inv'));
      sc.addEventListener('pointermove', placeTip);
      sc.addEventListener('pointerleave', hideTip);
    }
    const pi = element.querySelector('.mk-price input');
    if (pi) {
      pi.onkeydown = event => {
        event.stopPropagation();
        if (event.key === 'Enter') element.querySelector('.mk-list-b')?.click();
      };
      pi.oninput = () => {
        MK.price = pi.value;
        const g = element.querySelector('.mk-get b');
        if (g) g.innerHTML = mkGold(Math.floor(Math.floor(+pi.value || 0) * (1 - view.cut)));
        const lb = element.querySelector('.mk-list-b');
        if (lb) lb.disabled = !(Math.floor(+pi.value) >= 1) || view.mine.length >= view.max;
      };
    }
    const lb = element.querySelector('.mk-list-b');
    if (lb) {
      lb.onclick = () => {
        const item = me.inv[MK.sel.i];
        send({ t: 'market', op: 'list', i: MK.sel.i, uid: item?.uid, price: Math.floor(+MK.price) });
        MK.sel = null;
        MK.tab = 'mine';
        renderMarket();
      };
    }
    const cb = element.querySelector('.mk-col');
    if (cb) cb.onclick = () => send({ t: 'market', op: 'collect' });
    // the item being sold is dimmed in the bag
    wInv
      .querySelectorAll('[data-c="inv"]')
      .forEach(element =>
        element.classList.toggle('intrade', MK.tab === 'sell' && !!MK.sel && cellItem(element)?.uid === MK.sel.uid),
      );
  }

  function render() {
    renderBar();
    renderStandings();
    if (NEW_HUD) {
      if (S.open.inv) renderInvDark();
      if (S.open.skills) renderSkillsDark();
      if (S.vendor) renderVendor();
      if (aim) {
        const cur = S.open.inv && S.me?.inv?.[aim.from.i];
        if (cur?.slot === 'stone' && cur.base === aim.it.base) {
          markStones(cur.base, true);
          markSrc();
        } else {
          endAim();
        }
      }
      markHit();
      if (S.open.social) social.render(wSo.querySelector('.gwb'));
      if (S.trade) renderTrade();
      if (S.mk) renderMarket();
      return;
    }
    if (S.open.inv) renderInv();
    if (S.open.skills) renderSkills();
    if (S.open.passives) renderPassives();
    if (S.vendor) renderVendor();
    if (S.open.social) social.render(wSo.querySelector('.gwb'));
  }

  return {
    // the town portal button: casting (fills over `dur` s), or "Return" while your portal waits in town
    setTownPortal({ casting = 0, ret = false } = {}) {
      const element = hud?.querySelector('.hbm.tp');
      if (!element) return;
      const key = casting + ':' + ret;
      if (element.dataset.k === key) return;
      element.dataset.k = key;
      element.classList.toggle('casting', casting > 0);
      element.style.setProperty('--d', casting + 's');
      element.classList.toggle('ret', ret);
      element.querySelector('span').textContent = ret ? 'Return' : 'Town';
      if (casting > 0) {
        const f = element.querySelector('.tp-fill');
        f.style.animation = 'none';
        void f.offsetWidth;
        f.style.animation = '';
      }
    },
    state: S,
    settingsEl: setBox,
    toggle,
    closeAll,
    openVendor,
    setMarket,
    closeMarket: () => close('w-market'),
    hideTip,
    showItemTip,
    placeTip,
    tickBar,
    setVitals,
    setTarget,
    togglePvp,
    newHud: NEW_HUD,
    tradeResult,
    lookAnswered() {
      glamour.answered();
      if (S.vendor?.kind === 'looks') render();
    },
    lookDone(event) {
      glamour.showDone(event);
      if (S.vendor?.kind === 'looks') render();
    },
    setRanking(message) {
      standings.receive(message);
      renderStandings();
    },
    isOpen: () => S.open.inv || S.open.skills || S.open.passives || S.open.social || S.open.standings || !!S.vendor,
    update(me) {
      if (!me) return;
      const full = me.full;
      if (!S.me) S.me = {};
      // (the bounty board: dawn counts down from here; hunt: where your hunted creature is, only while it lives)
      Object.assign(S.me, me);
      if ('dawn' in me) S.me.dawnAt = Date.now();
      if (!('hunt' in me)) S.me.hunt = null;
      if (!('hpp' in me)) S.me.hpp = 0;
      if (!('mpp' in me)) S.me.mpp = 0;
      // the buff bar at the top of the screen // the server sends what potions are still restoring only while they are
      // (sim.js snapshot)
      if ('buffs' in me) renderBuffs(me.buffs);
      if ('trade' in me) setTrade(me.trade);
      if (full || ('stash' in me && S.vendor?.kind === 'stash')) {
        render();
      } else if (NEW_HUD && CW.built && S.open.inv && ('hp' in me || 'st' in me)) {
        updateVitals(wInv, S.me);
      }
    },
    winded() {
      const element = hud?.querySelector('.hb-stam');
      if (!element) return;
      element.classList.remove('shake');
      void element.offsetWidth;
      element.classList.add('shake');
    }, // a roll refused: not enough stamina
    rerollResult(e) {
      if (S.forge && S.forge.uid === e.uid) {
        S.forge.res = { reroll: true, from: e.from, to: e.to };
        render();
        wVen.querySelector('.anvil')?.classList.add(e.to >= e.from ? 'spark' : 'crack');
      }
    },
    salvageResult(e) {
      S.salvRes = e;
      render();
    },
    forgeResult(e) {
      if (S.forge && S.forge.uid === e.uid) {
        S.forge.res = e;
        render();
        const element = wVen.querySelector('.anvil');
        element?.classList.add(e.ok ? 'spark' : 'crack');
      }
    }, // the server's roll came back
    flash(key, cls = 'flash') {
      const element = bar[key];
      if (element) {
        element.classList.add(cls);
        setTimeout(() => element.classList.remove(cls), 220);
      }
    },
    vendorAt: (x, z) => VENDORS.find(vendor => Math.hypot(vendor.x - x, vendor.z - z) < 1.2),
  };
}
