// The market board (server/market.js) and the leaderboard.
import { log } from '../../ui/chat.js';

export function boardMessages(game) {
  return {
    ranks: message => game.ui.setRanking(message),
    market: message => game.ui.setMarket(message),
    mnote: message => showMarketNote(game, message),
  };
}

function showMarketNote(game, { msg, bad: isRefusal, buy: hasBought, sold: hasSold }) {
  game.notice(msg);
  log(game.esc(msg), isRefusal ? 'sys' : 'loot');
  if (hasBought || hasSold) game.snd.ui('coins', { gain: 0.7, rate: hasSold ? 1.4 : 1.2 });
  else if (isRefusal) game.snd.ui('deny', { gain: 0.6 });
}
