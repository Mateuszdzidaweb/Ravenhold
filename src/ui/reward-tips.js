// Hovering a quest's reward, in the talk box or the journal, shows that exact item's stats as the inventory would.
import { questRewardItem } from '../../shared/quests.js';

const REWARD = '.qr-item[data-rq]'; // data-rq: the quest; data-ri: which of its rewards

export function initRewardTips(game) {
  document.addEventListener('pointerover', event => {
    const card = rewardAt(event);
    if (!card || card.contains(event.relatedTarget)) return;
    const item = questRewardItem(game.meQ(), card.dataset.rq, Number(card.dataset.ri));
    game.ui.showItemTip(item, event, 'reward');
  });
  document.addEventListener('pointermove', event => {
    if (rewardAt(event)) game.ui.placeTip(event);
  });
  document.addEventListener('pointerout', event => {
    const card = rewardAt(event);
    if (card && !card.contains(event.relatedTarget)) game.ui.hideTip();
  });
}

function rewardAt(event) {
  return event.target.closest?.(REWARD);
}
