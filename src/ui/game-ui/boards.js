// The bounty board (shared/bounty.js): the day's contracts to take on the left, yours to claim on the right. And a
// waystone's window (shared/waystones.js): the lit stones to travel to.
import { BOUNTY, contractText } from '../../../shared/bounty.js';
import { WAYSTONES, litWays } from '../../../shared/waystones.js';
import { esc } from './dom.js';
import { icon } from './icons.js';
import { send, uiState } from './ui-state.js';
import { goldLine } from './vendor.js';
import { closeAll } from './windows.js';

export function renderBoard(page, me) {
  const bounty = me.bounty || { posted: [], taken: [], done: 0 };
  const minutes = minutesToDawn(me);
  const isFull = bounty.taken.length >= BOUNTY.take;
  const posted = bounty.posted.map(contract => postedCardHtml(contract, me, isFull)).join('');
  const taken = bounty.taken.map(contract => takenCardHtml(contract, me)).join('');
  page.innerHTML = `<div class="sh-main board"><div class="sh-left">
      <div class="sh-top"><h3>Contracts of the day</h3><span>New contracts at dawn${
        minutes ? ` · in ${minutes} min` : ''
      } · ${bounty.done || 0} fulfilled so far</span></div>
      <div class="bb-cols">
        <div class="bb-col"><h4>Posted</h4>${
          posted || '<p class="bb-none">Nothing left on the board today. Come back at dawn.</p>'
        }</div>
        <div class="bb-col"><h4>Yours · ${bounty.taken.length} / ${BOUNTY.take}</h4>${
    taken || '<p class="bb-none">Take a contract, go out of the gate, and come back for the pay.</p>'
  }</div>
      </div>
      <p class="sh-fine">A contract you have taken stays yours past dawn; the ones you leave are replaced. A hunt's creature is marked on your map until it is dead; if someone else kills it, it comes back. Rewards are paid here.</p>
    </div></div>${goldLine(me)}`;
  for (const button of page.querySelectorAll('[data-op]')) {
    button.onclick = () => send({ t: 'bounty', op: button.dataset.op, id: button.dataset.id });
  }
}

// the server gives the seconds to dawn (me.dawn); `dawnAt` is when it said so
function minutesToDawn(me) {
  const passed = (Date.now() - (me.dawnAt || 0)) / 1000;
  return Math.ceil(Math.max(0, Math.round((me.dawn || 0) - passed)) / 60);
}

function rewardsHtml({ gold, xp, scrap, gstone, gear }, me) {
  const owner = me.cls === 'archer' ? "an archer's" : "a warrior's";
  const chips = [
    `<span class="bb-chip gold">${icon('gold')}${gold} gold</span>`,
    `<span class="bb-chip xp">${xp} xp</span>`,
    scrap && `<span class="bb-chip">${scrap} Iron Scrap</span>`,
    gstone && `<span class="bb-chip gold">${gstone} Golden Stone</span>`,
    gear && `<span class="bb-chip rare">A Rare piece of ${owner} gear</span>`,
  ];
  return chips.filter(Boolean).join('');
}

function cardHtml(contract, me, { where, actions }) {
  return `<div class="bb-card ${contract.t}${contract.done ? ' done' : ''}">
      <div class="bb-head"><b>${esc(contract.title)}</b><small>posted by ${esc(contract.by)}</small></div>
      <div class="bb-task">${esc(contractText(contract))}</div>
      ${where ? `<div class="bb-where">${where}</div>` : ''}
      <div class="bb-rw">${rewardsHtml(contract.rw, me)}</div>
      ${actions}</div>`;
}

function postedCardHtml(contract, me, isFull) {
  const where = contract.t !== 'hunt' && contract.where ? esc(contract.where) : '';
  const actions = `<div class="bb-btns"><button class="bb-go" data-op="take" data-id="${contract.id}"${
    isFull ? ' disabled' : ''
  }>Take the contract</button></div>`;
  return cardHtml(contract, me, { where, actions });
}

function takenCardHtml(contract, me) {
  const { id, done } = contract;
  const claim = done ? `<button class="bb-go" data-op="claim" data-id="${id}">Claim the reward</button>` : '';
  const actions = `${progressHtml(contract)}
    <div class="bb-btns">${claim}<button class="bb-drop" data-op="drop" data-id="${id}">Abandon</button></div>`;
  return cardHtml(contract, me, { where: takenWhere(contract, me), actions });
}

function takenWhere(contract, me) {
  if (contract.t !== 'hunt') return contract.where ? esc(contract.where) : '';
  if (contract.done) return '';
  return me.hunt ? 'Marked on your map' : 'Out there somewhere';
}

function progressHtml(contract) {
  const count = contract.got || 0;
  const percent = Math.min(100, (count / contract.n) * 100).toFixed(0);
  let label = `${count} / ${contract.n}`;
  if (contract.done) label = 'Fulfilled';
  else if (contract.t === 'hunt') label = 'At large';
  return `<div class="bb-prog"><span><u style="width:${percent}%"></u></span><em>${label}</em></div>`;
}

// every stone; the ones not lit yet have no name
export function renderWays(page, me) {
  const lit = litWays(me);
  const cards = WAYSTONES.map(waystone => waystoneHtml(waystone, lit.includes(waystone)));
  page.innerHTML = `<div class="sh-main board"><div class="sh-left">
      <div class="sh-top"><h3>Waystones</h3><span>Travel to the town or any stone you have lit. You wake at the nearest lit stone when you fall.</span></div>
      <div class="way-list">${cards.join('')}</div>
    </div></div>`;
  for (const button of page.querySelectorAll('[data-way]')) {
    button.onclick = () => {
      send({ t: 'way', to: button.dataset.way });
      closeAll();
    };
  }
}

function waystoneHtml({ id, name }, isLit) {
  const isHere = id === uiState.vendor.w;
  let status = isLit ? 'Lit' : 'Walk up to it to light it';
  if (isHere) status = 'You are here';
  const title = isLit ? esc(name) : 'An unlit stone';
  const travel = `<div class="bb-btns"><button class="bb-go" data-way="${id}">Travel</button></div>`;
  return `<div class="bb-card way${isLit ? '' : ' done'}">
    <div class="bb-head"><b>${title}</b><small>${status}</small></div>${isLit && !isHere ? travel : ''}</div>`;
}
