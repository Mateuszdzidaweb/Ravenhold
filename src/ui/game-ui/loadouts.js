// Hotbar loadouts: three saved sets of the skills on RMB and the five skill keys, per character, kept in this browser.
import { BAR_KEYS } from '../../../shared/sim.js';
import { ACTIVE } from '../../../shared/skills.js';
import { slotKeyLabel } from '../key-bindings.js';
import { esc } from './dom.js';
import { skillIcon } from './icons.js';
import { renderSkillsDark } from './skills-window.js';
import { getMe, send, uiState } from './ui-state.js';

export const LOADOUTS = [0, 1, 2];

const storageName = () => 'rh-loadouts:' + (getMe?.()?.name || 'default');

// { active: which set is in use, sets: each set's skill by hotbar key }
export function readLoadouts() {
  const none = { active: 0, sets: LOADOUTS.map(() => null) };
  try {
    return JSON.parse(localStorage.getItem(storageName())) || none;
  } catch {
    return none;
  }
}

function saveLoadouts(loadouts) {
  try {
    localStorage.setItem(storageName(), JSON.stringify(loadouts));
  } catch {}
}

// Keeps what is on the bar in the set in use, and puts another set's skills on it.
export function useLoadout(index) {
  const me = uiState.me;
  if (!me) return;
  const loadouts = readLoadouts();
  loadouts.sets[loadouts.active] = { ...me.bar };
  if (loadouts.sets[index]) putOnBar(loadouts.sets[index], me);
  loadouts.active = index;
  saveLoadouts(loadouts);
  renderSkillsDark();
}

function putOnBar(set, me) {
  for (const key of BAR_KEYS) send({ t: 'bind', key, s: null });
  for (const key of BAR_KEYS) {
    if (set[key] && me.skills[set[key]]) send({ t: 'bind', key, s: set[key] });
  }
}

export function renderLoadouts(page, me) {
  const { active, sets } = readLoadouts();
  sets[active] = { ...me.bar };
  page.innerHTML = LOADOUTS.map(index => loadoutHtml(index, sets[index], index === active)).join('');
  for (const button of page.querySelectorAll('button[data-l]')) {
    button.onclick = () => useLoadout(+button.dataset.l);
  }
}

function loadoutHtml(index, set, isActive) {
  let label = set ? 'Equip' : 'Use (empty)';
  if (isActive) label = 'Equipped';
  return `<div class="sk-lrow ${isActive ? 'sel' : ''}"><div class="sk-lname"><b>Loadout ${index + 1}</b>${
    isActive ? '<small>✓ Active</small>' : ''
  }</div><div class="sk-lslots">${BAR_KEYS.map(key => slotHtml(key, set?.[key])).join('')}</div>
    <button data-l="${index}" ${isActive ? 'disabled' : ''}>${label}</button></div>`;
}

function slotHtml(key, skill) {
  const keyName = key === 'rmb' ? 'RMB' : esc(slotKeyLabel(key));
  const name = skill ? ACTIVE[skill]?.name || '' : 'Empty';
  return `<div class="sk-lslot"><span>${keyName}</span><div class="sk-lic">${
    skill ? skillIcon(skill) : ''
  }</div><em>${name}</em></div>`;
}
