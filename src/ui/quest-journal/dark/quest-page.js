// The chosen quest on the right of the Dark fantasy journal: its banner, how it stands, its story, objectives and
// rewards, and who to see about it.
import { CHAPTERS, QUESTS, questState, stepOf } from '../../../../shared/quests.js';
import { lastingRewards, npc as getNpcName, typesOf } from '../../../../tools/quest-text.mjs';
import { esc } from '../../game-ui/dom.js';
import { CHAPTER_NUMERALS, isUnderWay } from '../progress.js';
import { formatNumber, getMaterials, rewardItemsHtml } from '../rewards.js';
import { CHECK, EXPERIENCE, PIN } from './icons.js';
import { describeStep, objectivesListHtml } from './objectives.js';

const BANNER = '/img/quests/banner-wilds.webp';
const MATERIAL_CLASSES = { scrap: 'scrap', gstone: 'gst' };

export function questPageHtml(player, id, { drawIcon, isTracked }) {
  const quest = QUESTS[id];
  const state = questState(player, id);
  const story = getStory(quest, state);
  const items = rewardItemsHtml(id, player, { drawIcon, describe: describeItem, className: 'jr2-item' });
  return `${bannerHtml(quest)}
    <div class="jr2-in">
      ${statusHtml(player, id, state)}
      ${story ? `<p class="jr2-story">${esc(story)}</p>` : ''}
      <h4 class="jr2-h">Objectives<i></i></h4>${objectivesListHtml(player, id)}
      <h4 class="jr2-h">Rewards<i></i></h4>
      <div class="jr2-chips">${rewardChipsHtml(player, id)}</div>
      ${items ? `<div class="jr2-items">${items}</div>` : ''}
    </div>
    <div class="jr2-foot"><i>${PIN}</i><span>${whoHtml(quest, state)}</span>
      ${state === 'done' ? '' : '<button class="jr2-map">Show on map</button>'}
      ${isUnderWay(state) ? trackButtonHtml(isTracked) : ''}</div>`;
}

function bannerHtml(quest) {
  const { title, level, chapter, main, at } = quest;
  const kind = main ? 'Main story' : `Side mission${at ? ` · ${esc(at)}` : ''}`;
  const place = `Chapter ${CHAPTER_NUMERALS[chapter - 1]} · ${esc(CHAPTERS[chapter])}`;
  return `<div class="jr2-banner" style="background-image:url(${BANNER})"><span class="jr2-lv">Level ${level}</span>
    <h2>${esc(title)}</h2><p>${kind} · ${place} · ${typesOf(quest).join(', ')}</p></div>`;
}

function statusHtml(player, id, state) {
  const { className, icon, title, note } = getStatus(player, id, state);
  return `<div class="jr2-status ${className}"><i>${icon}</i>
    <span><b>${title}</b><small>${esc(note)}</small></span></div>`;
}

function getStatus(player, id, state) {
  const { auto, from, to } = QUESTS[id];
  if (state === 'ready') {
    return { className: 'ok', icon: CHECK, title: 'Ready to turn in', note: `Return to ${getNpcName(to)}` };
  }
  if (state === 'active') {
    return { className: 'go', icon: PIN, title: 'In progress', note: describeStep(stepOf(player, id)).title };
  }
  if (state === 'done') {
    return { className: 'done', icon: CHECK, title: 'Completed', note: to ? `Handed in to ${getNpcName(to)}` : 'Done' };
  }
  const note = auto ? 'Starts by itself' : `Offered by ${getNpcName(from)} · accept it from them`;
  return { className: 'new', icon: PIN, title: 'Available', note };
}

function getStory({ offer, active, turnIn }, state) {
  if (state === 'offer') return offer?.[0];
  if (state === 'done') return turnIn?.at(-1);
  return active || offer?.[0];
}

function rewardChipsHtml(player, id) {
  const { reward } = QUESTS[id];
  const chip = html => `<span class="jr2-chip">${html}</span>`;
  const chips = [chip(`${EXPERIENCE}${formatNumber(reward.xp)} XP`)];
  if (reward.gold) chips.unshift(chip(`<img src="/img/stats/gold.webp" alt="">${formatNumber(reward.gold)} Gold`));
  for (const bonus of lastingRewards(reward)) {
    chips.push(chip(`<img src="/img/stats/stamina.webp" alt="">${esc(bonus)}`));
  }
  for (const { kind, text } of getMaterials(player, id)) {
    chips.push(`<span class="jr2-chip mat"><i class="${MATERIAL_CLASSES[kind]}"></i>${text}</span>`);
  }
  return chips.join('');
}

function describeItem({ slot, name, qty, lvl }) {
  if (slot === 'potion') return { name, note: `×${qty}` };
  if (slot === 'stone') return { name, note: `×${qty} · crafting stone` };
  return { name, note: `Item level ${lvl}` };
}

function whoHtml({ auto, from, to }, state) {
  const person = id => `<b>${esc(getNpcName(id))}</b>`;
  if (state === 'offer') return auto ? 'Starts by itself' : `Offered by ${person(from)}`;
  if (state === 'done') return to ? `Handed in to ${person(to)}` : 'Completed';
  return to ? `Hand in to ${person(to)}` : 'Completes by itself';
}

function trackButtonHtml(isTracked) {
  if (isTracked) return `<button class="jr2-track on">${CHECK}Tracking</button>`;
  return `<button class="jr2-track">${PIN}Track quest</button>`;
}
