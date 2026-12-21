// The gem trader's window: three gems for one (Sim.gemOp 'trade', shared/gems.js tradeGems). Three slots filled from the
// bag (click one for the picker, or drag a gem onto it; click a filled one to take the gem out), what you will get, and
// the Trade button. The gem that came back shows until the next pick.
import { GEMS, GRADES, gemGradeName, gemId, gemLive, gemWhere, liveGems } from '../../../shared/gems.js';
import { itemName } from '../../../shared/items.js';
import { clickMenu, openMenu } from './click-menu.js';
import { esc } from './dom.js';
import { gemButtonHtml, gemsInBag } from './gem-menus.js';
import { art } from './item-cells.js';
import { render } from './redraw.js';
import { send, uiState } from './ui-state.js';
import { goldLine } from './vendor.js';

const NO_PICKS = [null, null, null];

export const gemTrade = { pick: [...NO_PICKS], last: null }; // the picked gems' uids, and the gem that came back

export function renderTrader(page, me) {
  const bag = me.inv || [];
  const gems = gemTrade.pick.map(uid => (uid && bag.find(item => item?.uid === uid)) || null);
  gemTrade.pick = gems.map(gem => gem?.uid || null);
  const isFull = gems.every(Boolean);
  const pickedKinds = new Set(gems.filter(Boolean).map(gemId));
  const kinds = liveGems().filter(id => !pickedKinds.has(id));
  page.innerHTML = `<div class="sh-main trader"><div class="sh-left">
      <div class="sh-top"><h3>Three gems for one</h3><span>Any three skill gems from your bag, of any kind or grade, the set-aside ones too. You get one gem back: a kind in play chosen at random, never one of the three, at the lowest of their grades.</span></div>
      <div class="tr-row">${gems.map(slotHtml).join('<i class="tr-plus">+</i>')}<i class="tr-arrow">→</i>${resultHtml(
    gems,
    isFull,
    kinds,
  )}</div>
      <button class="tr-go"${isFull ? '' : ' disabled'}>${isFull ? 'Trade the three' : 'Choose three gems'}</button>
      <p class="sh-fine">${noteHtml(isFull, kinds)}</p>
    </div></div>${goldLine(me)}`;
  bindSlots(page);
  if (isFull) page.querySelector('.tr-go').onclick = () => trade(gems.map(gem => bag.indexOf(gem)));
}

function slotHtml(gem, place) {
  const attributes = `data-k="${place}" data-drop="trade${place}"`;
  if (!gem) {
    return `<div class="tr-slot" ${attributes} title="Click to choose a gem from your bag"><i class="tr-q">${
      place + 1
    }</i><span>Click to choose a gem, or drag one here</span></div>`;
  }
  const id = gemId(gem);
  const name = `<b style="color:${GEMS[id].col}">${esc(itemName(gem))} ${gemGradeName(gem)}</b>`;
  const setAside = gemLive(id) ? '' : '<small>set aside</small>';
  return `<div class="tr-slot full" ${attributes} title="Click to take it out">${art(gem)}${name}${setAside}</div>`;
}

// what you will get, what you just got, or nothing yet
function resultHtml(gems, isFull, kinds) {
  const { last } = gemTrade;
  if (isFull) {
    const grade = Math.min(...gems.map(gem => gem.g || 1));
    return `<div class="tr-out ready"><img src="/img/items/socket2.png" alt="" draggable="false"><b>A gem of grade ${
      GRADES[grade - 1]
    }</b><small>one of ${kinds.length} kinds, at random</small></div>`;
  }
  if (!last) return '<div class="tr-out"><i class="tr-q">?</i><span>Your new gem</span></div>';
  const color = GEMS[gemId(last)]?.col || '#f0e2bc';
  const name = `${esc(last.name)} ${GRADES[(last.g || 1) - 1]}`;
  return `<div class="tr-out got"><img src="/img/items/${last.base}.png" alt="" draggable="false"><b style="color:${color}">${name}</b><small>yours now, in your bag</small></div>`;
}

function noteHtml(isFull, kinds) {
  if (!isFull) {
    return 'The gems you hand in are gone for good. A set-aside gem does nothing in a skill, so those are the ones to trade.';
  }
  const names = kinds.map(id => `<b style="color:${GEMS[id].col}">${GEMS[id].name}</b>`);
  return `It could be ${names.join(', ')}. The three are gone for good.`;
}

function bindSlots(page) {
  for (const slot of page.querySelectorAll('.tr-slot')) {
    const place = +slot.dataset.k;
    slot.onclick = event => {
      if (!gemTrade.pick[place]) {
        traderPicker(place, event);
        return;
      }
      gemTrade.pick[place] = null;
      render();
    };
  }
}

function trade(places) {
  gemTrade.pick = [...NO_PICKS];
  send({ t: 'gem', op: 'trade', v: uiState.vendor.id, i: places });
}

function traderPicker(place, event) {
  const gems = gemsInBag(uiState.me || {}).filter(({ item }) => !gemTrade.pick.includes(item.uid));
  const buttons = gems.map(({ item, index }) => {
    const id = gemId(item);
    return gemButtonHtml(item, index, gemLive(id) ? gemWhere(id) : 'Set aside: it does nothing in a skill');
  });
  const choose = uid => {
    gemTrade.pick[place] = uid;
    gemTrade.last = null;
    render();
  };
  const actions = Object.fromEntries(gems.map(({ item, index }) => [index, () => choose(item.uid)]));
  const list = buttons.join('') || '<button disabled>No gems left in your bag</button>';
  clickMenu.classList.add('gems');
  openMenu(`<div class="imhead">A gem for the trade</div>${list}`, actions, event);
}

export function tradeResult(result) {
  gemTrade.last = result.to;
  gemTrade.pick = [...NO_PICKS];
  render();
}
