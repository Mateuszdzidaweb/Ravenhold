// The bounty board's contracts (shared/bounty.js).
import { game, withSubtitle } from './shared.js';

export const bountyEvents = {
  bountytake: takeContract,
  bountyprog: progressContract,
  bountydone: fulfilContract,
  bountyclaim: claimContract,
  bountydrop: dropContract,
  bountynew: newContracts,
};

function takeContract(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('page');
  game.log(`Contract taken: <b>${game.esc(event.title)}</b> · ${game.esc(event.text)}`, 'quest');
}

function progressContract(event, entity, isMine) {
  if (isMine) game.log(`${game.esc(event.title)}: ${event.n}/${event.goal}`, 'quest');
}

function fulfilContract(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('quest', { gain: 0.7 });
  game.toast(withSubtitle('Contract fulfilled', `${game.esc(event.title)} · claim it at the Bounty Board`));
}

function claimContract(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('quest', { gain: 0.6 });
  game.log(`Contract paid: <b>${game.esc(event.title)}</b>`, 'quest');
}

function dropContract(event, entity, isMine) {
  if (isMine) game.log(`Contract dropped: ${game.esc(event.title)}`, 'quest');
}

function newContracts(event, entity, isMine) {
  if (!isMine) return;
  game.snd.ui('page');
  game.toast(withSubtitle('Dawn', 'New contracts on the Bounty Board'));
}
