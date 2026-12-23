// What a quest asks and pays, in the talk box and in the other themes' journal; and what both journals need for it.
import { itemIconUrl } from '../../../shared/item-icons.js';
import { QUESTS, questMats, questRewardItem } from '../../../shared/quests.js';
import { lastingRewards, objective } from '../../../tools/quest-text.mjs';
import { esc } from '../game-ui/dom.js';

export const formatNumber = number => number.toLocaleString('en-GB');

export function objectivesHtml(id) {
  return `<ul class="qo-list">${QUESTS[id].steps.map(step => `<li>${esc(objective(step))}</li>`).join('')}</ul>`;
}

// `drawIcon(base)`: a drawn icon as HTML, for an item without a picture file.
export function rewardHtml(id, player, drawIcon) {
  const { reward } = QUESTS[id];
  const lasting = lastingRewards(reward).map(bonus => `<span class="qr-lasting"><i></i>${esc(bonus)}</span>`);
  const materials = getMaterials(player, id).map(({ text }) => text);
  return `<div class="qr"><div class="qr-head">Rewards</div><div class="qr-main">
    ${reward.gold ? `<span class="qr-gold"><i></i>${formatNumber(reward.gold)} gold</span>` : ''}
    <span class="qr-xp"><i></i>${formatNumber(reward.xp)} experience</span>
    ${lasting.join('')}
    ${materials.length ? `<span class="qr-mats">${materials.join(', ')}</span>` : ''}
    </div><div class="qr-items">${rewardItemsHtml(id, player, { drawIcon, describe: describeItem })}</div></div>`;
}

function describeItem(item) {
  if (item.slot === 'potion') return { name: `${item.name} ×${item.qty}`, note: 'Potion' };
  if (item.slot === 'stone') return { name: `${item.name} ×${item.qty}`, note: 'Crafting stone' };
  return { name: item.name, note: `Item level ${item.lvl}` };
}

// The very items you will get; hovering one shows its stats (reward-tips.js reads data-rq and data-ri).
// `describe(item)`: the { name, note } on its card.
export function rewardItemsHtml(id, player, { drawIcon, describe, className = '' }) {
  const cards = QUESTS[id].reward.items.map((reward, index) => {
    const item = questRewardItem(player, id, index);
    const { name, note } = describe(item);
    const rarity = `r${item.rarity}`;
    return `<div class="qr-item ${className} ${rarity}" data-rq="${id}" data-ri="${index}">
      <span class="qr-pic">${getPicture(item, player, drawIcon)}</span>
      <span><b class="rar ${rarity}">${esc(name)}</b><small>${note}</small></span></div>`;
  });
  return cards.join('');
}

function getPicture(item, player, drawIcon) {
  const url = getPictureUrl(item, player);
  return url ? `<img src="${url}" alt="">` : drawIcon(item.base);
}

// Null for an item without a picture file, such as a potion.
function getPictureUrl(item, player) {
  if (item.slot === 'potion') return null;
  if (item.slot === 'stone') return `/img/items/${item.base}stone.png`;
  return itemIconUrl(item.base, item.lvl, item.rarity, player.cls, item);
}

// Less what the quest's steps have already handed over: [{ kind, text: '40 Iron Scrap' }].
export function getMaterials(player, id) {
  const { scrap, gstone } = questMats(player, id) ?? {};
  const materials = [];
  if (scrap) materials.push({ kind: 'scrap', text: `${scrap} Iron Scrap` });
  if (gstone) materials.push({ kind: 'gstone', text: `${gstone} Golden Stone${gstone > 1 ? 's' : ''}` });
  return materials;
}
