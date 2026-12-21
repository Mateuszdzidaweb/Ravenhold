// The Skill Tree tab: the class's first skill at the root feeding a banner for each way through the tree (the archer's
// elements, the warrior's Bulwark, Fury and Earthbreaker), and under them a row for each tree level with a skill for each
// way. You choose one skill a level; your picks glow and are joined by a line. Click a skill to see it in the panel
// (skill-tree-detail.js). The rules: canPickPath, shared/skills.js.
import {
  ACTIVE,
  CLASSES,
  MASTERY_PICKS,
  PATHS,
  PATH_LEVELS,
  POINT_RANKS,
  ROOT_SKILL,
  canPickPath,
  pathEls,
  pathName,
  rankReq,
} from '../../../shared/skills.js';
import { dragSkill } from './drag.js';
import { GLYPHS, WAY_MARKS, glyph, skillIcon } from './icons.js';
import { rankBadge, rankText, skillTip } from './skill-text.js';
import { renderTreeDetail } from './skill-tree-detail.js';
import { bindZoom, drawLinks, fitTree } from './skill-tree-view.js';
import { renderSkillsDark } from './skills-window.js';
import { bindTextTip, hideTip } from './tips.js';
import { skillsView } from './ui-state.js';

// the banners' colours, brighter than ELEMENTS'
export const WAY_COLORS = {
  fire: '#ff8a3a',
  lightning: '#9a8cff',
  poison: '#8ed048',
  frost: '#5ad2ff',
  bulwark: '#8ab8e0',
  fury: '#ff8a4a',
  quake: '#e0b060',
};

const INTRODUCTION = {
  warrior:
    'Three ways for Warriors: the Bulwark, who holds the line on armour, life and stuns; the Fury, who ends fights on damage and speed; and the Earthbreaker, who splits the ground with slams, aftershocks and molten rock.',
  archer:
    'A specialisation tree for Archers, harnessing Fire, Lightning, Poison and Frost through precise marksmanship.',
};

export const wayGlyph = way => `<svg viewBox="27 25 21 23">${WAY_MARKS[way] || ''}</svg>`;

export function renderSkillTree(page, me, shownClass) {
  if (!ROOT_SKILL[shownClass]) {
    page.innerHTML = `<div class="pa-none">The ${CLASSES[shownClass].name} skill tree is coming later.</div>`;
    return;
  }
  const isOwn = me.cls === shownClass;
  const tree = {
    me,
    isOwn, // another class's tree can only be looked at
    className: shownClass,
    root: ROOT_SKILL[shownClass],
    ways: pathEls(shownClass),
    picks: isOwn ? me.paths || {} : {}, // the way chosen at each level
  };
  if (ACTIVE[skillsView.treeSkill]?.cls !== shownClass) skillsView.treeSkill = lastPicked(tree) || tree.root;
  page.innerHTML = treeHtml(tree);
  const scale = fitTree(page);
  drawLinks(page, tree, scale);
  renderTreeDetail(page.querySelector('.st2-detail'), tree);
  for (const cell of page.querySelectorAll('.st2-cell, .st2-root')) bindSkill(cell, tree);
  bindZoom(page, scale);
}

function lastPicked({ picks }) {
  const level = PATH_LEVELS.findLast(pathLevel => picks[pathLevel]);
  return level && PATHS[level][picks[level]];
}

export const rankInTree = ({ isOwn, me }, skill) => (isOwn ? me.skills[skill] || 0 : 0);

export const countPicks = ({ picks }, way) => PATH_LEVELS.filter(level => picks[level] === way).length;

export function canRaise(tree, skill) {
  const { me } = tree;
  const rank = rankInTree(tree, skill);
  return rank > 0 && rank < POINT_RANKS && me.skillPts > 0 && me.level >= rankReq(skill, rank + 1);
}

// how a skill stands: 'got', 'open' to choose, 'passed' (another was chosen at its level) or 'locked'
export function skillState({ picks, isOwn, me }, level, way) {
  if (picks[level] === way) return 'got';
  if (isOwn && canPickPath(me, level, way)) return 'open';
  return picks[level] ? 'passed' : 'locked';
}

function treeHtml(tree) {
  const { className, ways, picks } = tree;
  const learned = PATH_LEVELS.filter(level => picks[level]).length;
  const openCount = PATH_LEVELS.flatMap(level => ways.filter(way => skillState(tree, level, way) === 'open')).length;
  return `<div class="st2" style="--st2n:${ways.length}"><div class="st2-main">
      <div class="st2-title"><i></i><h2>${CLASSES[className].name} Skill Tree</h2><i></i></div>
      <p class="st2-sub">${INTRODUCTION[className]}</p>
      <div class="st2-view"><div class="st2-fit"><div class="st2-cam"><svg class="st2-links"></svg>
        ${rootHtml(tree)}
        <div class="st2-heads"><span></span>${ways.map(way => bannerHtml(tree, way)).join('')}</div>
        ${PATH_LEVELS.map(level => rowHtml(tree, level)).join('')}
      </div></div></div>
    </div><aside class="st2-detail"></aside></div>
    <div class="st2-foot"><span class="lg got"><i></i>Learned (${learned} / ${
    PATH_LEVELS.length
  })</span><span class="lg open"><i></i>Available (${openCount})</span><span class="lg lock"><i>${glyph(
    GLYPHS.lock,
  )}</i>Locked</span>
      <span class="st2-zoom">Zoom <button data-z="-1">−</button><button data-z="1">+</button></span><button class="st2-rv">Reset view</button></div>`;
}

function rootHtml(tree) {
  const { root } = tree;
  const rank = rankInTree(tree, root);
  const selected = skillsView.treeSkill === root ? ' sel' : '';
  return `<div class="st2-root${selected}" data-s="${root}"><div class="st2-ic">${skillIcon(root)}${rankBadge(
    rank,
  )}</div><b>${ACTIVE[root].name}</b><span>${rankText(rank)}</span></div>`;
}

function bannerHtml(tree, way) {
  const count = countPicks(tree, way);
  const isMastered = count >= MASTERY_PICKS;
  const classes = `st2-head${isMastered ? ' mast' : ''}${count ? ' some' : ''}`;
  const progress = isMastered ? 'Mastered' : `${count} / ${PATH_LEVELS.length} Learned`;
  return `<div class="${classes}" data-el="${way}" style="--ec:${WAY_COLORS[way]}"><i>${wayGlyph(way)}</i><b>${pathName(
    way,
  )}</b><span>${progress}</span></div>`;
}

function rowHtml(tree, level) {
  const isReached = tree.isOwn && tree.me.level >= level;
  const cells = tree.ways.map(way => cellHtml(tree, level, way));
  return `<div class="st2-row${isReached ? ' on' : ''}"><div class="st2-lv">Lv ${level}</div>${cells.join('')}</div>`;
}

function cellHtml(tree, level, way) {
  const skill = PATHS[level][way];
  const state = skillState(tree, level, way);
  const rank = rankInTree(tree, skill);
  const canRankUp = canRaise(tree, skill);
  const isShut = state === 'locked' || state === 'passed';
  const classes = `st2-cell ${state}${skillsView.treeSkill === skill ? ' sel' : ''}${canRankUp ? ' up' : ''}`;
  const lock = isShut ? `<i class="st2-lock">${glyph(GLYPHS.lock)}</i>` : '';
  const plus = canRankUp ? '<i class="st2-plus">+</i>' : '';
  return `<div class="${classes}" data-s="${skill}" style="--ec:${WAY_COLORS[way]}">
    <div class="st2-ic">${skillIcon(skill)}${lock}${plus}${rankBadge(rank)}</div>
    <div class="st2-tx"><b>${ACTIVE[skill].name}</b><span>${rankText(rank)}</span></div></div>`;
}

// click to select; a learned skill's icon can be dragged to the hotbar
function bindSkill(cell, tree) {
  const skill = cell.dataset.s;
  cell.addEventListener('click', () => {
    hideTip();
    skillsView.treeSkill = skill;
    renderSkillsDark();
  });
  bindTextTip(cell, () => skillTip(skill, true));
  cell.querySelector('.st2-ic').addEventListener('pointerdown', event => {
    if (rankInTree(tree, skill)) dragSkill(event, skill);
  });
}
