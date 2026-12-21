// The panel beside the Skill Tree: the selected skill, its rank, what it needs, and the button that learns it or raises
// it. Also resetting the tree.
import { bookChance, bookCount } from '../../../shared/books.js';
import {
  ACTIVE,
  CAPSTONE_PICKS,
  CLASSES,
  MASTERY,
  MASTERY_PICKS,
  M_RANK,
  PATH_LEVELS,
  POINT_RANKS,
  P_RANK,
  hasTreePicks,
  pathName,
  rankName,
  rankReq,
  respecCost,
} from '../../../shared/skills.js';
import { bindGemSlots, gemRow } from './gem-menus.js';
import { GLYPHS, glyph, skillIcon } from './icons.js';
import { rankPips } from './skill-cards.js';
import { rankText } from './skill-text.js';
import { WAY_COLORS, canRaise, countPicks, rankInTree, skillState, wayGlyph } from './skill-tree.js';
import { renderSkillsDark } from './skills-window.js';
import { send, skillsView } from './ui-state.js';

const TIER_NAMES = { 2: 'Basic', 5: 'Adept', 8: 'Expert', 11: 'Veteran', 15: 'Master', 20: 'Ultimate' };
const CAPSTONE_LEVEL = 20;
const RESET_ASK_TIME_MS = 3000;

export function renderTreeDetail(panel, tree) {
  const skill = skillsView.treeSkill;
  const { path: level, el: way, name, desc } = ACTIVE[skill];
  const rank = rankInTree(tree, skill);
  const chosen = {
    skill,
    level, // the tree level it is chosen at, and its way; the root skill has neither
    way,
    rank,
    state: level ? skillState(tree, level, way) : rootState(tree),
    books: tree.isOwn ? bookCount(tree.me.inv, skill) : 0,
  };
  const color = way ? WAY_COLORS[way] : '#e8c88a';
  const isLearned = tree.isOwn && chosen.state === 'got';
  const kind = way ? wayGlyph(way) + pathName(way) : CLASSES[tree.className].name;
  panel.innerHTML = `<div class="st2-art" style="--ec:${color}">${skillIcon(skill)}</div><h2>${name}</h2>
    <div class="st2-kind" style="--ec:${color}">${kind} <i>•</i> ${level ? TIER_NAMES[level] : 'Root'}</div>
    <div class="st2-rank" style="--ec:${color}">Rank ${rankText(rank)}</div>
    ${isLearned ? rankPips(rank) + gemRow(skill, tree.me) : ''}
    <p class="st2-desc">${desc}</p>
    <div class="st2-btn" style="--ec:${color}">${buttonHtml(tree, chosen)}</div>
    ${requirementsHtml(tree, chosen)}
    ${way ? masteryHtml(tree, way) : ''}
    ${resetHtml(tree)}`;
  bindGemSlots(panel);
  bindButton(panel, chosen);
  panel.querySelector('.st2-reset button')?.addEventListener('click', resetTree);
}

const rootState = ({ isOwn }) => (isOwn ? 'got' : 'locked');

function buttonHtml(tree, chosen) {
  const { skill, level, way, state } = chosen;
  if (!tree.isOwn) return `<button disabled>${glyph(GLYPHS.lock)}${CLASSES[tree.className].name}s only</button>`;
  if (state === 'got') return raiseButtonHtml(tree, chosen);
  if (state === 'open') return `<button class="go" data-a="pick">${wayGlyph(way)}Learn ${ACTIVE[skill].name}</button>`;
  if (state === 'passed') return `<button disabled>You chose another skill at level ${level}</button>`;
  return `<button disabled>${glyph(GLYPHS.lock)}Locked</button>`;
}

function raiseButtonHtml(tree, { skill, way, rank, books }) {
  if (rank >= P_RANK) return `<button class="mast" disabled>${way ? wayGlyph(way) : ''}Perfect</button>`;
  if (rank >= M_RANK) {
    if (!books) return '<button disabled>Needs a skill book</button>';
    const chance = `(${bookChance(rank)}% to reach ${rankName(rank + 1)})`;
    return `<button class="go" data-a="book">Read a book <small>${chance}</small></button>`;
  }
  if (canRaise(tree, skill)) {
    const label = rank === POINT_RANKS - 1 ? 'Master it: M1' : `Raise to rank ${rank + 1}`;
    return `<button class="go" data-a="rank">${glyph(GLYPHS.up)}${label} <small>(1 skill point)</small></button>`;
  }
  const missing = tree.me.skillPts ? `Next rank at level ${rankReq(skill, rank + 1)}` : 'No skill points: gain a level';
  return `<button disabled>${missing}</button>`;
}

function bindButton(panel, { skill, level, way }) {
  const messages = {
    pick: { t: 'path', lvl: level, el: way },
    book: { t: 'book', s: skill },
    rank: { t: 'learn', s: skill },
  };
  const button = panel.querySelector('.st2-btn .go');
  button?.addEventListener('click', () => send(messages[button.dataset.a]));
}

// what choosing a skill needs: [met, text] pairs
function pickRequirements({ isOwn, me, picks }, { level, way }) {
  if (!level) return [];
  const list = [[isOwn && me.level >= level, `Level ${level}`]];
  const earlier = PATH_LEVELS.filter(pathLevel => pathLevel < level);
  if (earlier.length) {
    const levels = earlier.length > 1 ? `each of levels ${earlier.join(', ')}` : `level ${earlier[0]}`;
    list.push([earlier.every(pathLevel => picks[pathLevel]), `A skill chosen at ${levels}`]);
  }
  if (level === CAPSTONE_LEVEL) {
    const count = earlier.filter(pathLevel => picks[pathLevel] === way).length;
    list.push([count >= CAPSTONE_PICKS, `${CAPSTONE_PICKS} ${pathName(way)} skills chosen`]);
  }
  return list;
}

// what the next rank of a skill you have needs
function rankRequirements({ me }, { skill, rank, state, books }) {
  if (state !== 'got' || rank >= P_RANK) return [];
  if (rank >= M_RANK) {
    const text = `Skill Book: ${ACTIVE[skill].name} (${books} in your bag). Bosses and dungeon guardians drop books often; other enemies and chests rarely.`;
    return [[books > 0, text]];
  }
  const nextLevel = rankReq(skill, rank + 1);
  const nextRank = rank === POINT_RANKS - 1 ? 'M1' : `rank ${rank + 1}`;
  return [
    [me.level >= nextLevel, `Level ${nextLevel} for ${nextRank}`],
    [me.skillPts > 0, `A skill point (${me.skillPts} left)`],
  ];
}

function requirementsHtml(tree, chosen) {
  const list = [...pickRequirements(tree, chosen), ...rankRequirements(tree, chosen)];
  if (!list.length) return '';
  const lines = list.map(([isMet, text]) => `<li class="${isMet ? 'ok' : ''}"><i>${isMet ? '✓' : '✗'}</i>${text}</li>`);
  return `<h4>Requirements</h4><ul class="st2-req">${lines.join('')}</ul>`;
}

function masteryHtml(tree, way) {
  const mastery = MASTERY[way];
  if (!mastery) return '';
  const count = countPicks(tree, way);
  const isMastered = count >= MASTERY_PICKS;
  const progress = isMastered
    ? `Yours: you have mastered ${pathName(way)}.`
    : `Choose ${MASTERY_PICKS} ${pathName(way)} skills to master it (${count} so far).`;
  return `<div class="st2-mastery${isMastered ? ' on' : ''}" style="--ec:${WAY_COLORS[way]}"><b>${
    mastery.name
  }</b><span>${mastery.desc}</span><small>${progress}</small></div>`;
}

function resetHtml({ isOwn, me }) {
  if (!isOwn || !hasTreePicks(me)) return '';
  const cost = respecCost(me);
  const disabled = me.gold < cost ? 'disabled title="Not enough gold"' : '';
  const label = skillsView.asksReset ? 'Click again to reset' : 'Reset tree';
  return `<div class="st2-reset"><span>Reset the tree in town for <b>${cost} gold</b>; ranks above 1 come back as skill points, and what books raised is remembered: reach M1 again and it returns.</span><button ${disabled}>${label}</button></div>`;
}

// asks once more; the question goes away by itself
function resetTree() {
  if (skillsView.asksReset) {
    skillsView.asksReset = false;
    send({ t: 'respec' });
    return;
  }
  skillsView.asksReset = true;
  renderSkillsDark();
  setTimeout(() => {
    skillsView.asksReset = false;
    renderSkillsDark();
  }, RESET_ASK_TIME_MS);
}
