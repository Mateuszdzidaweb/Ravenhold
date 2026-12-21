// The Skills tab of the Skills window: a card for each skill, the Skill Tree's card and the small passive tree.
import { bookChance, bookCount } from '../../../shared/books.js';
import {
  ACTIVE,
  CLASSES,
  M_RANK,
  PATHS,
  PATH_LEVELS,
  POINT_RANKS,
  P_RANK,
  ROOT_SKILL,
  pathsWaiting,
  rankReq,
} from '../../../shared/skills.js';
import { dragSkill } from './drag.js';
import { bindGemSlots, gemRow } from './gem-menus.js';
import { GLYPHS, glyph, skillIcon } from './icons.js';
import { renderTree } from './passive-page.js';
import { rankText, skillTip } from './skill-text.js';
import { renderSkillsDark } from './skills-window.js';
import { bindTextTip } from './tips.js';
import { send, skillsView } from './ui-state.js';
import { skillsWindow } from './windows.js';

const TREE_TEXT = {
  warrior: 'Walk the Bulwark, the Fury or the Earthbreaker.',
  archer: 'Explore elemental specialisations.',
};

// `shownClass`: whose skills to show; another class's can only be looked at
export function renderSkillCards(me, shownClass) {
  const isOwn = shownClass === me.cls;
  const grid = skillsWindow.querySelector('.sk-grid');
  const skills = Object.entries(ACTIVE)
    .filter(([id, skill]) => skill.cls === shownClass && (!skill.path || (isOwn && me.skills[id])))
    .sort(([, a], [, b]) => a.req - b.req || a.tier - b.tier || a.col - b.col);
  renderTreeCard(skillsWindow.querySelector('.sk-stcard'), me, shownClass);
  grid.innerHTML = skills.map(([id]) => cardHtml(id, me, isOwn)).join('');
  bindGemSlots(grid);
  for (const card of grid.querySelectorAll('.sk-card[data-s]')) bindCard(card, me, isOwn);
  renderTree(skillsWindow.querySelector('.sk-skills .sk-tree'), me, false);
}

// the way into the Skill Tree; its picture is your latest tree skill (the tree's first before any)
function renderTreeCard(card, me, shownClass) {
  const root = ROOT_SKILL[shownClass];
  card.style.display = root ? '' : 'none';
  if (!root) {
    card.innerHTML = '';
    return;
  }
  const isOwn = shownClass === me.cls;
  const picks = me.paths || {};
  const lastLevel = PATH_LEVELS.findLast(level => picks[level]);
  const picture = isOwn && lastLevel ? PATHS[lastLevel][picks[lastLevel]] : root;
  const waiting = isOwn ? pathsWaiting(me) : 0;
  const news = waiting ? `<b>${waiting} new skill${waiting > 1 ? 's' : ''} to choose.</b> ` : '';
  card.innerHTML = `<div class="sk-start">${skillIcon(picture)}</div>
    <div class="sk-head">${glyph(GLYPHS.crest)}<h3>Skill Tree</h3><p>${news}${TREE_TEXT[shownClass]}</p></div>
    <button class="sk-open" data-go="paths">${glyph(GLYPHS.crest)}Open Skill Tree</button>`;
  card.querySelector('.sk-open').addEventListener('click', () => {
    skillsView.tab = 'paths';
    renderSkillsDark();
  });
}

// the button on a card: what the next step is, or what's missing, and whether it can be pressed
function nextStep(id, me, isOwn) {
  const { cls, req: neededLevel } = ACTIVE[id];
  const rank = isOwn ? me.skills[id] || 0 : 0;
  const lock = glyph(GLYPHS.lock);
  if (!isOwn) return { label: `${lock}${CLASSES[cls].name} skill` };
  if (me.level < neededLevel) return { label: `${lock}Level ${neededLevel}`, canPress: canReadBook(id, me, rank) };
  if (rank >= P_RANK) return { label: '✱ Perfect ✱' };
  if (rank >= M_RANK) {
    const hasBook = canReadBook(id, me, rank);
    return { label: hasBook ? `Read a book (${bookChance(rank)}%)` : 'Needs a skill book', canPress: hasBook };
  }
  if (!me.skillPts) return { label: 'No skill points' };
  const nextLevel = rankReq(id, rank + 1);
  if (me.level < nextLevel) return { label: `Rank ${rank + 1} at level ${nextLevel}` };
  if (rank === POINT_RANKS - 1) return { label: 'Master it', canPress: true };
  return { label: rank ? 'Upgrade' : 'Learn', canPress: true };
}

const canReadBook = (id, me, rank) => rank >= M_RANK && rank < P_RANK && !!bookCount(me.inv, id);

function cardHtml(id, me, isOwn) {
  const { cls, name, desc, req: neededLevel } = ACTIVE[id];
  const rank = isOwn ? me.skills[id] || 0 : 0;
  const { label, canPress } = nextStep(id, me, isOwn);
  const isLocked = !isOwn || me.level < neededLevel;
  const classes = `sk-card ${rank ? 'known' : ''} ${isLocked ? 'locked' : ''} ${rank >= M_RANK ? 'mast' : ''}`;
  return `<div class="${classes}" data-s="${id}">
      <div class="sk-ic c-${cls}">${skillIcon(id)}</div><div class="sk-name">${name}</div>
      <div class="sk-rank">Rank ${rankText(rank)}</div>
      ${rankPips(rank)}${isOwn && rank ? gemRow(id, me) : ''}<div class="sk-desc">${desc}</div>
      <button class="sk-up ${rank >= P_RANK ? 'mast' : ''}" ${canPress ? '' : 'disabled'}>${label}</button></div>`;
}

// ten pips: ranks 1-10 in gold, then M1-M10 filling over them in red, all bright when perfect
export function rankPips(rank) {
  const pipClass = index => {
    if (rank >= P_RANK) return 'p';
    if (rank < M_RANK) return index < rank ? 'on' : '';
    return index < rank - 10 ? 'm' : 'on';
  };
  let rowClass = rank >= M_RANK ? ' m' : '';
  if (rank >= P_RANK) rowClass = ' p';
  const pips = Array.from({ length: 10 }, (_, index) => `<i class="${pipClass(index)}"></i>`);
  return `<div class="sk-dots${rowClass}">${pips.join('')}</div>`;
}

function bindCard(card, me, isOwn) {
  const id = card.dataset.s;
  const rank = me.skills[id] || 0;
  bindTextTip(card, () => skillTip(id, true));
  card.querySelector('.sk-up').onclick = event => {
    event.stopPropagation();
    send({ t: rank >= M_RANK ? 'book' : 'learn', s: id });
  };
  card.querySelector('.sk-ic').addEventListener('pointerdown', event => {
    if (isOwn && rank) dragSkill(event, id);
  });
}
