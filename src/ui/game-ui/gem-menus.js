// Gem sockets and skill gems (shared/gems.js): two round sockets under a learned skill, locked (a Gem Socket I / II from
// the bag opens the next one), empty (click: pick a gem from the bag) or holding a gem (click: take it out). Also the
// menus of a gem, a socket and a skill book in the bag.
import { bookChance, bookSkill } from '../../../shared/books.js';
import {
  FAM_MANY,
  GEMS,
  GRADES,
  SOCKETS,
  gemDescFor,
  gemFam,
  gemFits,
  gemGradeName,
  gemId,
  gemLive,
  isGem,
} from '../../../shared/gems.js';
import { itemName } from '../../../shared/items.js';
import { ACTIVE, CLASSES, M_RANK, P_RANK, rankName } from '../../../shared/skills.js';
import { bindDropButton, clickMenu, closeMenu, dropButtonHtml, openMenu } from './click-menu.js';
import { esc } from './dom.js';
import { BOOK_COLOR, GLYPHS, glyph } from './icons.js';
import { bindItemTip, hideTip } from './tips.js';
import { send, uiState } from './ui-state.js';
import { toggle } from './windows.js';

const SOCKETS_PER_SKILL = 2;

const socketIndex = (me, place) => (me.inv || []).findIndex(item => item?.base === 'socket' + (place + 1));

// one of a skill's sockets as it is now
function socketState(skill, place, me) {
  const openCount = me.sockets?.[skill] | 0;
  const isOpen = place < openCount;
  const isNext = place === openCount;
  return {
    isOpen,
    isNext,
    canOpen: isNext && socketIndex(me, place) >= 0,
    gem: isOpen ? me.gems?.[skill]?.[place] : null,
  };
}

function socketTitle({ isOpen, isNext, canOpen, gem }, place) {
  if (gem) return gemLive(gemId(gem)) ? '' : 'Set aside for now: it does nothing. Click to take it out';
  if (isOpen) return 'Empty socket: click to set a gem';
  if (!isNext) return 'Needs the first socket';
  if (canOpen) return `Open with a Gem Socket ${GRADES[place]} from your bag`;
  return `Needs a Gem Socket ${GRADES[place]}${place ? ' (found on bosses and guardians)' : ''}`;
}

function socketClass({ isOpen, canOpen, gem }) {
  if (!isOpen) return canOpen ? 'locked can' : 'locked';
  if (!gem) return 'empty';
  return gemLive(gemId(gem)) ? 'full' : 'full off';
}

function socketHtml(skill, place, me) {
  const socket = socketState(skill, place, me);
  const { isOpen, gem } = socket;
  const color = gem ? ` style="--gc:${GEMS[gemId(gem)].col}"` : '';
  const emptyPicture = isOpen ? '+' : glyph(GLYPHS.lock);
  const picture = gem ? `<img src="/img/items/${gem.base}.png" alt=""><i>${gemGradeName(gem)}</i>` : emptyPicture;
  return `<div class="gs-slot ${socketClass(socket)}" data-s="${skill}" data-k="${place}"${color} title="${socketTitle(
    socket,
    place,
  )}">${picture}</div>`;
}

export function gemRow(skill, me) {
  const sockets = Array.from({ length: SOCKETS_PER_SKILL }, (_, place) => socketHtml(skill, place, me));
  return `<div class="gs-row" data-s="${skill}"><span class="gs-lbl">Gems</span>${sockets.join('')}</div>`;
}

export function bindGemSlots(root) {
  for (const element of root.querySelectorAll('.gs-slot')) {
    const skill = element.dataset.s;
    const place = +element.dataset.k;
    const gem = uiState.me?.gems?.[skill]?.[place];
    if (gem) bindItemTip(element, gem, 'socketed', false);
    element.addEventListener('pointerdown', event => event.stopPropagation());
    element.addEventListener('click', event => {
      event.stopPropagation();
      hideTip();
      closeMenu();
      pressSocket(skill, place, event);
    });
  }
}

function pressSocket(skill, place, event) {
  const me = uiState.me || {};
  const { isOpen, canOpen, gem } = socketState(skill, place, me);
  if (gem) send({ t: 'gem', op: 'unset', s: skill, k: place });
  else if (isOpen) gemPicker(skill, place, event);
  else if (canOpen) send({ t: 'gem', op: 'socket', s: skill, i: socketIndex(me, place) });
}

// Whether a gem can go into a skill. Transform gems have more rules: where they work, one of most families a skill, and
// one gem that shapes the shot.
function canSetGem(gem, skill) {
  const id = gemId(gem);
  const { skills, el: element, mods } = GEMS[id];
  const { kind, el: skillElement } = ACTIVE[skill];
  const held = (uiState.me?.gems?.[skill] || []).filter(Boolean);
  if (!gemLive(id) || held.some(other => other.base === gem.base)) return false;
  if (skills && !skills[skill]) return false;
  if (element && element !== skillElement) return false;
  if (!gemFits(id, kind, skillElement, skill)) return false;
  const family = gemFam(gem);
  const isLimited = family && !FAM_MANY.has(family);
  if (isLimited && held.some(other => gemFam(other) === family)) return false;
  return !mods(1).shape || !held.some(other => GEMS[gemId(other)].mods(1).shape);
}

// a gem as a button in a menu, with a line about it
export const gemButtonHtml = (gem, action, text) =>
  `<button data-a="${action}" class="gp"><img src="/img/items/${gem.base}.png" alt=""><span><b style="color:${
    GEMS[gemId(gem)].col
  }">${esc(itemName(gem))} ${gemGradeName(gem)}</b><small>${esc(text)}</small></span></button>`;

// the gems in the bag, with their place in it
export const gemsInBag = me => (me.inv || []).map((item, index) => ({ item, index })).filter(({ item }) => isGem(item));

// only the gems that can go in are listed
function gemPicker(skill, place, event) {
  const { name } = ACTIVE[skill];
  const gems = gemsInBag(uiState.me || {});
  const fitting = gems.filter(({ item }) => canSetGem(item, skill));
  const buttons = fitting.map(({ item, index }) => gemButtonHtml(item, index, gemDescFor(item, ACTIVE[skill], skill)));
  const count = gems.length === 1 ? 'gem fits' : gems.length + ' gems fit';
  const nothing = gems.length ? `None of your ${count} ${esc(name)}` : 'No gems in your bag';
  const actions = Object.fromEntries(
    fitting.map(({ index }) => [index, () => send({ t: 'gem', op: 'set', s: skill, i: index, k: place })]),
  );
  const list = buttons.join('') || `<button disabled>${nothing}</button>`;
  clickMenu.classList.add('gems');
  openMenu(`<div class="imhead">Set a gem into ${esc(name)}</div>${list}`, actions, event);
}

// what a skill book (shared/books.js) does for you now
export function bookText(skillId) {
  const { cls, name } = ACTIVE[skillId];
  const me = uiState.me;
  if (me && me.cls !== cls) return `For ${CLASSES[cls].name}s.`;
  const rank = me?.skills?.[skillId] || 0;
  if (!rank) return `You don't know ${name} yet. At M1 or above, reading this has a chance to raise it a step.`;
  if (rank >= P_RANK) return `${name} is perfect: there is nothing left to learn.`;
  if (rank < M_RANK) {
    return `${name} is at rank ${rank}. Reach M1 with skill points first; then each book has a chance to raise it a step.`;
  }
  const chance = `a ${bookChance(rank)}% chance to raise it to ${rankName(rank + 1)}`;
  return `${name} is at ${rankName(rank)}: ${chance}. The book is used up either way.`;
}

const countText = item => (item.qty > 1 ? ` ×${item.qty}` : '');

export function bookMenu(item, event, from) {
  const skill = bookSkill(item);
  const rank = uiState.me?.skills?.[skill] || 0;
  const canRead = uiState.me?.cls === ACTIVE[skill].cls && rank >= M_RANK && rank < P_RANK;
  let label = 'Needs the skill at M1';
  if (canRead) label = `Read it (${bookChance(rank)}% to reach ${rankName(rank + 1)})`;
  else if (rank >= P_RANK) label = 'Already perfect';
  const title = `<div class="imhead" style="color:${BOOK_COLOR}">${esc(item.name)}${countText(item)}</div>`;
  const read = `<button data-a="read"${canRead ? '' : ' disabled'}>${glyph(GLYPHS.star)}${label}</button>`;
  openMenu(title + read + dropButtonHtml(), { read: () => send({ t: 'book', s: skill }) }, event);
  bindDropButton(item, from);
}

export function gemMenu(item, event, from) {
  const kind = isGem(item) ? GEMS[gemId(item)] : SOCKETS[item.base];
  const detail = isGem(item) ? ` · Grade ${gemGradeName(item)}` : countText(item);
  const title = `<div class="imhead" style="color:${kind?.col}">${esc(itemName(item))}${detail}</div>`;
  const open = `<button data-a="skills">${glyph(GLYPHS.gem)}Open Skills</button>`;
  openMenu(title + open + dropButtonHtml(), { skills: () => toggle('skills') }, event);
  bindDropButton(item, from);
}
