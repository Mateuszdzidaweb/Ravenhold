// Sabine the Glamourer's window: the item whose look you keep (it is destroyed) and the item that takes that look.
// Drag items from the bag onto her slots, or right-click them (the first fills "Look to keep", the next "Item to
// change"); a worn item can take a look too. Hovering the result shows the changed item's tooltip. The result is
// shown before you pay, and the button asks twice. The server decides
// (shared/sim/looks.js); this window only shows the rules from shared/looks.js.
import { RARITY, SLOTS, isGear, itemName } from '../../shared/items.js';
import { lookProblem, lookTransferCost, takeLook } from '../../shared/looks.js';
import { itemPictureUrl } from '../../shared/item-icons.js';

const CONFIRM_TIME = 4000;   // ms the "click again" button waits
const ANSWER_TIME = 3000;   // ms to wait for the server before saying it did not answer
const NO_ANSWER = 'The server did not answer. If it was started before Sabine came to town, restart it.';

// `send` talks to the server; `tip` shows an item's tooltip ({ show(item, event), move(event), hide() }).
export function createGlamourDesk({ send, tip }) {
  const chosen = { source: null, target: null };   // item uids
  let confirmUntil = 0;
  let confirmTimer = null;
  let result = null;   // the last change, to show once
  let lastPlayer = null;
  let note = null;   // a problem to show until the next change
  let answerTimer = null;
  let isWaiting = false;

  // Right-click: fills the next empty place; an item already placed is taken out again.
  function pick(item) {
    if (!isGear(item)) return false;
    if (chosen.source === item.uid) return clearPlace('source');
    if (chosen.target === item.uid) return clearPlace('target');
    return place(chosen.source ? 'target' : 'source', item);
  }

  // Dragged onto a slot (`name`: 'source' or 'target'). An item can only be in one of them.
  function place(name, item) {
    if (!isGear(item)) return false;
    result = null;
    note = null;
    resetConfirm();
    const where = findItem(lastPlayer, item.uid);
    if (name === 'source' && where?.place.c !== 'inv') {
      note = 'The item whose look you keep must be in your bag. Take it off first.';
      return true;
    }
    const other = name === 'source' ? 'target' : 'source';
    if (chosen[other] === item.uid) chosen[other] = null;
    chosen[name] = item.uid;
    return true;
  }

  function clearPlace(name) {
    chosen[name] = null;
    note = null;
    resetConfirm();
    return true;
  }

  // The server answered (the change, or why not): stop waiting.
  function answered() {
    isWaiting = false;
    clearTimeout(answerTimer);
  }

  function render(body, player = lastPlayer) {
    lastPlayer = player;
    const source = findItem(player, chosen.source);
    const target = findItem(player, chosen.target);
    if (!source || source.place.c !== 'inv') chosen.source = null;
    if (!target) chosen.target = null;
    const preview = previewOf(source?.item, target?.item);
    body.innerHTML = layoutHtml(player, source?.item, target?.item, preview);
    bindSlots(body, { source: source?.item, target: target?.item, result: preview });
    bindButton(body, source, target);
  }

  function showDone(event) {
    answered();
    chosen.source = null;
    chosen.target = null;
    result = event;
    note = null;
    resetConfirm();
  }

  function bindSlots(body, items) {
    for (const [name, item] of Object.entries(items)) {
      const slot = body.querySelector(`[data-place="${name}"]`);
      if (!item) continue;
      slot.addEventListener('pointerenter', event => tip.show(item, event));
      slot.addEventListener('pointermove', event => tip.move(event));
      slot.addEventListener('pointerleave', () => tip.hide());
      if (name === 'result') continue;
      slot.addEventListener('click', () => {
        tip.hide();
        clearPlace(name);
        render(body);
      });
    }
  }

  function bindButton(body, source, target) {
    const button = body.querySelector('.gl-go');
    if (!button) return;
    button.addEventListener('click', () => {
      if (Date.now() > confirmUntil) {
        confirmUntil = Date.now() + CONFIRM_TIME;
        clearTimeout(confirmTimer);
        confirmTimer = setTimeout(() => {
          resetConfirm();
          if (body.isConnected) render(body);
        }, CONFIRM_TIME);
        render(body);
        return;
      }
      resetConfirm();
      waitForAnswer(body);
      send({
        t: 'look', from: source.place.i, fromUid: source.item.uid, to: target.place, toUid: target.item.uid,
      });
    });
  }

  function waitForAnswer(body) {
    isWaiting = true;
    note = null;
    clearTimeout(answerTimer);
    answerTimer = setTimeout(() => {
      if (!isWaiting) return;
      isWaiting = false;
      note = NO_ANSWER;
      if (body.isConnected) render(body);
    }, ANSWER_TIME);
    render(body);
  }

  function resetConfirm() {
    confirmUntil = 0;
    clearTimeout(confirmTimer);
  }

  function layoutHtml(player, source, target, preview) {
    const problem = note || (source && target ? lookProblem(source, target, isGear) : null);
    const cost = target ? lookTransferCost(target) : 0;
    const canAfford = (player?.gold || 0) >= cost;
    const isReady = source && target && !problem && canAfford;
    const isConfirming = isReady && Date.now() <= confirmUntil;
    return `
      <p class="gl-intro">Keep the look of one item and give it to another of the same kind. The second keeps all its
        own stats. Drag items from your bag onto the slots, or right-click them.</p>
      ${result ? `<div class="gl-done">${esc(result.to)} now wears the look of ${esc(result.lost)}.</div>` : ''}
      <div class="gl-row">
        ${slotHtml('source', 'Look to keep', source, player, 'This item is destroyed')}
        <i class="gl-arrow">→</i>
        ${slotHtml('target', 'Item to change', target, player, 'Keeps its own stats')}
        <i class="gl-arrow">=</i>
        ${slotHtml('result', 'Result', preview, player, preview ? 'The new picture and look' : '')}
      </div>
      ${source ? `<div class="gl-warn"><b>${esc(itemName(source))}</b> will be destroyed.
        This cannot be undone.</div>` : ''}
      ${problem ? `<div class="gl-problem">${esc(problem)}</div>` : ''}
      ${target && !problem ? `<div class="gl-cost${canAfford ? '' : ' short'}">Cost: <b>${cost}</b> gold
        (you have ${(player?.gold || 0).toLocaleString('en-US')})</div>` : ''}
      <button class="gl-go${isConfirming ? ' confirm' : ''}"${isReady && !isWaiting ? '' : ' disabled'}>
        ${buttonText(source, isConfirming)}</button>`;
  }

  function buttonText(source, isConfirming) {
    if (isWaiting) return 'Sabine is at work…';
    if (isConfirming) return `Click again to destroy ${esc(itemName(source))}`;
    return 'Transfer the look';
  }

  return { pick, place, render, showDone, answered };
}

// The item that changes, as it will look: its own stats with the kept look.
function previewOf(source, target) {
  if (!source || !target || lookProblem(source, target, isGear)) return null;
  return { ...target, look: takeLook(source) };
}

function slotHtml(name, title, item, player, note) {
  const picture = item ? `<img src="${itemPictureUrl(item, player?.cls)}" alt="" draggable="false">` : '';
  const label = item
    ? `<b style="color:${RARITY[item.rarity].color}">${esc(itemName(item))}</b>`
    : `<span class="gl-empty">${name === 'result' ? 'Place both items' : 'Right-click an item in your bag'}</span>`;
  return `<div class="gl-place gl-${name}">
      <h4>${title}</h4>
      <div class="gl-slot${item ? ' full' : ''}" data-place="${name}"${dropAttribute(name)}>${picture}</div>
      ${label}${item && note ? `<small>${note}</small>` : ''}
    </div>`;
}

// The two slots that take items say so to the bag's drag and drop (game-ui.js startDrag); the result does not.
function dropAttribute(name) {
  return name === 'result' ? '' : ` data-drop="look-${name}"`;
}

// Where an item is now: the bag, or worn.
function findItem(player, uid) {
  if (!player || !uid) return null;
  const index = (player.inv || []).findIndex(item => item?.uid === uid);
  if (index >= 0) return { item: player.inv[index], place: { c: 'inv', i: index } };
  const slot = SLOTS.find(name => player.equip?.[name]?.uid === uid);
  return slot ? { item: player.equip[slot], place: { c: 'eq', i: slot } } : null;
}

function esc(text) {
  return String(text).replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`);
}
