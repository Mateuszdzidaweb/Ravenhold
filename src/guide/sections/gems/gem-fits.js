// Which gems fit which skills, by the game's own rule.
import { GEMS, gemFits } from '../../../../shared/gems.js';
import { ACTIVE, ELEMENTS, WAYS } from '../../../../shared/skills.js';
import { escapeHtml } from '../../html.js';
import { GEMS_IN_PLAY } from './gem-lists.js';

const ELEMENT_ORDER = ['fire', 'lightning', 'poison', 'frost'];
const PLAIN_COLOR = '#e8c88a';

// [id, skill] each: the archer's first, by level and then by element.
const SKILLS = Object.entries(ACTIVE).sort(
  ([, skill], [, other]) =>
    (skill.cls === 'warrior') - (other.cls === 'warrior') ||
    (skill.path || 0) - (other.path || 0) ||
    ELEMENT_ORDER.indexOf(skill.el) - ELEMENT_ORDER.indexOf(other.el),
);

const fits = (gemId, [skillId, skill]) => gemFits(gemId, skill.kind, skill.el, skillId);

function skillTag({ name, el: element }) {
  const color = (ELEMENTS[element] || WAYS[element])?.col || PLAIN_COLOR;
  return `<span class="gsk" style="--ec:${color}">${escapeHtml(name)}</span>`;
}

export function skillsForGem(gemId) {
  const skills = SKILLS.filter(entry => fits(gemId, entry));
  if (skills.length === SKILLS.length) return '<b>Fits every skill.</b>';
  if (!skills.length) return '<b>Fits no skill.</b>';
  return `<b>Fits:</b> ${skills.map(([, skill]) => skillTag(skill)).join(', ')}`;
}

export function gemsBySkill() {
  return `<details><summary>Which gems fit each skill</summary>
    <div class="bys">${SKILLS.map(skillRow).join('')}</div></details>`;
}

function skillRow(entry) {
  const [, skill] = entry;
  const className = skill.cls === 'warrior' ? 'warrior, ' : '';
  const level = skill.path ? `level ${skill.path}` : 'base attack';
  const names = GEMS_IN_PLAY.filter(id => fits(id, entry)).map(
    id => `<b style="color:${GEMS[id].col}">${GEMS[id].name}</b>`,
  );
  const gems = names.join(', ') || '<span class="dim">no gem in play fits it</span>';
  return `<div>${skillTag(skill)}<small>${className}${level}</small>${gems}</div>`;
}
