// Channels (server/channels.js): copies of the world. Which one you are in, and the open ones to pick from.
import { log } from '../../ui/chat.js';
import { clearSelection } from '../input/selection.js';
import { syncLoot } from '../loot.js';
import { clearChests } from '../loot/chests.js';
import { removeEveryoneElse } from './entities.js';
import { isInTown } from '../places/where.js';

let game; // src/main.js's shared state
let playersOnline = 0;
let currentChannel = 0; // 0 until the server has said
let openChannels = [];
let channelCapacity = 32; // players
let isSwitching = false;

export const channelMessages = {
  channel: enterChannel,
  chdeny: refuseChannel,
};

export function initChannels(sharedState) {
  game = sharedState;
}

export function getChannels() {
  return { current: currentChannel, open: openChannels, capacity: channelCapacity };
}

export function onlineLabel() {
  return currentChannel ? `channel ${currentChannel} · ${playersOnline}` : String(playersOnline);
}

// The Social window and the channel list redraw when they hear this.
export function announceSocialChange() {
  dispatchEvent(new CustomEvent('rh-channels'));
}

export function updateChannels({ online, ch: channel, chs: channels, cap: capacity }) {
  playersOnline = online;
  if (channel) {
    currentChannel = channel;
    finishSwitching();
  }
  if (channels) {
    openChannels = channels;
    channelCapacity = capacity || channelCapacity;
    announceSocialChange();
  }
}

// The old channel's creatures, players and loot go at once; the new one's come with the next update.
function enterChannel({ n: number }) {
  isSwitching = true;
  currentChannel = number;
  game.loadScreen.show('channel', { title: `Channel ${number}`, town: isInTown() });
  removeEveryoneElse();
  syncLoot([]);
  clearChests();
  clearSelection();
  log(`You are now in <b>channel ${number}</b>.`, 'sys');
  announceSocialChange();
}

function finishSwitching() {
  if (!isSwitching) return;
  isSwitching = false;
  game.loadScreen.hide();
}

function refuseChannel({ msg }) {
  game.notice(msg);
  game.snd.ui('deny');
}
