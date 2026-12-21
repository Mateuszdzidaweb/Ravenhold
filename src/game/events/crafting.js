// What the smith, the gem trader, the glamourer and the stones did to your items.
import { AFFIXES, RARITY, STONES, TIER_COL } from '../../../shared/items.js';
import { VENDORS } from '../../../shared/world.js';
import { game, plural } from './shared.js';

const GEM_GRADES = ['I', 'II', 'III'];

export const craftingEvents = {
  stone: applyStone,
  trade: tradeGems,
  reroll,
  salvage,
  forge,
  lookdone: changeLook,
  stashtab: buyStashTab,
};

// what a stone did, by the event's result (`res`)
const STONE_RESULTS = {
  reroll: ({ item, count, tiers }) => `${item} rolls ${count} new affix${count === 1 ? '' : 'es'}${tiers}`,
  seal: ({ item, affix, tiers }) => `${item} keeps ${affix} and rolls the rest anew${tiers}`,
  add: ({ item, affix, tier }) => `${item} gains ${tier}${affix}`,
  remove: ({ item, affix }) => `${item} loses ${affix}`,
  rare: ({ item, tiers }) => `${item} rises to Rare${tiers}`,
  unique: ({ item, tiers }) => `${item} rises to Unique!${tiers}`,
  crumble: ({ item }) => `the stone crumbles; ${item} stays Rare`,
};

function applyStone(event, entity, isMine) {
  if (!isMine) return;
  const stone = STONES[event.kind];
  game.snd.ui('anvil', { gain: 0.7, rate: event.res === 'crumble' ? 0.8 : 1.5 });
  const stonesLeft = event.left ? ` (${event.left} left)` : '';
  game.log(
    `<span style="color:${stone?.col}">${stone?.name || 'Stone'}</span>: ${stoneMessage(event)}.${stonesLeft}`,
    'loot',
  );
}

function stoneMessage(event) {
  const affix = event.k && AFFIXES[event.k];
  const parts = {
    item: `<b style="color:${RARITY[event.r]?.color}">${game.esc(event.name)}</b>`,
    affix: affix ? `<b>${game.esc(affix.label(event.v ?? '#'))}</b>` : '',
    count: event.n,
    tier: event.t ? `${tierMark(event.t)} ` : '',
    tiers: event.ts?.length ? ` (${event.ts.map(tierMark).join(' ')})` : '',
  };
  return STONE_RESULTS[event.res]?.(parts) || parts.item;
}

const tierMark = tier => `<b style="color:${TIER_COL[tier]}">T${tier}</b>`;

// gems traded for a better one (shared/gems.js tradeGems)
function tradeGems(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('coins', { gain: 0.7, rate: 1.3 });
  game.ui.tradeResult?.(event);
  const vendor = VENDORS.find(candidate => candidate.id === event.v);
  const trader = game.esc(vendor?.name.split(' ')[0] || 'The lapidary');
  const given = event.from.map(gem => `<b>${gemTitle(gem)}</b>`).join(', ');
  game.log(`${trader} takes ${given} and gives you <b style="color:#ffd27a">${gemTitle(event.to)}</b>.`, 'loot');
}

const gemTitle = gem => `${game.esc(gem.name)} ${GEM_GRADES[(gem.g || 1) - 1]}`;

function reroll(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('anvil', { gain: 1, rate: 1.15 });
  game.ui.rerollResult?.(event);
  game.log(`Oswin rerolls <b>${game.esc(event.name)}</b>: quality ${event.from}% → ${event.to}%.`, 'loot');
}

function salvage(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('anvil', { gain: 0.9, rate: 0.85 });
  game.ui.salvageResult?.(event);
  const stones = event.gstone
    ? `, <b style="color:#f2c84a">+${event.gstone} Golden Stone${plural(event.gstone)}</b>`
    : '';
  const scrap = `<b>+${event.scrap} Iron Scrap</b>`;
  game.log(`Oswin breaks down ${event.n} item${plural(event.n)}: ${scrap}${stones}.`, 'loot');
}

function forge(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui(event.ok ? 'anvil' : 'crack', { gain: 1 });
  game.ui.forgeResult?.(event);
  if (event.ok) {
    game.log(`The forge holds: <b>${game.esc(event.name)}</b>.`, 'loot');
    return;
  }
  const levelLost = event.up < event.from ? `; it fell back to <b>+${event.up}</b>` : '';
  game.log(`The forging failed${levelLost}.`, 'sys');
}

function changeLook(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('magic', { gain: 0.8, rate: 1.2 });
  game.ui.lookDone?.(event);
  game.log(`<b>${game.esc(event.to)}</b> takes the look of ${game.esc(event.lost)} (${event.cost} gold).`, 'loot');
}

function buyStashTab(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('coins');
  const price = event.cost.toLocaleString('en-US');
  game.log(`Your stash has a new tab (tab ${event.n}) for <b class="gold">${price} gold</b>.`, 'loot');
}
