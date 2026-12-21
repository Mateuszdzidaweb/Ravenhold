// Handing arms over for the quest "An Empty Armoury" (shared/armoury.js): how much of each type is in, and the pieces
// in your bag that count. It sits inside the conversation window (openDialog in src/main.js). Normal pieces start
// out chosen and Rare ones do not; a click changes that. The server takes only what is chosen and still missing.
import {
  ARMS,
  WANTED_PER_TYPE,
  armsHanded,
  armsToHand,
  armsTypeOf,
  groupHanded,
  isArmouryOpen,
  isWantedForArmoury,
} from '../../shared/armoury.js';
import { itemIconUrl, itemPictureUrl } from '../../shared/item-icons.js';

const GROUPS = [
  ['weapons', 'Weapons'],
  ['armour', 'Armour'],
];

const CHECK_MARK = '✓';

export function armsProgressText(player) {
  return GROUPS.map(([group, title]) => `${title} ${groupHanded(player, group)}/${groupGoal(group)}`).join(' · ');
}

// `getPlayer` gives your character as the server last sent it; `onComplete` runs when the last piece is in.
export function createArmsDesk({ getPlayer, send, tip, onComplete }) {
  const choices = new Map(); // item uid -> whether you chose it, for the pieces you clicked
  const element = document.createElement('div');
  element.className = 'arms';
  let carriesPieces = false;

  const wantedPieces = () => (getPlayer().inv || []).filter(item => isWantedForArmoury(getPlayer(), item));
  const isChosen = item => choices.get(item.uid) ?? item.rarity === 0;
  const chosenPieces = () =>
    armsToHand(
      getPlayer(),
      wantedPieces()
        .filter(isChosen)
        .map(item => item.uid),
    );
  const isShown = () => element.closest('#dialog.open') !== null;

  function render() {
    const player = getPlayer();
    const pieces = wantedPieces();
    const chosen = chosenPieces();
    const scrolledTo = element.querySelector('.arms-scroll')?.scrollTop || 0;
    tip.hide();
    element.innerHTML = `<div class="arms-scroll">
      ${GROUPS.map(([group, title]) => groupHtml(player, group, title)).join('')}
      ${bagHtml(player, pieces, chosen)}
    </div>${pieces.length > 0 ? buttonsHtml(chosen.length) : ''}`;
    element.querySelector('.arms-scroll').scrollTop = scrolledTo;
  }

  // When the type has no room for one more, the piece takes the place of another one of its type.
  function toggle(item) {
    const chosen = chosenPieces();
    const wasChosen = chosen.includes(item);
    choices.set(item.uid, !wasChosen);
    if (!wasChosen && !chosenPieces().includes(item)) {
      const other = chosen.find(piece => armsTypeOf(piece) === armsTypeOf(item));
      if (other) choices.set(other.uid, false);
    }
    render();
  }

  function chooseAll() {
    for (const item of wantedPieces()) {
      if (item.rarity < 2) choices.set(item.uid, true);
    }
    render();
  }

  function handOver() {
    const uids = chosenPieces().map(item => item.uid);
    if (uids.length > 0) send({ t: 'arms', uids });
  }

  const pieceAt = target => {
    const cell = target.closest?.('[data-uid]');
    return cell && wantedPieces().find(item => item.uid === cell.dataset.uid);
  };
  element.addEventListener('click', event => {
    const piece = pieceAt(event.target);
    if (piece) {
      toggle(piece);
    } else if (event.target.closest('.arms-all')) {
      chooseAll();
    } else if (event.target.closest('.arms-give')) handOver();
  });
  element.addEventListener('pointerover', event => {
    const piece = pieceAt(event.target);
    if (piece) tip.show(piece, event);
  });
  element.addEventListener('pointermove', event => pieceAt(event.target) && tip.move(event));
  element.addEventListener('pointerout', event => event.target.closest('[data-uid]') && tip.hide());

  return {
    open() {
      choices.clear();
      render();
      return element;
    },
    // The bag or the quest has changed.
    refresh() {
      carriesPieces = armsToHand(getPlayer()).length > 0;
      if (!isShown()) return;
      if (isArmouryOpen(getPlayer())) render();
      else onComplete();
    },
    carriesPieces: () => carriesPieces,
  };
}

const typesIn = group => ARMS.filter(arms => arms.group === group);
const groupGoal = group => typesIn(group).length * WANTED_PER_TYPE;

function groupHtml(player, group, title) {
  const tiles = typesIn(group)
    .map(arms => typeHtml(player, arms))
    .join('');
  return `<h5 class="arms-title">${title}<b>${groupHanded(player, group)} / ${groupGoal(group)}</b></h5>
    <div class="arms-types">${tiles}</div>`;
}

function typeHtml(player, { type, name }) {
  const handed = armsHanded(player)[type] || 0;
  const isFull = handed >= WANTED_PER_TYPE;
  return `<div class="arms-type${isFull ? ' full' : ''}">
    <img src="${itemIconUrl(type, 1, 0, player.cls)}" alt="">
    <span>${name}</span>
    <b>${isFull ? CHECK_MARK : `${handed} / ${WANTED_PER_TYPE}`}</b>
  </div>`;
}

function bagHtml(player, pieces, chosen) {
  if (pieces.length === 0) {
    return (
      '<p class="arms-none">Nothing in your bag that the armoury still needs. ' +
      'It takes unforged Normal, Rare and Unique pieces. Select Unique pieces individually.</p>'
    );
  }
  const cells = pieces.map(item => pieceHtml(player, item, chosen.includes(item))).join('');
  return `<h5 class="arms-title">In your bag<small>click a piece to give it or keep it</small></h5>
    <div class="arms-cells">${cells}</div>`;
}

function pieceHtml(player, item, isGiven) {
  const icon = itemPictureUrl(item, player.cls);
  return `<button class="arms-cell r${Number(item.rarity)}${isGiven ? ' on' : ''}" data-uid="${escapeHtml(item.uid)}"
    aria-pressed="${isGiven}"><img src="${icon}" alt="${escapeHtml(item.name)}"></button>`;
}

function buttonsHtml(count) {
  const label = count === 0 ? 'Choose what to give' : `Hand over ${count} ${count === 1 ? 'piece' : 'pieces'}`;
  return `<div class="arms-buttons">
    <button class="arms-all">Choose Normal &amp; Rare</button>
    <button class="arms-give"${count === 0 ? ' disabled' : ''}>${label}</button>
  </div>`;
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, character => ESCAPES[character]);
}
