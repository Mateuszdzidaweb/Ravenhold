// Your party, your friends and private messages: what the server tells of them, the party's frames at the top left, and
// the bar of a player you clicked.
import { chatUI, log } from '../../ui/chat.js';
import { createPartyUI, createPlayerBar } from '../../ui/social.js';
import { addPing } from '../pings.js';
import { announceSocialChange, getChannels } from './channels.js';

const MOST_NEARBY = 8; // players in the Social window's Invite list

let game; // src/main.js's shared state
let partyFrames;
let playerBar;
let party = null;
let friends = null;
let lastWhisperer = null; // { id, name }

export const socialMessages = {
  party: updateParty,
  pinvite: message => showInvitation(message),
  pnote: showPartyNote,
  pchat: showPartyChat,
  ping: showPing,
  friends: updateFriends,
  freq: message => showInvitation(message, 'friend'),
  fnote: showPartyNote,
  whisper: showWhisper,
  wnote: ({ msg }) => game.notice(msg),
};

export function initSocial(sharedState) {
  game = sharedState;
  const send = message => game.net?.send(message);
  partyFrames = createPartyUI({ send, viewOf: id => game.ents.get(id), myId: () => game.myId });
  playerBar = createPlayerBar({
    send,
    message: player => chatUI.openTo(player),
    viewOf: viewInYourZone,
    getSocial: () => ({ party, myId: game.myId, friends }),
  });
}

export function getParty() {
  return party;
}

// Whoever last sent you a private message: /r answers them.
export function getLastWhisperer() {
  return lastWhisperer;
}

// For the Social window.
export function getSocialState() {
  const { current, open, capacity } = getChannels();
  const nearby = nearbyPlayers();
  return { myCh: current, chList: open, chCap: capacity, party, myId: game.myId, nearby, friends };
}

export function showPlayerBar(id) {
  playerBar.show(id);
}

// Every frame: the health bars.
export function updateSocialBars() {
  partyFrames.tick();
  playerBar.tick();
}

// Accept or Decline, for a party (no `kind`), a 'friend' or a 'trade'.
export function showInvitation(invitation, kind) {
  partyFrames.invite(invitation, kind);
  game.snd.ui('click', { gain: 0.6, rate: 1.2 });
}

function updateParty(message) {
  party = message.p;
  partyFrames.update(party);
  announceSocialChange();
}

function updateFriends({ list }) {
  friends = list;
  announceSocialChange();
}

function showPartyNote({ msg }) {
  log(game.esc(msg), 'sys party');
  game.notice(msg);
}

function showPartyChat({ id, from, text }) {
  const isMine = id === game.myId;
  log(`<b class="${isMine ? 'me' : ''}">[Party] ${game.esc(from)}:</b> ${game.esc(text)}`, 'chat pchat');
  if (!isMine) game.snd.ui('click', { gain: 0.35, rate: 1.6 });
}

// Your own was drawn when you made it (src/game/input/map-ping.js).
function showPing({ id, x, z, name }) {
  if (id === game.myId) return;
  addPing(x, z, game.myZone, name, false);
  game.snd.ui('click', { gain: 0.5, rate: 2.2 });
}

// A private message to you, or the copy of one you sent.
function showWhisper({ dir, id, name, text }) {
  const isToYou = dir === 'in';
  if (isToYou) {
    lastWhisperer = { id, name };
    game.snd.ui('click', { gain: 0.5, rate: 1.9 });
  }
  const label = `[${isToYou ? 'From' : 'To'} ${game.esc(name)}]`;
  log(`<b class="wh">${label}</b> ${game.esc(text)}`, 'chat whisper');
}

function viewInYourZone(id) {
  const view = game.ents.get(id);
  return view && view.zone === game.myZone ? view : null;
}

// The players near you who aren't in your party, nearest first.
function nearbyPlayers() {
  const you = game.ents.get(game.myId);
  if (!you) return [];
  const partyIds = new Set((party?.members || []).map(member => member.id));
  const nearby = [];
  for (const { d: player, x, z, zone } of game.ents.values()) {
    const isStranger = player.k === 'player' && player.id !== game.myId && !partyIds.has(player.id);
    if (!isStranger || player.f || zone !== you.zone) continue;
    nearby.push({ id: player.id, n: player.n, lv: player.lv, cls: player.cls, d: Math.hypot(x - you.x, z - you.z) });
  }
  return nearby.sort((one, other) => one.d - other.d).slice(0, MOST_NEARBY);
}
