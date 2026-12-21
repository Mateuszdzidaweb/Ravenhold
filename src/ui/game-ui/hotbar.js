// The hotbar: the mouse buttons, five skill keys, potions and the roll, with their cooldowns, mana and stamina.
import { legendIconUrl } from '../../../shared/item-icons.js';
import { beltCap, potionTier } from '../../../shared/items.js';
import { BAR_KEYS } from '../../../shared/sim.js';
import { ACTIVE, M_RANK, P_RANK, STAMINA, pathsWaiting } from '../../../shared/skills.js';
import { KEY_SLOTS, onKeysChange, slotKeyLabel } from '../key-bindings.js';
import { el } from './dom.js';
import { bagButton, hud, passivesButton, pvpButton, skillsButton } from './hud.js';
import { hudIcon, icon, skillIcon } from './icons.js';
import { potionIcon } from './item-cells.js';
import { skillTip } from './skill-text.js';
import { isDark } from './theme.js';
import { hideTip, showTextTip } from './tips.js';
import { send, uiState } from './ui-state.js';

const ROLL_TIME = 1.1; // seconds
const POTION_WAIT = 0.8; // seconds between two potions
const FLASH_TIME_MS = 220;
const FREE_SKILLS_BUFF = 'ouro'; // The Ouroboros awake: skills cost no mana

export const bar = {}; // each slot's element, by its key

const potions = [
  { key: 'q', base: 'hp_potion', kind: 'hp', name: 'Healing' },
  { key: 'e', base: 'mp_potion', kind: 'mp', name: 'Mana' },
];

export function setUpHotbar() {
  const slots = isDark ? hud.querySelector('.hb-slots') : document.querySelector('#hud .slots');
  slots.innerHTML = '';
  addSlot(slots, 'lmb', 'LMB');
  addSlot(slots, 'rmb', 'RMB');
  for (const key of ['k1', 'k2', 'k3', 'k4', 'k5']) addSlot(slots, key);
  slots.appendChild(el('div', 'sep'));
  for (const potion of potions) addPotionSlot(slots, potion);
  addSlot(slots, 'space', 'Space', 'roll');
  bar.space.querySelector('.ic').innerHTML = isDark ? hudIcon('roll').replace('hic', 'skart') : icon('roll');
  showKeys();
  onKeysChange(showKeys);
}

function addSlot(slots, key, label = '', className = '') {
  const slot = el('div', 'slot ' + className);
  slot.dataset.bar = key;
  slot.innerHTML = `<div class="ic"></div><div class="cd"></div><span class="key">${label}</span><span class="qty"></span>`;
  slots.appendChild(slot);
  bar[key] = slot;
  slot.addEventListener('pointerenter', event => showSlotTip(key, event));
  slot.addEventListener('pointerleave', hideTip);
  return slot;
}

function addPotionSlot(slots, { key, base, kind }) {
  const slot = addSlot(slots, key, '', 'pot');
  // how much of the potion is still restoring (drains over POTION_TIME)
  slot.appendChild(el('i', 'restore ' + kind));
  slot.querySelector('.ic').innerHTML = icon(base);
  slot.onclick = () => send({ t: 'potion', kind });
}

const boundSkill = key => {
  const skill = uiState.me?.bar?.[key];
  return ACTIVE[skill] ? skill : null;
};

function showSlotTip(key, event) {
  const skill = boundSkill(key);
  if (key === 'lmb') {
    showTextTip(
      '<div class="tskill"><div class="tn">Attack</div><div class="ta">Basic weapon attack. Left-click an enemy.</div></div>',
      event,
    );
  } else if (skill) {
    showTextTip(skillTip(skill), event);
  } else if (BAR_KEYS.includes(key)) {
    showTextTip(
      '<div class="tskill"><div class="ta">Empty — drag a learned skill here from the Skills window (K)</div></div>',
      event,
    );
  }
}

function showKeys() {
  for (const { id } of KEY_SLOTS) bar[id].querySelector('.key').textContent = slotKeyLabel(id);
}

export function renderBar() {
  const me = uiState.me;
  if (!me) return;
  bar.lmb.querySelector('.ic').innerHTML = icon(me.stats.weapon || 'attack');
  for (const key of BAR_KEYS) renderSkillSlot(key, me);
  for (const potion of potions) renderPotionSlot(potion, me);
  showBadge(skillsButton, me.skillPts + pathsWaiting(me));
  showBadge(passivesButton, me.passivePts);
  showBadge(bagButton, 0);
  renderPvpButton(!!me.pvp);
}

function renderSkillSlot(key, me) {
  const skill = boundSkill(key);
  const rank = skill ? me.skills?.[skill] || 0 : 0;
  const slot = bar[key];
  slot.querySelector('.ic').innerHTML = skill ? skillIcon(skill) : '';
  slot.classList.toggle('mastered', rank >= M_RANK);
  slot.classList.toggle('perfect', rank >= P_RANK);
  slot.classList.toggle('empty', !skill);
}

// the biggest bottle you carry; none left: the drained bottle of the size you last had (Dark fantasy)
function renderPotionSlot({ key, base, name }, me) {
  const slot = bar[key];
  const carried = me.inv.filter(item => item?.base === base);
  const count = carried.reduce((sum, item) => sum + item.qty, 0);
  const capacity = beltCap(me.equip, base);
  slot.querySelector('.qty').textContent = isDark ? count : `${count}/${capacity}`;
  if (isDark) slot.title = `${name} potions: ${count} / ${capacity}`;
  const tier = Math.max(0, ...carried.map(potionTier)) || me.ptier?.[base] || 1;
  const isEmpty = !count && isDark;
  const shownKey = tier + (isEmpty ? 'e' : '');
  if (slot.dataset.tier === shownKey) return;
  slot.dataset.tier = shownKey;
  const emptyBottle = base + (tier > 1 ? tier : '') + '_empty';
  slot.querySelector('.ic').innerHTML = isEmpty ? icon(emptyBottle) : potionIcon(base, tier);
  slot.classList.toggle('pot-out', isEmpty);
}

function showBadge(button, count) {
  const badge = button.querySelector('.badge');
  badge.textContent = count || '';
  badge.style.display = count ? 'block' : 'none';
}

function renderPvpButton(isOn) {
  pvpButton.classList.toggle('on', isOn);
  if (!isDark) {
    pvpButton.innerHTML = `PvP <b>${isOn ? 'on' : 'off'}</b>`;
    return;
  }
  pvpButton.querySelector('span').textContent = isOn ? 'PvP on' : 'PvP';
  pvpButton.title = isOn ? 'PvP is on: other flagged players outside the walls can attack you' : 'Turn PvP on';
}

// Every frame: cooldowns, mana, stamina and buffs.
export function tickBar() {
  const me = uiState.me;
  if (!me) return;
  for (const key of BAR_KEYS) tickSkillSlot(key, me);
  if (me.mst) tickStamina(me);
  showSweep(bar.space, me.roll || 0, ROLL_TIME);
  for (const { key } of potions) showSweep(bar[key], me.pot, POTION_WAIT);
  if (hud) tickBuffs(me.buffs || []);
}

// the dark wedge over a slot, for the part of `total` seconds still to wait
function showSweep(slot, left, total) {
  const shade = slot.querySelector('.cd');
  shade.style.background = left > 0 ? `conic-gradient(#000b ${(left / total) * 360}deg, transparent 0)` : 'none';
}

function tickSkillSlot(key, me) {
  const slot = bar[key];
  const timer = slot.querySelector('.cd');
  const skillId = boundSkill(key);
  if (!skillId) {
    timer.style.background = 'none';
    timer.textContent = '';
    return;
  }
  const { cd: cooldown, mana } = ACTIVE[skillId];
  const left = cooldown ? me.cds?.[skillId] || 0 : 0;
  showSweep(slot, left, cooldown);
  timer.textContent = left > 0.05 ? Math.ceil(left) : '';
  slot.classList.toggle('nomana', me.mp < mana && !me.buffs?.some(buff => buff.s === FREE_SKILLS_BUFF));
}

// rolling spends stamina; the page is touched only when what it shows changes
function tickStamina(me) {
  const share = Math.max(0, Math.min(1, me.st / me.mst));
  const width = Math.round(share * 1000);
  if (width !== uiState.stamW && hud) {
    uiState.stamW = width;
    const stamina = hud.querySelector('.hb-stam');
    stamina.classList.toggle('full', width === 1000);
    stamina.querySelector('.fill').style.width = width / 10 + '%';
  }
  const isLow = me.st < STAMINA.roll;
  if (isLow === uiState.stamLow) return;
  uiState.stamLow = isLow;
  bar.space.classList.toggle('winded', isLow);
  hud?.querySelector('.hb-stam').classList.toggle('low', isLow);
}

function buffHtml(buff) {
  const isRing = buff.s === FREE_SKILLS_BUFF;
  const title = isRing
    ? 'The Ouroboros: skills cost no mana, Life and Mana per Hit doubled'
    : ACTIVE[buff.s]?.name || '';
  const picture = isRing
    ? `<img class="skart" src="${legendIconUrl('ouroboros')}" alt="" draggable="false">`
    : skillIcon(buff.s);
  return `<div class="hb-buff" title="${title}">${picture}<b>${Math.ceil(buff.t)}</b></div>`;
}

function tickBuffs(buffs) {
  const key = buffs.map(buff => buff.s + Math.ceil(buff.t)).join();
  if (key === uiState.buffKey) return;
  uiState.buffKey = key;
  hud.querySelector('.hb-buffs').innerHTML = buffs.map(buffHtml).join('');
}

export function flash(key, className = 'flash') {
  const slot = bar[key];
  if (!slot) return;
  slot.classList.add(className);
  setTimeout(() => slot.classList.remove(className), FLASH_TIME_MS);
}
